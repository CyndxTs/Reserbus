import { ReactNode, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCw, Search, SlidersHorizontal, X } from 'lucide-react';
import { Columna, Tabla } from './ui';
import { pBtnSecundario, pCampo } from './estilosPanel';
import type { Coleccion } from '../../lib/coleccion';
import { useTareas } from '../../features/tareas/TareasContext';

// ---------------------------------------------------------------------------------------------
// Barra de una tabla: [actualizar] [buscador] [Filtros] ............ [acciones]
// El botón de actualizar siempre va a la izquierda del buscador y su recarga aparece en el panel de tareas.
// ---------------------------------------------------------------------------------------------
export function BarraTabla({ titulo, onActualizar, busqueda, onBusqueda, placeholder = 'Buscar', filtros, activos = 0, onLimpiar, acciones }: {
  titulo: string;                                   // nombre de la tabla para la tarea "Actualizar …"
  onActualizar: () => Promise<unknown>;
  busqueda?: string; onBusqueda?: (v: string) => void; placeholder?: string;
  filtros?: ReactNode; activos?: number; onLimpiar?: () => void;
  acciones?: ReactNode;
}) {
  const { actualizar } = useTareas();
  const [girando, setGirando] = useState(false);
  const refrescar = async () => {
    if (girando) return;
    setGirando(true);
    await actualizar(`Actualizar ${titulo}`, onActualizar);
    setGirando(false);
  };
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <button type="button" onClick={refrescar} aria-label={`Actualizar ${titulo}`} title="Actualizar"
        className="boton-mov flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-brand/15 bg-white text-brand hover:border-brand/40 hover:bg-brand-soft/50">
        <RotateCw className={`h-4 w-4 ${girando ? 'animate-spin' : ''}`} />
      </button>
      {onBusqueda && (
        <label className="relative min-w-[200px] max-w-[340px] flex-1">
          <span className="sr-only">{placeholder}</span>
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-tinta-suave" />
          <input type="search" className={`${pCampo} !pl-9`} placeholder={placeholder} value={busqueda ?? ''} onChange={(e) => onBusqueda(e.target.value)} />
        </label>
      )}
      {filtros && <Filtros activos={activos} onLimpiar={onLimpiar}>{filtros}</Filtros>}
      {acciones && <div className="ml-auto flex flex-wrap items-center gap-2">{acciones}</div>}
    </div>
  );
}

// Botón "Filtros" con su panel desplegable
function Filtros({ children, activos, onLimpiar }: { children: ReactNode; activos: number; onLimpiar?: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => { if (caja.current && !caja.current.contains(e.target as Node)) setAbierto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false); };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla); };
  }, [abierto]);
  return (
    <div ref={caja} className="relative">
      <button type="button" className={`${pBtnSecundario} ${activos ? '!border-brand/50 !text-brand-dark' : ''}`} aria-expanded={abierto} onClick={() => setAbierto((v) => !v)}>
        <SlidersHorizontal /> Filtros
        {activos > 0 && <span className="rounded-full bg-brand px-1.5 py-px text-[0.7rem] font-bold text-white">{activos}</span>}
      </button>
      {abierto && (
        <div role="dialog" aria-label="Filtros"
          className="absolute left-0 top-[calc(100%+6px)] z-30 w-[min(320px,calc(100vw-2rem))] rounded-2xl border border-brand/12 bg-white p-4 shadow-[0_20px_50px_-20px_rgba(27,22,71,0.45)] [animation:aparecer_140ms_ease-out]">
          <div className="flex flex-col gap-3.5">{children}</div>
          <div className="mt-4 flex items-center justify-between border-t border-brand/10 pt-3">
            <button type="button" disabled={!activos} onClick={onLimpiar} className="cursor-pointer border-0 bg-transparent p-0 text-[0.85rem] font-semibold text-brand disabled:cursor-default disabled:text-tinta-suave/60">Limpiar filtros</button>
            <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar filtros" className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-tinta-suave hover:bg-niebla"><X className="h-4 w-4" /></button>
          </div>
        </div>
      )}
    </div>
  );
}

// Filtro de opciones dentro del panel de Filtros
export function FiltroOpciones<T extends string>({ etiqueta, valor, opciones, onCambio }: {
  etiqueta: string; valor: T | ''; opciones: { valor: T | ''; texto: string }[]; onCambio: (v: T | '') => void;
}) {
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="mb-1.5 text-[0.78rem] font-semibold text-tinta-suave">{etiqueta}</legend>
      <div className="flex flex-wrap gap-1.5">
        {opciones.map((o) => (
          <button key={o.valor || 'todos'} type="button" aria-pressed={valor === o.valor} onClick={() => onCambio(o.valor)}
            className={`cursor-pointer rounded-full border px-3 py-1.5 text-[0.82rem] font-semibold transition-colors ${valor === o.valor ? 'border-brand bg-brand text-white' : 'border-brand/15 bg-white text-tinta-suave hover:border-brand/40 hover:text-tinta'}`}>
            {o.texto}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

// Paginador: anterior / página / siguiente (sin totales)
export function Paginador({ c }: { c: Pick<Coleccion<unknown>, 'pagina' | 'irA' | 'hayAnterior' | 'haySiguiente' | 'cargando' | 'cambiandoPagina'> }) {
  if (c.cargando || (!c.hayAnterior && !c.haySiguiente)) return null;
  const boton = 'flex h-9 cursor-pointer items-center gap-1 rounded-xl border border-brand/15 bg-white px-3 text-[0.85rem] font-semibold text-tinta transition-colors hover:border-brand/40 disabled:cursor-default disabled:opacity-40';
  return (
    <nav aria-label="Páginas" className="mt-3 flex items-center justify-end gap-2">
      <button type="button" className={boton} disabled={!c.hayAnterior} onClick={() => c.irA(c.pagina - 1)}><ChevronLeft className="h-4 w-4" /> Anterior</button>
      <span className="min-w-[4.5rem] text-center text-[0.85rem] font-semibold tabular-nums text-tinta-suave">Página {c.pagina + 1}</span>
      <button type="button" className={boton} disabled={!c.haySiguiente || c.cambiandoPagina} onClick={() => c.irA(c.pagina + 1)}>Siguiente <ChevronRight className="h-4 w-4" /></button>
    </nav>
  );
}

// Tabla conectada a una colección paginada (esqueleto en la primera carga y al pedir el siguiente lote)
export function TablaColeccion<T>({ c, columnas, clave, onFila, vacio, seleccionada }: {
  c: Coleccion<T>; columnas: Columna<T>[]; clave: (f: T) => string | number; onFila?: (f: T) => void; vacio?: ReactNode; seleccionada?: string | number | null;
}) {
  return (
    <>
      {c.error && !c.filas?.length && <p role="alert" className="mb-3 rounded-xl bg-rose-50 px-3 py-2.5 text-[0.88rem] font-semibold text-rose-700">{c.error}</p>}
      <Tabla<T> filas={c.visibles} cargando={c.cargando || c.cambiandoPagina} clave={clave} onFila={onFila} vacio={vacio} columnas={columnas} seleccionada={seleccionada} />
      <Paginador c={c as unknown as Coleccion<unknown>} />
    </>
  );
}

// Esqueleto genérico para bloques que no son tablas
export const Esqueleto = ({ className = 'h-24' }: { className?: string }) => <div className={`animate-pulse rounded-xl bg-brand-soft/60 ${className}`} />;
