import { useEffect, useRef, useState } from 'react';
import {
  Activity, AlertTriangle, CalendarPlus, Check, ChevronDown, CircleDashed, Clock, Download, FileText, Loader2, Mail, Minus, PencilLine, RefreshCw, RotateCw, Trash2, X,
} from 'lucide-react';
import type { PasoTarea } from '../../lib/health';
import type { Tarea } from './TareasService';

interface Props {
  tareas: Tarea[];
  minimizado: boolean;
  onMinimizar: (v: boolean) => void;
  onDescargar: (t: Tarea) => void;
  onQuitar: (t: Tarea) => void;
  onReintentar: (t: Tarea) => void;
}

const icono = (t: Tarea) => {
  if (t.tipo === 'HEALTH') return <Activity />;
  if (t.tipo === 'EDICION') return <PencilLine />;
  if (t.tipo === 'RECARGA') return <RefreshCw />;
  if (t.tipo === 'CORREO_BOLETO') return <Mail />;
  if (t.tipo === 'GENERAR_SALIDAS') return <CalendarPlus />;
  return <FileText />;
};
const activa = (t: Tarea) => t.estado === 'EN_PROCESO' || t.estado === 'EN_COLA';

// Línea corta del estado (vista normal)
function estadoTexto(t: Tarea) {
  const actual = t.pasos.find((p) => p.estado === 'EN_PROCESO');
  if (t.estado === 'EN_COLA') return t.en_cola_antes ? `En cola · ${t.en_cola_antes} antes` : 'En cola';
  if (t.estado === 'EN_PROCESO') return actual ? actual.texto : 'Procesando…';
  if (t.estado === 'FALLIDA') return 'No se pudo completar';
  if (t.estado === 'CANCELADA') return 'Cancelada';
  if (t.tiene_archivo && !t.descargada) return 'Lista para descargar';
  return 'Completada';
}

// Mensaje general del detalle
function mensajeGeneral(t: Tarea) {
  const hechas = t.pasos.filter((p) => p.estado === 'OK').length;
  if (t.estado === 'EN_COLA') return 'Empieza en cuanto se libere un espacio.';
  if (t.estado === 'EN_PROCESO') return t.pasos.length ? `Lleva ${hechas} de ${t.pasos.length} fases · ${t.progreso}% en total.` : `${t.progreso}% en total.`;
  if (t.estado === 'FALLIDA') return t.error || 'Falló después de 3 intentos. Puedes reintentarla.';
  if (t.tiene_archivo && t.descargada) return `${t.archivo_nombre} descargado.`;
  if (t.tiene_archivo) return `${t.archivo_nombre} está listo.`;
  return 'Terminó sin problemas.';
}

// Anillo de progreso (o el ícono del estado final)
function Indicador({ t }: { t: Tarea }) {
  if (t.estado === 'COMPLETADA') return <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><Check className="h-4 w-4" strokeWidth={3} /></span>;
  if (t.estado === 'FALLIDA') return <span className="flex h-7 w-7 items-center justify-center rounded-full bg-rose-100 text-rose-700"><AlertTriangle className="h-4 w-4" /></span>;
  if (t.estado === 'EN_COLA' || t.estado === 'CANCELADA') return <span className="flex h-7 w-7 items-center justify-center rounded-full bg-niebla text-tinta-suave"><Clock className="h-4 w-4" /></span>;
  const r = 11, c = 2 * Math.PI * r;
  return (
    <span className="relative flex h-7 w-7 items-center justify-center">
      <svg viewBox="0 0 28 28" className="absolute inset-0 h-7 w-7 -rotate-90" aria-hidden>
        <circle cx="14" cy="14" r={r} fill="none" strokeWidth="3" className="stroke-brand/15" />
        <circle cx="14" cy="14" r={r} fill="none" strokeWidth="3" strokeLinecap="round" className="stroke-brand transition-[stroke-dashoffset] duration-500"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(t.progreso, 6) / 100)} />
      </svg>
      <span className="text-[0.55rem] font-bold tabular-nums text-brand">{t.progreso}</span>
    </span>
  );
}

function IconoPaso({ p }: { p: PasoTarea }) {
  const base = 'mt-0.5 h-3.5 w-3.5 shrink-0';
  if (p.estado === 'OK') return <Check className={`${base} text-emerald-600`} strokeWidth={3} />;
  if (p.estado === 'ERROR') return <X className={`${base} text-rose-600`} strokeWidth={3} />;
  if (p.estado === 'EN_PROCESO') return <Loader2 className={`${base} animate-spin text-brand`} />;
  if (p.estado === 'OMITIDO') return <Minus className={`${base} text-tinta-suave/50`} />;
  return <CircleDashed className={`${base} text-tinta-suave/50`} />;
}
const colorFase = (p: PasoTarea) => (p.estado === 'OK' ? 'bg-emerald-500' : p.estado === 'ERROR' ? 'bg-rose-500' : p.estado === 'EN_PROCESO' ? 'bg-brand animate-pulse' : 'bg-brand/15');

const botonFila = 'inline-flex cursor-pointer items-center gap-1 rounded-md border-0 bg-transparent px-1.5 py-0.5 text-[0.75rem] font-semibold transition';

// Fila de una tarea: vista normal y, con "Ver detalle", sus fases, el mensaje de la fase actual y uno general
function Fila({ t, abierta, onAlternar, onDescargar, onQuitar, onReintentar }: {
  t: Tarea; abierta: boolean; onAlternar: () => void; onDescargar: () => void; onQuitar: () => void; onReintentar: () => void;
}) {
  const actual = t.pasos.find((p) => p.estado === 'EN_PROCESO' || p.estado === 'ERROR');
  const n = actual ? t.pasos.indexOf(actual) + 1 : t.pasos.filter((p) => p.estado === 'OK').length;
  const pendienteArchivo = t.estado === 'COMPLETADA' && t.tiene_archivo && !t.descargada;
  return (
    <li className="border-b border-brand/8 [animation:fila-entra_220ms_ease-out] last:border-b-0">
      <div className="flex items-center gap-3 px-4 pb-2 pt-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand [&_svg]:h-[18px] [&_svg]:w-[18px]">{icono(t)}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[0.88rem] font-semibold text-tinta">{t.titulo}</span>
          <span className={`block truncate text-[0.76rem] ${t.estado === 'FALLIDA' ? 'text-rose-700' : 'text-tinta-suave'}`}>{estadoTexto(t)}</span>
        </span>
        <Indicador t={t} />
      </div>
      <div className="flex flex-wrap items-center gap-1 px-4 pb-2.5 pl-16">
        <button type="button" onClick={onAlternar} aria-expanded={abierta} className={`${botonFila} text-brand hover:bg-brand-soft`}>
          {abierta ? 'Ocultar detalle' : 'Ver detalle'}<ChevronDown className={`h-3 w-3 transition-transform ${abierta ? 'rotate-180' : ''}`} />
        </button>
        {pendienteArchivo && <button type="button" onClick={onDescargar} className={`${botonFila} text-brand hover:bg-brand-soft`}><Download className="h-3 w-3" /> Descargar</button>}
        {t.estado === 'FALLIDA' && <button type="button" onClick={onReintentar} className={`${botonFila} text-brand hover:bg-brand-soft`}><RotateCw className="h-3 w-3" /> Reintentar</button>}
        {(t.estado === 'FALLIDA' || pendienteArchivo) && <button type="button" onClick={onQuitar} className={`${botonFila} text-tinta-suave hover:bg-niebla hover:text-tinta`}><Trash2 className="h-3 w-3" /> Quitar</button>}
        {t.estado === 'EN_COLA' && t.tipo !== 'HEALTH' && <button type="button" onClick={onQuitar} className={`${botonFila} text-tinta-suave hover:bg-niebla hover:text-tinta`}><X className="h-3 w-3" /> Cancelar</button>}
      </div>
      <div className={`grid transition-[grid-template-rows] duration-200 ease-out ${abierta ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="min-h-0 overflow-hidden">
          <div className="mx-4 mb-3 ml-16 rounded-xl bg-niebla/70 p-3">
            {t.pasos.length > 0 && (
              <>
                <div className="mb-1.5 flex items-center justify-between text-[0.72rem] font-semibold text-tinta-suave">
                  <span>Fase {Math.max(n, 1)} de {t.pasos.length}</span><span className="tabular-nums">{t.progreso}%</span>
                </div>
                <div className="mb-3 flex gap-1" aria-hidden>{t.pasos.map((p) => <span key={p.id} className={`h-1.5 flex-1 rounded-full ${colorFase(p)}`} />)}</div>
                <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
                  {t.pasos.map((p) => (
                    <li key={p.id} className="flex gap-2 text-[0.76rem]">
                      <IconoPaso p={p} />
                      <span className="min-w-0">
                        <span className={`${p.estado === 'PENDIENTE' || p.estado === 'OMITIDO' ? 'text-tinta-suave' : 'text-tinta'} font-medium`}>{p.texto}</span>
                        {p.detalle && <span className={`block break-words ${p.estado === 'ERROR' ? 'text-rose-700' : 'text-tinta-suave'}`}>{p.detalle}</span>}
                      </span>
                    </li>
                  ))}
                </ol>
              </>
            )}
            <p className={`m-0 ${t.pasos.length ? 'mt-2.5 border-t border-brand/10 pt-2' : ''} text-[0.75rem] ${t.estado === 'FALLIDA' ? 'text-rose-700' : 'text-tinta-suave'}`}>{mensajeGeneral(t)}</p>
          </div>
        </div>
      </div>
    </li>
  );
}

type Fase = 'entrando' | 'abierto' | 'cerrando' | 'saliendo';

// Panel flotante de tareas (abajo a la derecha).
// Aparece con un fundido, minimizado, y luego se abre; al terminar todo se cierra y luego se desvanece.
export default function PanelTareas({ tareas: entrantes, minimizado, onMinimizar, onDescargar, onQuitar, onReintentar }: Props) {
  const [tareas, setTareas] = useState(entrantes);       // se conservan mientras dura la animación de cierre
  const [fase, setFase] = useState<Fase | null>(entrantes.length ? 'entrando' : null);
  const relojes = useRef<number[]>([]);
  const limpiar = () => { relojes.current.forEach(clearTimeout); relojes.current = []; };
  const despues = (ms: number, f: () => void) => { relojes.current.push(window.setTimeout(f, ms)); };

  useEffect(() => {
    if (entrantes.length) {
      setTareas(entrantes);
      if (fase === null || fase === 'cerrando' || fase === 'saliendo') {
        limpiar();
        setFase('entrando');
        despues(280, () => setFase('abierto'));
      } else if (fase === 'entrando' && !relojes.current.length) despues(280, () => setFase('abierto'));
      return;
    }
    if (fase === null || fase === 'cerrando' || fase === 'saliendo') return;
    limpiar();
    setFase('cerrando');
    despues(260, () => setFase('saliendo'));
    despues(480, () => { setFase(null); setTareas([]); });
  }, [entrantes]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => limpiar, []);

  const [abiertas, setAbiertas] = useState<Set<string>>(new Set());
  if (!fase || !tareas.length) return null;

  // Visualmente minimizado mientras entra o se cierra
  const chico = minimizado || fase !== 'abierto';
  const enCurso = tareas.filter(activa);
  const fallidas = tareas.filter((t) => t.estado === 'FALLIDA').length;
  const titulo = enCurso.length === 1 ? 'Realizando tarea…'
    : enCurso.length > 1 ? 'Tareas en curso'
      : fallidas ? (fallidas === 1 ? '1 tarea falló' : `${fallidas} tareas fallaron`)
        : 'Tareas completadas';
  const total = enCurso.length ? Math.round(enCurso.reduce((s, t) => s + t.progreso, 0) / enCurso.length) : 100;

  return (
    <section aria-label="Tareas en segundo plano" aria-live="polite"
      className={`fixed bottom-3 right-3 z-[900] overflow-hidden rounded-2xl border border-brand/10 bg-white text-left shadow-[0_24px_60px_-20px_rgba(27,22,71,0.45)] transition-[width,opacity,transform] duration-[260ms] ease-[cubic-bezier(0.16,1,0.3,1)] sm:bottom-5 sm:right-5
        ${chico ? 'w-[min(270px,calc(100vw-24px))]' : 'w-[min(400px,calc(100vw-24px))]'}
        ${fase === 'saliendo' ? 'translate-y-2 opacity-0' : 'opacity-100'} ${fase === 'entrando' ? '[animation:panel-entra_280ms_ease-out]' : ''}`}>
      <header className="relative flex items-center gap-2.5 bg-tinta py-2.5 pl-3 pr-2 text-white">
        <span className={`flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full px-1.5 text-[0.75rem] font-bold tabular-nums ${enCurso.length ? 'bg-senal text-tinta' : fallidas ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-white'}`}>
          {enCurso.length || (fallidas ? <AlertTriangle className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" strokeWidth={3} />)}
        </span>
        <h2 className="m-0 min-w-0 flex-1 truncate text-[0.88rem] font-semibold">{titulo}</h2>
        <span className="shrink-0 text-[0.8rem] font-semibold tabular-nums text-white/85">{total}%</span>
        <button type="button" onClick={() => onMinimizar(!minimizado)} aria-label={minimizado ? 'Maximizar tareas' : 'Minimizar tareas'} aria-expanded={!minimizado}
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-white/80 transition hover:bg-white/10 hover:text-white">
          <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${minimizado ? 'rotate-180' : ''}`} />
        </button>
        <span className="absolute inset-x-0 bottom-0 h-0.5 bg-white/10"><span className="block h-full bg-senal transition-[width] duration-500" style={{ width: `${total}%` }} /></span>
      </header>
      <div className={`grid transition-[grid-template-rows] duration-[260ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${chico ? 'grid-rows-[0fr]' : 'grid-rows-[1fr]'}`}>
        <ul className="m-0 min-h-0 max-h-[min(440px,60vh)] list-none overflow-y-auto p-0">
          {tareas.map((t) => (
            <Fila key={t.id} t={t} abierta={abiertas.has(t.id)}
              onAlternar={() => setAbiertas((s) => { const x = new Set(s); if (x.has(t.id)) x.delete(t.id); else x.add(t.id); return x; })}
              onDescargar={() => onDescargar(t)} onQuitar={() => onQuitar(t)} onReintentar={() => onReintentar(t)} />
          ))}
        </ul>
      </div>
    </section>
  );
}
