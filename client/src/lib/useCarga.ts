import { DependencyList, useCallback, useEffect, useRef, useState } from 'react';
import { errorDe } from './errores';
import { guardarSuelto, leerSuelto } from './coleccion';

// Carga datos de la API con estado de carga y error, y permite recargar después de guardar algo.
// Con `clave` el resultado queda en la caché de los paneles: al volver a la sección no se pide otra vez
// (solo con recargar(), al recargar la página o al iniciar sesión). recargar() no muestra esqueleto si ya
// había datos.
export function useCarga<T>(cargar: () => Promise<T>, deps: DependencyList = [], clave?: string) {
  const llave = clave ? `${clave}|${JSON.stringify(deps)}` : null;
  const enCache = llave ? leerSuelto<T>(llave) : undefined;
  const [datos, setDatosEstado] = useState<T | null>(enCache ?? null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(enCache === undefined);
  const vigente = useRef(0);
  const datosRef = useRef(datos);
  datosRef.current = datos;

  const setDatos = useCallback((v: T | null | ((d: T | null) => T | null)) => {
    setDatosEstado((d) => {
      const nuevo = typeof v === 'function' ? (v as (d: T | null) => T | null)(d) : v;
      if (llave && nuevo !== null) guardarSuelto(llave, nuevo);
      return nuevo;
    });
  }, [llave]);

  const recargar = useCallback(async () => {
    const n = ++vigente.current;
    if (datosRef.current === null) setCargando(true);
    setError(null);
    try {
      const d = await cargar();
      if (n === vigente.current) { setDatosEstado(d); if (llave) guardarSuelto(llave, d); }
    } catch (e) {
      if (n === vigente.current) setError(errorDe(e, 'No se pudo cargar la información.').mensaje);
      throw e;
    } finally {
      if (n === vigente.current) setCargando(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, llave]);

  useEffect(() => {
    if (llave) {
      const c = leerSuelto<T>(llave);
      if (c !== undefined) { setDatosEstado(c); setCargando(false); return; }
      setDatosEstado(null);
    }
    recargar().catch(() => undefined);
  }, [recargar, llave]);

  return { datos, setDatos, error, cargando, recargar: () => recargar().catch(() => undefined), recargarOFallar: recargar };
}
