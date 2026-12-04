import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { errorDe } from './errores';

// ---------------------------------------------------------------------------------------------
// Caché de datos de los paneles. Las tablas NO se vuelven a pedir al navegar entre secciones:
// solo se recargan al editar algo, con el botón de actualizar, al recargar la página o al iniciar sesión.
// ---------------------------------------------------------------------------------------------
interface Entrada { filas: unknown[]; completo: boolean; error: string | null }
const almacen = new Map<string, Entrada>();
const datosSueltos = new Map<string, unknown>();       // para useCarga con clave (selectores, resúmenes)
const oyentes = new Set<() => void>();
let version = 0;
const avisar = () => { version++; oyentes.forEach((f) => f()); };
const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };

// Al iniciar o cerrar sesión se olvida todo
export function limpiarCache() { almacen.clear(); datosSueltos.clear(); avisar(); }
// Al editar algo: se olvidan las otras combinaciones de filtros de esa colección (se piden de nuevo al verlas)
export function invalidar(prefijo: string, menos?: string) {
  [...almacen.keys()].forEach((k) => { if (k.startsWith(`${prefijo}|`) && k !== menos) almacen.delete(k); });
  [...datosSueltos.keys()].forEach((k) => { if (k === prefijo || k.startsWith(`${prefijo}|`)) datosSueltos.delete(k); });
}
export const leerSuelto = <T,>(clave: string) => datosSueltos.get(clave) as T | undefined;
export const guardarSuelto = (clave: string, v: unknown) => { datosSueltos.set(clave, v); };

export const LOTE = 30;           // filas por pedido a la BD
export const POR_PAGINA = 10;     // filas por página en pantalla

type Pedir<T> = (p: { desde: number; limite: number }) => Promise<T[]>;

// Colección paginada: pide de a 30 y muestra de a 10; al pasar de lo cargado pide los siguientes 30 y
// guarda los anteriores en memoria (la navegación no vuelve a pedir lo que ya vio).
export function useColeccion<T>(clave: string, filtros: Record<string, unknown>, pedir: Pedir<T>) {
  const llave = `${clave}|${JSON.stringify(filtros)}`;
  useSyncExternalStore(suscribir, () => version);
  const entrada = almacen.get(llave) as { filas: T[]; completo: boolean; error: string | null } | undefined;
  const [pagina, setPaginaEstado] = useState(0);
  const [pidiendo, setPidiendo] = useState(false);
  const pedirRef = useRef(pedir);
  pedirRef.current = pedir;
  const enVuelo = useRef(new Set<string>());

  const traer = useCallback(async (desde: number, k: string) => {
    const marca = `${k}#${desde}`;
    if (enVuelo.current.has(marca)) return;
    enVuelo.current.add(marca);
    setPidiendo(true);
    try {
      const filas = await pedirRef.current({ desde, limite: LOTE });
      const previo = almacen.get(k);
      const base = desde === 0 ? [] : (previo?.filas ?? []).slice(0, desde);
      almacen.set(k, { filas: [...base, ...filas], completo: filas.length < LOTE, error: null });
    } catch (e) {
      const previo = almacen.get(k);
      almacen.set(k, { filas: previo?.filas ?? [], completo: previo?.completo ?? true, error: errorDe(e, 'No se pudo cargar la información.').mensaje });
    } finally {
      enVuelo.current.delete(marca);
      setPidiendo(false);
      avisar();
    }
  }, []);

  // Primera vez que se ve esta combinación de filtros
  useEffect(() => {
    setPaginaEstado(0);
    if (!almacen.has(llave)) traer(0, llave);
  }, [llave, traer]);

  const filas: T[] | null = entrada?.filas ?? null;
  const completo = entrada?.completo ?? false;
  const paginasCargadas = filas ? Math.max(1, Math.ceil(filas.length / POR_PAGINA)) : 1;
  const haySiguiente = filas !== null && (pagina + 1 < paginasCargadas || !completo);

  const irA = useCallback(async (p: number) => {
    if (p < 0) return;
    const necesarias = (p + 1) * POR_PAGINA;
    const actuales = almacen.get(llave);
    if (actuales && actuales.filas.length < necesarias && !actuales.completo) await traer(actuales.filas.length, llave);
    const ahora = almacen.get(llave);
    if (ahora && p * POR_PAGINA >= ahora.filas.length && p > 0) return;    // no había más
    setPaginaEstado(p);
  }, [llave, traer]);

  // Vuelve a pedir lo que ya estaba cargado (en lotes de 30), sin esqueleto
  const recargar = useCallback(async () => {
    const cuantas = Math.max(LOTE, Math.ceil((almacen.get(llave)?.filas.length ?? 0) / LOTE) * LOTE);
    invalidar(clave, llave);
    const nuevas: T[] = [];
    let completoNuevo = false;
    try {
      for (let desde = 0; desde < cuantas; desde += LOTE) {
        const lote = await pedirRef.current({ desde, limite: LOTE });
        nuevas.push(...lote);
        if (lote.length < LOTE) { completoNuevo = true; break; }
      }
      almacen.set(llave, { filas: nuevas, completo: completoNuevo, error: null });
    } catch (e) {
      const previo = almacen.get(llave);
      almacen.set(llave, { filas: previo?.filas ?? [], completo: previo?.completo ?? true, error: errorDe(e).mensaje });
      avisar();
      throw e;
    }
    const maxPagina = Math.max(0, Math.ceil(nuevas.length / POR_PAGINA) - 1);
    setPaginaEstado((p) => Math.min(p, maxPagina));
    avisar();
  }, [clave, llave]);

  // Cambia filas en memoria (p. ej. un interruptor) sin volver a pedir
  const mutar = useCallback((f: (filas: T[]) => T[]) => {
    const e = almacen.get(llave);
    if (!e) return;
    almacen.set(llave, { ...e, filas: f(e.filas as T[]) });
    avisar();
  }, [llave]);

  const visibles = useMemo(() => (filas ? filas.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA) : null), [filas, pagina]);
  const cambiandoPagina = pidiendo && filas !== null && pagina * POR_PAGINA >= filas.length;

  return {
    filas, visibles, pagina, irA, haySiguiente, hayAnterior: pagina > 0, completo,
    cargando: filas === null, pidiendo, cambiandoPagina, error: entrada?.error ?? null, recargar, mutar,
  };
}
export type Coleccion<T> = ReturnType<typeof useColeccion<T>>;

// Valor que tarda en asentarse (para no pedir a la BD con cada tecla del buscador)
export function useDiferido<T>(valor: T, ms = 300) {
  const [v, setV] = useState(valor);
  useEffect(() => { const t = setTimeout(() => setV(valor), ms); return () => clearTimeout(t); }, [valor, ms]);
  return v;
}
