import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useClient } from '../auth/ClientContext';
import { errorDe } from '../../lib/errores';
import { limpiarCache } from '../../lib/coleccion';
import type { EstadoPaso } from '../../lib/health';
import { EstadoHealth, healthActivado, leerHealth, omitirSalud, refrescarParametroHealth, revisarSalud, suscribirHealth } from '../../lib/health';
import ConfirmModal from '../../components/ui/ConfirmModal/ConfirmModal';
import PanelTareas from './PanelTareas';
import { Tarea, TipoTarea, crearTarea, descargarArchivo, listarTareas, quitarTarea, reintentarTarea } from './TareasService';

// Panel global de tareas (abajo a la derecha). Reglas:
//   - Aparece cuando arranca una tarea asíncrona (incluida la conexión con el servidor) o al recuperar una
//     sesión que tenía tareas en curso: primero aparece, luego se abre (maximizado) con las tareas en vista normal.
//   - Toda tarea hace 3 intentos automáticos de hasta 30 s cada uno; si los tres fallan queda FALLIDA,
//     se puede reintentar a mano y se quita solo cuando la persona lo marca.
//   - Maximizado: cada tarea completada sin error se va 3 s después de terminar.
//   - Minimizado: nada se quita mientras haya tareas en curso; cuando todas terminan (con o sin error),
//     3 s después se van las que salieron bien y quedan solo las fallidas. Si lo maximizas, las que salieron
//     bien se van a los 3 s; las fallidas solo cuando les das a quitar.
//   - No tiene X: cuando ya no queda nada, el panel se minimiza y luego desaparece.
type PasoFn = (id: string, estado: EstadoPaso, detalle?: string) => void;
interface OpcionesLocal { titulo: string; tipo?: 'EDICION' | 'RECARGA'; pasos: { id: string; texto: string }[]; accion: (paso: PasoFn) => Promise<void> }
interface TareasContextType {
  iniciarTarea: (tipo: TipoTarea, parametros?: Record<string, unknown>) => Promise<Tarea | null>;
  ejecutar: (o: OpcionesLocal) => Promise<boolean>;
  // Guardar una edición en segundo plano y luego actualizar la tabla (sin bloquear la pantalla)
  guardar: (titulo: string, accion: () => Promise<unknown>, recargar?: () => Promise<unknown>) => Promise<boolean>;
  // Botón de actualizar de una tabla
  actualizar: (titulo: string, recargar: () => Promise<unknown>) => Promise<boolean>;
  activas: number;                                     // en cola o en proceso (del server)
  cerrarSesion: (despues?: () => void) => void;        // avisa si hay tareas corriendo antes de salir
}
const Ctx = createContext<TareasContextType | null>(null);
export const EVENTO_TAREA_TERMINADA = 'reserbus:tarea-terminada';

// Ejecuta `f` cuando termina una tarea de alguno de esos tipos (para recargar datos de la pantalla)
export function useAlTerminarTarea(tipos: TipoTarea[], f: () => void) {
  const ref = useRef(f);
  ref.current = f;
  const clave = tipos.join(',');
  useEffect(() => {
    const oir = (e: Event) => { if (clave.split(',').includes((e as CustomEvent<Tarea>).detail.tipo)) ref.current(); };
    window.addEventListener(EVENTO_TAREA_TERMINADA, oir);
    return () => window.removeEventListener(EVENTO_TAREA_TERMINADA, oir);
  }, [clave]);
}

const INTENTOS = 3;
const MS_AL_TERMINAR = 3000;      // maximizado: una tarea completada se va a los 3 s
const ACTIVA = (t: Tarea) => t.estado === 'EN_COLA' || t.estado === 'EN_PROCESO';
// Completada y sin nada pendiente (un archivo sin descargar sí queda pendiente)
const lista = (t: Tarea) => t.estado === 'COMPLETADA' && !(t.tiene_archivo && !t.descargada);
// Un error que puede arreglarse reintentando: sin respuesta, timeout o falla del servidor
const reintentable = (e: unknown) => {
  const s = (e as { response?: { status?: number } })?.response?.status;
  return !s || s >= 500 || s === 408 || s === 429;
};

const healthComoTarea = (h: EstadoHealth): Tarea => ({
  id: 'health', tipo: 'HEALTH', titulo: 'Conexión con el servidor', estado: h.estado, pasos: h.pasos, progreso: h.progreso, error: h.error,
});

export function TareasProvider({ children }: { children: ReactNode }) {
  const { client, logout } = useClient();
  const [tareas, setTareas] = useState<Tarea[]>([]);
  const [locales, setLocales] = useState<Tarea[]>([]);          // tareas locales y errores al crear
  const [minimizado, setMinimizado] = useState(false);
  const [health, setHealth] = useState<EstadoHealth>(leerHealth);
  const [ocultarHealth, setOcultarHealth] = useState(() => !healthActivado());
  const [salir, setSalir] = useState<null | (() => void)>(null);
  const propias = useRef(new Set<string>());                    // creadas en esta pestaña: se descargan solas
  const descargando = useRef(new Set<string>());
  const reintentos = useRef(new Map<string, () => void>());     // cómo volver a correr una tarea local fallida

  // Health check cada vez que se abre o se recarga la app (para todos, incluso sin sesión)
  useEffect(() => {
    const quitar = suscribirHealth(setHealth);
    if (healthActivado()) revisarSalud().then(refrescarParametroHealth);
    else { omitirSalud(); refrescarParametroHealth(); }
    return quitar;
  }, []);
  useEffect(() => {
    if (health.estado === 'EN_PROCESO') { setOcultarHealth(false); return; }
    if (health.pasos.every((p) => p.estado === 'OMITIDO')) setOcultarHealth(true);
  }, [health.estado]);   // eslint-disable-line react-hooks/exhaustive-deps

  const cargar = useCallback(async () => {
    try { setTareas((await listarTareas()).tareas); } catch { /* sin conexión: se reintenta en el próximo ciclo */ }
  }, []);

  // Al iniciar sesión se recuperan las tareas que siguieron corriendo. Las que ya habían terminado bien
  // mientras la persona no estaba no se muestran (las tareas son temporales): se descartan en silencio.
  const authId = client && 'auth_id' in client ? client.auth_id : null;
  useEffect(() => {
    limpiarCache();      // nueva sesión: las tablas se piden de nuevo
    if (!authId) { setTareas([]); setLocales([]); propias.current.clear(); reintentos.current.clear(); return; }
    (async () => {
      try {
        const l = (await listarTareas()).tareas;
        const viejas = l.filter(lista);
        viejas.forEach((t) => quitarTarea(t.id).catch(() => {}));
        setTareas(l.filter((t) => !lista(t)));
        if (l.some(ACTIVA)) setMinimizado(false);
      } catch { /* sin conexión */ }
    })();
  }, [authId]);

  // Mientras haya tareas activas se consulta seguido
  const hayActivas = tareas.some(ACTIVA);
  useEffect(() => {
    if (!authId || !hayActivas) return;
    const t = setInterval(cargar, 1200);
    return () => clearInterval(t);
  }, [authId, hayActivas, cargar]);

  const descargar = useCallback(async (t: Tarea) => {
    if (descargando.current.has(t.id)) return;
    descargando.current.add(t.id);
    try {
      await descargarArchivo(t);
      setTareas((l) => l.map((x) => (x.id === t.id ? { ...x, descargada: true } : x)));
    } catch (e) {
      setTareas((l) => l.map((x) => (x.id === t.id ? { ...x, estado: 'FALLIDA', error: errorDe(e, 'No se pudo descargar el archivo.').mensaje } : x)));
    } finally { descargando.current.delete(t.id); }
  }, []);

  // Avisa a las pantallas cuando una tarea termina
  const previos = useRef(new Map<string, string>());
  useEffect(() => {
    tareas.forEach((t) => {
      const antes = previos.current.get(t.id);
      if (antes && antes !== t.estado && t.estado === 'COMPLETADA') window.dispatchEvent(new CustomEvent(EVENTO_TAREA_TERMINADA, { detail: t }));
      previos.current.set(t.id, t.estado);
    });
  }, [tareas]);

  // Las tareas creadas aquí se descargan apenas terminan
  useEffect(() => {
    tareas.forEach((t) => {
      if (propias.current.has(t.id) && t.estado === 'COMPLETADA' && t.tiene_archivo && !t.descargada) descargar(t);
    });
  }, [tareas, descargar]);

  // Una tarea nueva (que no sea el health) abre el panel maximizado
  const abrir = useCallback(() => setMinimizado(false), []);

  const iniciarTarea = useCallback(async (tipo: TipoTarea, parametros: Record<string, unknown> = {}) => {
    abrir();
    for (let n = 1; n <= INTENTOS; n++) {
      try {
        const t = await crearTarea(tipo, parametros);
        propias.current.add(t.id);
        setTareas((l) => [...l.filter((x) => x.id !== t.id), t]);
        return t;
      } catch (e) {
        if (n < INTENTOS && reintentable(e)) continue;
        const id = `local-${Date.now()}`;
        reintentos.current.set(id, () => { setLocales((l) => l.filter((x) => x.id !== id)); iniciarTareaRef.current(tipo, parametros); });
        setLocales((l) => [...l, { id, tipo, titulo: 'No se pudo iniciar la tarea', estado: 'FALLIDA', pasos: [], progreso: 100, error: errorDe(e).mensaje }]);
        return null;
      }
    }
    return null;
  }, [abrir]);
  const iniciarTareaRef = useRef(iniciarTarea);
  iniciarTareaRef.current = iniciarTarea;

  // Tareas locales: corren aquí, muestran sus pasos y se reintentan solas hasta 3 veces (30 s cada intento)
  const correr = useCallback(async (id: string, { titulo, tipo = 'EDICION', pasos, accion }: OpcionesLocal): Promise<boolean> => {
    abrir();
    const lista_ = pasos.map((p) => ({ ...p, estado: 'PENDIENTE' as EstadoPaso, detalle: undefined as string | undefined }));
    const progreso = () => Math.round((lista_.filter((p) => p.estado === 'OK' || p.estado === 'ERROR').length / lista_.length) * 90) + 5;
    const publicar = (cambios: Partial<Tarea> = {}) => setLocales((l) => {
      const t: Tarea = { id, tipo, titulo, estado: 'EN_PROCESO', pasos: lista_.map((p) => ({ ...p })), progreso: progreso(), error: null, ...cambios };
      return l.some((x) => x.id === id) ? l.map((x) => (x.id === id ? { ...x, ...t } : x)) : [...l, t];
    });
    const paso: PasoFn = (pid, estado, detalle) => {
      const p = lista_.find((x) => x.id === pid);
      if (!p) return;
      p.estado = estado;
      if (detalle !== undefined) p.detalle = detalle;
      publicar();
    };
    publicar();
    let ultimo: unknown;
    for (let n = 1; n <= INTENTOS; n++) {
      try {
        if (n > 1) {
          lista_.forEach((p) => { p.estado = 'PENDIENTE'; p.detalle = undefined; });
          lista_[0].detalle = `Intento ${n} de ${INTENTOS}`;
          publicar();
        }
        await accion(paso);
        lista_.forEach((p) => { if (p.estado === 'PENDIENTE' || p.estado === 'EN_PROCESO') p.estado = 'OK'; });
        publicar({ estado: 'COMPLETADA', progreso: 100 });
        reintentos.current.delete(id);
        return true;
      } catch (e) {
        ultimo = e;
        if (!reintentable(e)) break;
      }
    }
    const msg = errorDe(ultimo).mensaje;
    const actual = lista_.find((p) => p.estado === 'EN_PROCESO') ?? lista_.find((p) => p.estado === 'PENDIENTE');
    if (actual) { actual.estado = 'ERROR'; actual.detalle = msg; }
    lista_.forEach((p) => { if (p.estado === 'PENDIENTE') p.estado = 'OMITIDO'; });
    publicar({ estado: 'FALLIDA', progreso: 100, error: msg });
    return false;
  }, [abrir]);

  const ejecutar = useCallback((o: OpcionesLocal) => {
    const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    reintentos.current.set(id, () => { correr(id, o); });
    return correr(id, o);
  }, [correr]);

  const guardar = useCallback((titulo: string, accion: () => Promise<unknown>, recargar?: () => Promise<unknown>) => ejecutar({
    titulo, tipo: 'EDICION',
    pasos: [{ id: 'guardar', texto: 'Guardar los cambios' }, ...(recargar ? [{ id: 'tabla', texto: 'Actualizar la tabla' }] : [])],
    accion: async (paso) => {
      paso('guardar', 'EN_PROCESO', 'Enviando al servidor');
      await accion();
      paso('guardar', 'OK', 'Guardado');
      if (recargar) { paso('tabla', 'EN_PROCESO', 'Pidiendo los datos nuevos'); await recargar(); paso('tabla', 'OK', 'Tabla al día'); }
    },
  }), [ejecutar]);

  const actualizar = useCallback((titulo: string, recargar: () => Promise<unknown>) => ejecutar({
    titulo, tipo: 'RECARGA',
    pasos: [{ id: 'consultar', texto: 'Consultar la base de datos' }, { id: 'mostrar', texto: 'Mostrar los datos nuevos' }],
    accion: async (paso) => { paso('consultar', 'EN_PROCESO'); await recargar(); paso('consultar', 'OK'); paso('mostrar', 'OK'); },
  }), [ejecutar]);

  // Quitar del panel: fallidas (cuando la persona lo marca), completadas (automático) y canceladas en cola
  const quitar = useCallback(async (t: Tarea) => {
    if (t.id === 'health') { setOcultarHealth(true); return; }
    if (t.id.startsWith('local-')) { reintentos.current.delete(t.id); setLocales((l) => l.filter((x) => x.id !== t.id)); return; }
    if (t.estado === 'EN_PROCESO') return;
    setTareas((l) => l.filter((x) => x.id !== t.id));
    try { await quitarTarea(t.id); } catch { cargar(); }
  }, [cargar]);

  const reintentar = useCallback(async (t: Tarea) => {
    if (t.id === 'health') { revisarSalud(); return; }
    if (t.id.startsWith('local-')) { reintentos.current.get(t.id)?.(); return; }
    try {
      const n = await reintentarTarea(t.id);
      propias.current.add(n.id);
      setTareas((l) => l.map((x) => (x.id === t.id ? n : x)));
    } catch (e) {
      setTareas((l) => l.map((x) => (x.id === t.id ? { ...x, error: errorDe(e).mensaje } : x)));
    }
  }, []);

  const activas = tareas.filter(ACTIVA).length;
  const cerrarSesion = useCallback((despues?: () => void) => {
    const hacer = async () => { await logout(); despues?.(); };
    if (activas > 0) setSalir(() => hacer);
    else hacer();
  }, [activas, logout]);

  const visibles = useMemo(() => {
    const l = [...tareas, ...locales];
    if (!ocultarHealth) l.unshift(healthComoTarea(health));
    return l;
  }, [tareas, locales, health, ocultarHealth]);

  // Cierre automático de lo completado (ver reglas arriba). Cada completada se va 3 s después de lo
  // último entre: cuando terminó y cuando se maximizó el panel.
  const terminoEn = useRef(new Map<string, number>());
  const maximizadoEn = useRef(Date.now());
  useEffect(() => { if (!minimizado) maximizadoEn.current = Date.now(); }, [minimizado]);
  const firma = visibles.map((t) => `${t.id}:${t.estado}:${t.descargada ? 1 : 0}`).join('|');
  useEffect(() => {
    const ahora = Date.now();
    visibles.forEach((t) => { if (lista(t) && !terminoEn.current.has(t.id)) terminoEn.current.set(t.id, ahora); if (!lista(t)) terminoEn.current.delete(t.id); });
    if (!visibles.length) return;
    if (minimizado) {
      // Minimizado: se espera a que no quede ninguna en curso; 3 s después se van las que salieron bien
      if (visibles.some(ACTIVA)) return;
      const ok = visibles.filter(lista);
      if (!ok.length) return;
      const t = setTimeout(() => ok.forEach((x) => quitar(x)), MS_AL_TERMINAR);
      return () => clearTimeout(t);
    }
    const timers = visibles.filter(lista).map((x) => {
      const desde = Math.max(terminoEn.current.get(x.id) ?? ahora, maximizadoEn.current);
      return setTimeout(() => quitar(x), Math.max(0, desde + MS_AL_TERMINAR - Date.now()));
    });
    return () => timers.forEach(clearTimeout);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firma, minimizado]);
  // Cuando el panel se vacía, la próxima vez vuelve a abrirse maximizado
  useEffect(() => { if (!visibles.length) setMinimizado(false); }, [visibles.length]);

  return (
    <Ctx.Provider value={{ iniciarTarea, ejecutar, guardar, actualizar, activas, cerrarSesion }}>
      {children}
      <PanelTareas tareas={visibles} minimizado={minimizado} onMinimizar={setMinimizado} onDescargar={descargar} onQuitar={quitar} onReintentar={reintentar} />
      {salir && (
        <ConfirmModal title={activas === 1 ? 'Tienes 1 tarea en curso' : `Tienes ${activas} tareas en curso`}
          message="Seguirán corriendo aunque cierres sesión. Cuando vuelvas a entrar las verás en el panel de tareas."
          primaryButtonText="Cerrar sesión" secondaryButtonText="Quedarme"
          onConfirm={() => { const f = salir; setSalir(null); f(); }} onCancel={() => setSalir(null)} />
      )}
    </Ctx.Provider>
  );
}

export function useTareas() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useTareas debe usarse dentro de TareasProvider');
  return c;
}