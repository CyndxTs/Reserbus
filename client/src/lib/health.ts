import { API_URL } from './api';

// Health check del arranque: el server (Vercel) puede tardar en despertar y la base de datos del plan
// gratuito de Supabase puede estar pausada. Mientras esta tarea no termine, ninguna llamada a /api sale
// (el interceptor de axios espera la promesa `listo`).
export type EstadoPaso = 'PENDIENTE' | 'EN_PROCESO' | 'OK' | 'ERROR' | 'OMITIDO';
export interface PasoTarea { id: string; texto: string; estado: EstadoPaso; detalle?: string }
export interface EstadoHealth {
  estado: 'EN_PROCESO' | 'COMPLETADA' | 'FALLIDA';
  progreso: number;
  pasos: PasoTarea[];
  error?: string;
  inicio: number;
}

const pasosIniciales = (): PasoTarea[] => [
  { id: 'servidor', texto: 'Conectar con el servidor', estado: 'PENDIENTE' },
  { id: 'bd', texto: 'Esperar a la base de datos', estado: 'PENDIENTE' },
  { id: 'listo', texto: 'Habilitar las conexiones de la app', estado: 'PENDIENTE' },
];

let estado: EstadoHealth = { estado: 'EN_PROCESO', progreso: 0, pasos: pasosIniciales(), inicio: Date.now() };
const oyentes = new Set<(e: EstadoHealth) => void>();
const emitir = (cambios: Partial<EstadoHealth>) => { estado = { ...estado, ...cambios }; oyentes.forEach((f) => f(estado)); };
const paso = (id: string, e: EstadoPaso, detalle?: string) =>
  emitir({ pasos: estado.pasos.map((p) => (p.id === id ? { ...p, estado: e, ...(detalle !== undefined && { detalle }) } : p)) });

export const leerHealth = () => estado;
export function suscribirHealth(f: (e: EstadoHealth) => void) { oyentes.add(f); return () => { oyentes.delete(f); }; }

let resolver: () => void = () => {};
export let listo: Promise<void> = new Promise((r) => { resolver = r; });

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));
const INTENTOS = 3;            // intentos automáticos (la misma regla de todas las tareas)
const TIMEOUT_MS = 30000;      // cada intento espera hasta 30 s
async function pedir(ruta: string, ms: number) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(`${API_URL}${ruta}`, { signal: ctl.signal, cache: 'no-store' });
    let cuerpo: Record<string, unknown> = {};
    try { cuerpo = await r.json(); } catch { /* sin JSON: el server no es el nuestro */ }
    return { status: r.status, cuerpo };
  } finally { clearTimeout(t); }
}

// Parámetro del administrador "Revisar la conexión al abrir la app". Se guarda en el navegador para decidir
// al instante en la próxima visita (sin esperar al servidor) y se refresca en segundo plano.
const CLAVE_PARAM = 'reserbus_health_check';
export function healthActivado() {
  try { return localStorage.getItem(CLAVE_PARAM) !== 'false'; } catch { return true; }
}
export async function refrescarParametroHealth() {
  try {
    const r = await pedir('/api/parametros', 10000);
    if (r.status === 200 && typeof r.cuerpo.health_check === 'boolean') localStorage.setItem(CLAVE_PARAM, String(r.cuerpo.health_check));
  } catch { /* sin conexión: se queda el valor guardado */ }
}
// Sin revisión: las llamadas salen de inmediato y la tarea no se muestra
export function omitirSalud() {
  emitir({ estado: 'COMPLETADA', progreso: 100, pasos: estado.pasos.map((p) => ({ ...p, estado: 'OMITIDO' })) });
  resolver();
}

let enCurso = false;
export async function revisarSalud() {
  if (enCurso) return;
  enCurso = true;
  if (estado.estado !== 'EN_PROCESO') {
    listo = new Promise((r) => { resolver = r; });
    emitir({ estado: 'EN_PROCESO', progreso: 0, pasos: pasosIniciales(), error: undefined, inicio: Date.now() });
  }
  try {
    // 1) Servidor: una señal para despertarlo (plan gratuito). 3 intentos de hasta 30 s cada uno.
    paso('servidor', 'EN_PROCESO', 'Despertando el servidor…');
    emitir({ progreso: 10 });
    let ok = false;
    for (let i = 1; i <= INTENTOS && !ok; i++) {
      const t0 = performance.now();
      try {
        const r = await pedir('/api/health?solo=servidor', TIMEOUT_MS);
        ok = r.status === 200 && r.cuerpo.servidor === 'ok';
        if (ok) paso('servidor', 'OK', `Respondió en ${Math.round(performance.now() - t0)} ms`);
        else paso('servidor', 'EN_PROCESO', `Respuesta inesperada (${r.status}). Intento ${i + 1} de ${INTENTOS}…`);
      } catch {
        if (i < INTENTOS) paso('servidor', 'EN_PROCESO', `Sin respuesta en 30 s. Intento ${i + 1} de ${INTENTOS}…`);
      }
      emitir({ progreso: 10 + i * 10 });
    }
    if (!ok) throw Object.assign(new Error('El servidor no respondió en 3 intentos. Vuelve a intentarlo.'), { paso: 'servidor' });
    emitir({ progreso: 45 });

    // 2) Base de datos: 3 intentos de hasta 30 s (si estaba pausada tarda en despertar)
    paso('bd', 'EN_PROCESO', 'Despertando la base de datos…');
    let bd = false, ultimo = '';
    for (let i = 1; i <= INTENTOS && !bd; i++) {
      const t0 = Date.now();
      try {
        const r = await pedir('/api/health', TIMEOUT_MS);
        bd = r.status === 200 && r.cuerpo.base_de_datos === 'ok';
        if (bd) paso('bd', 'OK', `Conectada (${r.cuerpo.latencia_bd_ms} ms)`);
        else ultimo = String(r.cuerpo.error || `Estado ${r.status}`);
      } catch {
        ultimo = 'sin respuesta en 30 s';
      }
      if (!bd && i < INTENTOS) {
        paso('bd', 'EN_PROCESO', `Aún no responde. Intento ${i + 1} de ${INTENTOS}…`);
        // Si respondió rápido con error (BD pausada), se espera un poco antes del siguiente intento
        const usado = Date.now() - t0;
        if (usado < 5000) await esperar(5000 - usado);
      }
      emitir({ progreso: 45 + i * 15 });
    }
    if (!bd) throw Object.assign(new Error(`La base de datos no respondió en 3 intentos (${ultimo}). Vuelve a intentarlo.`), { paso: 'bd' });

    paso('listo', 'OK', 'Ya puedes usar Reserbus');
    emitir({ estado: 'COMPLETADA', progreso: 100 });
  } catch (e) {
    const id = (e as { paso?: string }).paso ?? 'servidor';
    paso(id, 'ERROR', (e as Error).message);
    emitir({
      estado: 'FALLIDA', progreso: 100, error: (e as Error).message,
      pasos: estado.pasos.map((p) => (p.estado === 'PENDIENTE' ? { ...p, estado: 'OMITIDO' } : p)),
    });
  } finally {
    enCurso = false;
    resolver();      // termine bien o mal, se liberan las llamadas (si falló, cada una mostrará su error)
  }
}
