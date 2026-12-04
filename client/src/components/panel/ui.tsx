import { ReactNode, createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CircleCheck, Inbox, X } from 'lucide-react';
import { pBtnIcono, pSuperficie } from './estilosPanel';

// ---------------------------------------------------------------------------
// Encabezado de cada pantalla del panel: título + descripción + acciones a la derecha
// ---------------------------------------------------------------------------
export const Encabezado = ({ titulo, descripcion, acciones }: { titulo: string; descripcion?: ReactNode; acciones?: ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div className="min-w-0">
      <span aria-hidden className="mb-2.5 block h-1 w-10 rounded-full bg-[linear-gradient(90deg,#4f2ff0,#ff5a1f)]" />
      <h1 className="font-display text-[1.6rem] font-bold leading-tight tracking-tight text-tinta">{titulo}</h1>
      {descripcion && <p className="mt-1.5 max-w-[62ch] text-[0.95rem] text-tinta-suave">{descripcion}</p>}
    </div>
    {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
  </div>
);

// ---------------------------------------------------------------------------
// Pestañas (subsecciones de una pantalla)
// ---------------------------------------------------------------------------
export function Pestanas<T extends string>({ valor, opciones, onCambio }: { valor: T; opciones: { id: T; texto: string; cuenta?: number }[]; onCambio: (v: T) => void }) {
  return (
    <div role="tablist" className="mb-5 flex gap-1 overflow-x-auto border-b border-brand/10">
      {opciones.map((o) => (
        <button key={o.id} role="tab" aria-selected={valor === o.id} type="button" onClick={() => onCambio(o.id)}
          className={`relative -mb-px flex shrink-0 cursor-pointer items-center gap-2 border-0 border-b-2 bg-transparent px-3.5 py-2.5 text-[0.92rem] font-semibold transition-colors duration-150 ${
            valor === o.id ? 'border-senal text-brand-dark' : 'border-transparent text-tinta-suave hover:text-brand'}`}>
          {o.texto}
          {o.cuenta !== undefined && <span className={`rounded-full px-2 py-0.5 text-[0.72rem] tabular-nums ${valor === o.id ? 'bg-brand text-white' : 'bg-brand-soft text-brand-dark'}`}>{o.cuenta}</span>}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tabla de datos: encabezado fijo, números alineados, fila clicable opcional, esqueleto y vacío
// ---------------------------------------------------------------------------
export interface Columna<T> {
  id: string;
  titulo: ReactNode;
  celda: (fila: T) => ReactNode;
  alinear?: 'left' | 'right' | 'center';
  ancho?: string;            // ej. 'w-32'
  ocultarEnMovil?: boolean;
}

export function Tabla<T>({ columnas, filas, clave, cargando, vacio, onFila, seleccionada }: {
  columnas: Columna<T>[]; filas: T[] | null; clave: (f: T) => string | number; cargando?: boolean;
  vacio?: ReactNode; onFila?: (f: T) => void; seleccionada?: string | number | null;
}) {
  const al = (a?: string) => (a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : 'text-left');
  return (
    <div className={`${pSuperficie} overflow-hidden`}>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[0.9rem] tabular-nums">
          <thead>
            <tr className="border-b border-brand/15 bg-brand-soft/70">
              {columnas.map((c) => (
                <th key={c.id} scope="col" className={`whitespace-nowrap px-4 py-2.5 text-[0.75rem] font-bold uppercase tracking-[0.04em] text-brand-dark ${al(c.alinear)} ${c.ancho ?? ''} ${c.ocultarEnMovil ? 'max-md:hidden' : ''}`}>{c.titulo}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(cargando || filas === null) && Array.from({ length: 6 }, (_, i) => (
              <tr key={`e${i}`} className="border-b border-brand/5 last:border-0">
                {columnas.map((c) => (
                  <td key={c.id} className={`px-4 py-3.5 ${c.ocultarEnMovil ? 'max-md:hidden' : ''}`}>
                    <span className="block h-3 animate-pulse rounded bg-brand-soft/70" style={{ width: `${40 + ((i * 17 + c.id.length * 11) % 50)}%` }} />
                  </td>
                ))}
              </tr>
            ))}
            {!cargando && filas?.map((f) => {
              const k = clave(f);
              return (
                <tr key={k} onClick={onFila ? () => onFila(f) : undefined}
                  onKeyDown={onFila ? (e) => { if (e.key === 'Enter') onFila(f); } : undefined}
                  tabIndex={onFila ? 0 : undefined}
                  className={`border-b border-brand/5 transition-colors duration-100 last:border-0 ${onFila ? 'cursor-pointer hover:bg-niebla focus-visible:bg-niebla' : ''} ${seleccionada === k ? 'bg-brand-soft/50 hover:bg-brand-soft/60' : ''}`}>
                  {columnas.map((c) => (
                    <td key={c.id} className={`px-4 py-3 align-middle text-tinta ${al(c.alinear)} ${c.ocultarEnMovil ? 'max-md:hidden' : ''}`}>{c.celda(f)}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!cargando && filas && filas.length === 0 && <div className="border-t border-brand/5">{vacio ?? <Vacio titulo="Sin resultados" />}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Estado vacío que enseña qué hacer
// ---------------------------------------------------------------------------
export const Vacio = ({ titulo, texto, accion, icono }: { titulo: string; texto?: ReactNode; accion?: ReactNode; icono?: ReactNode }) => (
  <div className="flex flex-col items-center px-6 py-12 text-center">
    <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-soft text-brand [&_svg]:h-5 [&_svg]:w-5">{icono ?? <Inbox />}</span>
    <p className="font-semibold text-tinta">{titulo}</p>
    {texto && <p className="mt-1 max-w-[46ch] text-[0.9rem] text-tinta-suave">{texto}</p>}
    {accion && <div className="mt-4">{accion}</div>}
  </div>
);

// Pastilla de estado (activo, deshabilitado, en ruta…)
const TONOS = {
  ok: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  neutro: 'bg-niebla text-tinta-suave ring-brand/10',
  marca: 'bg-brand-soft text-brand-dark ring-brand/15',
  alerta: 'bg-senal-soft text-tinta ring-senal/30',
  mal: 'bg-rose-50 text-rose-700 ring-rose-200',
};
export const Pill = ({ tono = 'neutro', children, punto }: { tono?: keyof typeof TONOS; children: ReactNode; punto?: boolean }) => (
  <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[0.76rem] font-semibold ring-1 ring-inset ${TONOS[tono]}`}>
    {punto && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
    {children}
  </span>
);

// ---------------------------------------------------------------------------
// Panel lateral (hoja) para crear y editar sin perder de vista la lista
// ---------------------------------------------------------------------------
export function Hoja({ abierta, titulo, descripcion, onCerrar, children, pie, ancho = 'max-w-[520px]' }: {
  abierta: boolean; titulo: ReactNode; descripcion?: ReactNode; onCerrar: () => void; children: ReactNode; pie?: ReactNode; ancho?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierta) return;
    const previo = document.activeElement as HTMLElement | null;
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    document.addEventListener('keydown', tecla);
    const t = setTimeout(() => ref.current?.querySelector<HTMLElement>('input, select, textarea, button:not([data-cerrar])')?.focus(), 60);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', tecla); clearTimeout(t); document.body.style.overflow = ''; previo?.focus?.(); };
  }, [abierta, onCerrar]);
  if (!abierta) return null;
  return createPortal(
    <div className="fixed inset-0 z-[900] flex justify-end">
      <div className="absolute inset-0 bg-tinta/30 [animation:aparecer_150ms_ease-out]" onClick={onCerrar} />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={typeof titulo === "string" ? titulo : undefined}
        className={`relative flex h-full w-full ${ancho} flex-col bg-white shadow-[-24px_0_60px_-30px_rgba(27,22,71,0.45)] [animation:hoja_220ms_cubic-bezier(0.16,1,0.3,1)]`}>
        <div className="flex items-start justify-between gap-4 border-b border-brand/10 px-6 py-5">
          <div className="min-w-0">
            <h2 className="text-[1.15rem] font-bold text-tinta">{titulo}</h2>
            {descripcion && <p className="mt-1 text-[0.88rem] text-tinta-suave">{descripcion}</p>}
          </div>
          <button type="button" data-cerrar aria-label="Cerrar" className={pBtnIcono} onClick={onCerrar}><X /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {pie && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-brand/10 bg-niebla/50 px-6 py-4">{pie}</div>}
      </div>
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------------------
// Avisos breves (toasts) para confirmar acciones
// ---------------------------------------------------------------------------
type Toast = { id: number; tipo: 'ok' | 'error'; texto: string; detalle?: ReactNode };
const ToastCtx = createContext<(t: Omit<Toast, 'id'>) => void>(() => {});
export const useAviso = () => useContext(ToastCtx);

export function ProveedorAvisos({ children }: { children: ReactNode }) {
  const [lista, setLista] = useState<Toast[]>([]);
  const avisar = useCallback((t: Omit<Toast, 'id'>) => {
    const id = Date.now() + Math.random();
    setLista((l) => [...l, { ...t, id }]);
    setTimeout(() => setLista((l) => l.filter((x) => x.id !== id)), t.detalle ? 12000 : 4500);
  }, []);
  return (
    <ToastCtx.Provider value={avisar}>
      {children}
      {createPortal(
        <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-[1000] flex w-[min(420px,calc(100vw-2rem))] flex-col gap-2">
          {lista.map((t) => (
            <div key={t.id} role={t.tipo === 'error' ? 'alert' : 'status'}
              className={`pointer-events-auto flex items-start gap-3 rounded-2xl border bg-white px-4 py-3 text-[0.9rem] shadow-[0_12px_32px_-12px_rgba(27,22,71,0.35)] [animation:toast_200ms_cubic-bezier(0.16,1,0.3,1)] ${t.tipo === 'error' ? 'border-rose-200' : 'border-emerald-200'}`}>
              {t.tipo === 'error' ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" /> : <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />}
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-tinta">{t.texto}</p>
                {t.detalle && <div className="mt-1 break-all text-[0.82rem] text-tinta-suave">{t.detalle}</div>}
              </div>
              <button type="button" aria-label="Cerrar aviso" className="-mr-1 cursor-pointer border-0 bg-transparent p-0.5 text-tinta-suave hover:text-tinta" onClick={() => setLista((l) => l.filter((x) => x.id !== t.id))}><X className="h-4 w-4" /></button>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastCtx.Provider>
  );
}

// Campo de formulario con etiqueta y error (los inputs llevan la clase pCampo)
export const Campo = ({ etiqueta, htmlFor, error, ayuda, children, className = '' }: {
  etiqueta: string; htmlFor?: string; error?: string | null; ayuda?: ReactNode; children: ReactNode; className?: string;
}) => (
  <div className={className}>
    <label htmlFor={htmlFor} className="mb-1 block text-[0.8rem] font-semibold text-tinta-suave">{etiqueta}</label>
    {children}
    {error ? <p className="mt-1 text-[0.78rem] font-semibold text-rose-600">{error}</p> : ayuda ? <p className="mt-1 text-[0.78rem] text-tinta-suave">{ayuda}</p> : null}
  </div>
);

// Interruptor accesible (activo / inactivo)
export const Interruptor = ({ activo, onCambio, etiqueta, disabled }: { activo: boolean; onCambio: (v: boolean) => void; etiqueta: string; disabled?: boolean }) => (
  <button type="button" role="switch" aria-checked={activo} aria-label={etiqueta} disabled={disabled} onClick={(e) => { e.stopPropagation(); onCambio(!activo); }}
    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-0 p-0 transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${activo ? 'bg-brand' : 'bg-brand/20'}`}>
    <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform duration-150 ${activo ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
  </button>
);

// Cifra de resumen (sin adornos: etiqueta y valor)
// tono: color del acento de la cifra (paleta Reserbus)
const TONO_CIFRA = { brand: 'border-brand', senal: 'border-senal', violeta: 'border-[#8f7bff]', tinta: 'border-tinta' } as const;
export const Cifra = ({ etiqueta, valor, nota, tono = 'brand' }: { etiqueta: string; valor: ReactNode; nota?: ReactNode; tono?: keyof typeof TONO_CIFRA }) => (
  <div className={`min-w-0 border-l-[3px] pl-3.5 ${TONO_CIFRA[tono]}`}>
    <p className="text-[0.78rem] font-semibold text-tinta-suave">{etiqueta}</p>
    <p className="mt-0.5 truncate text-[1.6rem] font-bold leading-tight tabular-nums text-tinta">{valor}</p>
    {nota && <p className="mt-0.5 text-[0.8rem] text-tinta-suave">{nota}</p>}
  </div>
);
