import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Clock3, Pause, Play } from 'lucide-react';
import Pagina from '../../../../components/layout/Pagina';
import Hero3D from '../../../../components/three/Hero3D';
import Aviso from '../../../../components/ui/Aviso';
import BuscadorViaje from '../../components/BuscadorViaje';
import { listarDepartamentos } from '../../services/UbicacionService';
import { Departamento, SearchValues } from '../../utils/BuscarViajeUtil';
import ContactoSection from '../../../static/components/ContactoSection';

// Inicio (taste-skill, página de software): el hero solo en la primera pantalla con el buscador dentro,
// luego el producto tal como se ve (app-frame), los trasbordos, los destinos y el contacto.
// Cada sección ocupa una pantalla en escritorio, con el h2 arriba. La escena 3D del bus es el único efecto.
const seccion = 'flex flex-col justify-start py-20 lg:min-h-[100svh] lg:py-[120px]';
const h2 = 'max-w-[40rem] font-display text-[clamp(1.8rem,3.4vw,2.9rem)] font-bold leading-[1.08] tracking-tight';
const bajada = 'mt-4 max-w-[36rem] text-[1.1rem] leading-relaxed text-tinta-suave';

function Home() {
  const navigate = useNavigate();
  const [departamentos, setDepartamentos] = useState<Departamento[]>([]);
  const [errorTerminales, setErrorTerminales] = useState(false);
  const [destino, setDestino] = useState<string>('');

  useEffect(() => {
    listarDepartamentos().then(setDepartamentos).catch(() => setErrorTerminales(true));
  }, []);

  // La búsqueda vive en la URL: así se puede recargar y cambiar de fecha desde los resultados
  const buscar = (v: SearchValues) => {
    const q = new URLSearchParams({ origen: v.origen, destino: v.destino, fecha: v.salida, pasajeros: String(v.pasajeros) });
    navigate(`/resultados?${q.toString()}`);
  };
  const elegirDestino = (d: Departamento) => {
    setDestino(String(d.id));
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    setTimeout(() => document.getElementById('origen')?.focus({ preventScroll: true }), 400);
  };

  return (
    <Pagina>
      {/* 1. HERO: qué es, dónde y el buscador (la acción principal) */}
      <section aria-labelledby="hero-h" className="relative grid content-center items-center gap-x-2 gap-y-8 pb-10 pt-8 lg:min-h-[calc(100svh-5rem)] lg:grid-cols-[0.95fr_1.05fr] lg:pt-4">
        <div className="relative z-10">
          <h1 id="hero-h" className="font-display text-[clamp(2.3rem,4.5vw,4rem)] font-bold leading-[1.02] tracking-tight">
            <span className="entra-linea whitespace-nowrap"><span>Pasajes de bus</span></span>
            <span className="entra-linea whitespace-nowrap"><span className="text-brand">en todo el Perú</span></span>
          </h1>
          <p className="entra-sigue mt-6 max-w-[33rem] text-[1.15rem] leading-relaxed text-tinta-suave" style={{ ['--i' as string]: 0 }}>
            Encuentra tu bus, elige tu asiento y viaja tranquilo. Todo en un par de clics.
          </p>
        </div>
        {/* En el celular el buscador va antes que el bus 3D: la acción principal queda en la primera pantalla */}
        <div className="entra-bloque relative order-3 -mx-4 h-[380px] sm:mx-0 sm:h-[520px] lg:order-none lg:h-[min(72vh,720px)]">
          {/* halo de marca detrás del bus */}
          <div aria-hidden className="pointer-events-none absolute inset-[8%] rounded-full bg-[radial-gradient(circle_at_45%_55%,rgba(79,47,240,0.38),rgba(143,123,255,0.18)_45%,transparent_70%)] blur-2xl" />
          <div aria-hidden className="pointer-events-none absolute bottom-[18%] right-[12%] h-28 w-28 rounded-full bg-senal/30 blur-3xl" />
          <div className="absolute inset-0 [mask-image:linear-gradient(to_right,transparent,#000_14%,#000_86%,transparent),linear-gradient(to_bottom,#000_70%,transparent)] [mask-composite:intersect] [-webkit-mask-composite:source-in]"><Hero3D /></div>
        </div>
        <div className="entra-sigue relative z-10 order-2 lg:order-none lg:col-span-2" style={{ ['--i' as string]: 2 }}>
          <BuscadorViaje departamentos={departamentos} onBuscar={buscar} inicial={destino ? { destino } : undefined} />
          {errorTerminales && <div className="mt-4"><Aviso tipo="error">No pudimos cargar los destinos. Revisa tu conexión y recarga la página.</Aviso></div>}
        </div>
      </section>

      {/* 2. EL PRODUCTO: resultados + mapa del bus, como se ven en la app */}
      <section aria-labelledby="mapa-h" className={seccion}>
        <h2 id="mapa-h" className={h2}>Tu asiento, elegido en el mapa del bus</h2>
        <p className={bajada}>Mira el bus por dentro y quédate con la ventana que quieres. Sin sorpresas al subir.</p>
        <MarcoApp />
      </section>

      {/* 3. TRASBORDOS: lo que diferencia a Reserbus */}
      <section aria-labelledby="trasbordo-h" className={seccion}>
        <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <h2 id="trasbordo-h" className={h2}>Viajes con trasbordo entre empresas</h2>
            <p className={bajada}>¿No hay bus directo? Juntamos dos empresas en un mismo viaje y tú solo te preocupas por llegar.</p>
          </div>
          <DiagramaTrasbordo />
        </div>
      </section>

      {/* 4. DESTINOS: los departamentos reales, cada uno lleva al buscador */}
      <section aria-labelledby="destinos-h" className={seccion}>
        <h2 id="destinos-h" className={h2}>
          Destinos en los <span className="text-brand">{departamentos.length || 25}</span> departamentos
        </h2>
        <p className={bajada}>¿A dónde te escapas? Toca un destino y arrancamos desde ahí.</p>
        <ul className="m-0 mt-10 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-5">
          {(departamentos.length ? departamentos : []).map((d) => (
            <li key={d.id}>
              <button type="button" onClick={() => elegirDestino(d)}
                className="levanta group flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border border-brand/12 bg-white/85 px-4 py-3.5 text-left hover:border-brand/35">
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-tinta">{d.nombre}</span>
                  <span className="block text-[0.82rem] text-tinta-suave">{d.terminales} {d.terminales === 1 ? 'terminal' : 'terminales'}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-brand transition-transform duration-150 group-hover:translate-x-[3px]" />
              </button>
            </li>
          ))}
          {!departamentos.length && Array.from({ length: 10 }, (_, i) => <li key={i} className="h-[66px] animate-pulse rounded-2xl bg-white/60" />)}
        </ul>
      </section>

      <ContactoSection />
    </Pagina>
  );
}

// ---------------------------------------------------------------------------------------------
// La app tal como se ve: lista de salidas a la izquierda y el mapa del bus de la elegida a la derecha.
// ---------------------------------------------------------------------------------------------
const SALIDAS = [
  { emp: 'Transportes Andes', sale: '08:00', llega: '14:30', dur: '6 h 30 min', tipo: 'Directo', precio: 'S/ 58.00', libres: 23 },
  { emp: 'Transportes Andes', sale: '22:00', llega: '04:30', dur: '6 h 30 min', tipo: 'Directo', precio: 'S/ 58.00', libres: 31 },
  { emp: 'Expreso Altiplano', sale: '21:30', llega: '04:20', dur: '6 h 50 min', tipo: 'Directo', precio: 'S/ 54.00', libres: 12 },
];
const OCUPADOS = new Set(['1A', '1B', '2C', '3A', '3D', '4B', '5C', '5D', '6A', '8B', '8C', '9D', '10A', '10B']);
const ELEGIDOS = ['7A', '7B'];

function MarcoApp() {
  return (
    <div className="mt-10 overflow-hidden rounded-[1.5rem] border border-brand/12 bg-white shadow-[0_40px_90px_-40px_rgba(27,22,71,0.45)]">
      <div className="flex items-center gap-2 border-b border-brand/10 bg-niebla/70 px-4 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-tinta/15" /><span className="h-2.5 w-2.5 rounded-full bg-tinta/15" /><span className="h-2.5 w-2.5 rounded-full bg-tinta/15" />
        <span className="ml-3 truncate rounded-lg bg-white px-3 py-1 text-[0.78rem] text-tinta-suave">reserbus · Arequipa → Puno · 1 pasajero más</span>
      </div>
      <div className="grid lg:grid-cols-[1fr_1.05fr]">
        <div className="border-b border-brand/10 p-4 sm:p-5 lg:border-b-0 lg:border-r">
          <p className="m-0 mb-3 text-[0.8rem] font-semibold text-tinta-suave">3 salidas · ordenadas por llegada</p>
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {SALIDAS.map((s, i) => (
              <li key={s.sale} className={`rounded-2xl border p-3.5 ${i === 0 ? 'border-senal bg-senal-soft/40' : 'border-brand/10'}`}>
                <div className="flex items-center justify-between gap-2 text-[0.8rem] text-tinta-suave">
                  <span className="font-semibold text-tinta">{s.emp}</span><span>{s.tipo}</span>
                </div>
                <div className="mt-1.5 flex items-center gap-3">
                  <span className="font-display text-[1.05rem] font-bold tabular-nums">{s.sale}</span>
                  <span className="h-px flex-1 bg-brand/20" />
                  <span className="text-[0.75rem] text-tinta-suave">{s.dur}</span>
                  <span className="h-px flex-1 bg-brand/20" />
                  <span className="font-display text-[1.05rem] font-bold tabular-nums">{s.llega}</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[0.8rem]">
                  <span className="text-tinta-suave">T. Terrestre Arequipa → T. Terrestre Puno · {s.libres} libres</span>
                  <span className="font-bold text-tinta">{s.precio}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="grid gap-5 p-4 sm:grid-cols-[auto_1fr] sm:p-5">
          <div aria-label="Mapa del bus: 2 asientos elegidos, 7A y 7B" role="img" className="mx-auto rounded-[1.6rem] border-2 border-brand/15 bg-niebla/60 p-3">
            <div className="mb-2 flex justify-between px-1 text-[0.65rem] font-semibold text-tinta-suave"><span>Frente</span><span>Chofer</span></div>
            <div className="grid grid-cols-[repeat(2,28px)_14px_repeat(2,28px)] gap-1.5">
              {Array.from({ length: 10 }, (_, f) => ['A', 'B', '', 'C', 'D'].map((c) => {
                if (!c) return <span key={`${f}-p`} />;
                const id = `${f + 1}${c}`;
                const ocupado = OCUPADOS.has(id), elegido = ELEGIDOS.includes(id);
                return (
                  <span key={id} className={`flex h-7 items-center justify-center rounded-md text-[0.6rem] font-bold ${elegido ? 'bg-senal text-tinta' : ocupado ? 'bg-tinta/15 text-tinta/35' : 'border border-brand/25 bg-white text-tinta-suave'}`}>
                    {elegido ? id : ''}
                  </span>
                );
              }))}
            </div>
          </div>
          <div className="flex flex-col justify-between gap-4">
            <div>
              <p className="m-0 text-[0.8rem] font-semibold text-tinta-suave">Transportes Andes · Premium 2+2 · AND-103</p>
              <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0 text-[0.9rem]">
                <li className="flex items-center justify-between rounded-xl bg-niebla px-3 py-2"><span><b>P1</b> Ana Quispe</span><span className="rounded-md bg-senal px-2 py-0.5 text-[0.78rem] font-bold">7A</span></li>
                <li className="flex items-center justify-between rounded-xl bg-niebla px-3 py-2"><span><b>P2</b> Luis Quispe</span><span className="rounded-md bg-senal px-2 py-0.5 text-[0.78rem] font-bold">7B</span></li>
              </ul>
              <ul className="m-0 mt-4 flex list-none flex-wrap gap-x-4 gap-y-1.5 p-0 text-[0.75rem] text-tinta-suave">
                <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm border border-brand/25 bg-white" /> Libre</li>
                <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-tinta/15" /> Ocupado</li>
                <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-senal" /> Tuyo</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-brand/10 p-3.5">
              <div className="flex items-center justify-between text-[0.85rem]"><span className="text-tinta-suave">2 asientos</span><span className="font-display text-[1.2rem] font-bold">S/ 116.00</span></div>
              <p className="m-0 mt-2 flex items-center gap-1.5 text-[0.78rem] font-semibold text-senal-dark"><Clock3 className="h-3.5 w-3.5" /> Retenidos por 9:42 min</p>
              <span className="mt-3 flex w-full items-center justify-center rounded-xl bg-senal py-2.5 text-[0.85rem] font-bold text-tinta">Continuar</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Diagrama de trasbordo con un pulso que recorre los tramos (bucle de 3.2 s, con pausa)
function DiagramaTrasbordo() {
  const [pausa, setPausa] = useState(false);
  return (
    <div className={`relative rounded-[1.5rem] border border-brand/12 bg-white p-6 sm:p-8 ${pausa ? 'pausa-bucles' : ''}`}>
      <button type="button" onClick={() => setPausa((p) => !p)} aria-label={pausa ? 'Reanudar animación' : 'Pausar animación'}
        className="boton-mov absolute right-3 top-3 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-brand/15 bg-white text-tinta-suave hover:text-brand">
        {pausa ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
      </button>
      <svg viewBox="0 0 520 170" role="img" aria-label="Ejemplo: Transportes Andes de Arequipa a Juliaca y Titicaca Bus de Juliaca a Puno, con trasbordo en Juliaca" className="w-full">
        <line x1="40" y1="75" x2="260" y2="75" stroke="#4f2ff0" strokeWidth="6" strokeLinecap="round" />
        <line x1="260" y1="75" x2="480" y2="75" stroke="#ff5a1f" strokeWidth="6" strokeLinecap="round" />
        <circle r="7" fill="#fff" stroke="#4f2ff0" strokeWidth="3" className="pulso-a" />
        <circle r="7" fill="#fff" stroke="#ff5a1f" strokeWidth="3" className="pulso-b" />
        {[[40, 'Arequipa'], [260, 'Juliaca'], [480, 'Puno']].map(([x, t]) => (
          <g key={t as string}>
            <circle cx={x as number} cy="75" r="13" fill="#fff" stroke="#1b1647" strokeWidth="3" />
            <text x={x as number} y="118" textAnchor="middle" fontSize="15" fontWeight="700" fill="#1b1647">{t}</text>
          </g>
        ))}
        <text x="150" y="50" textAnchor="middle" fontSize="13" fontWeight="700" fill="#4f2ff0">Transportes Andes</text>
        <text x="370" y="50" textAnchor="middle" fontSize="13" fontWeight="700" fill="#c93a07">Titicaca Bus</text>
        <text x="260" y="148" textAnchor="middle" fontSize="12.5" fontWeight="600" fill="#5d5890">Trasbordo: 45 min en Juliaca</text>
      </svg>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-niebla p-4">
          <p className="m-0 text-[0.78rem] font-semibold text-brand">Tramo 1</p>
          <p className="m-0 mt-1 font-semibold">08:00 → 12:15</p>
          <p className="m-0 text-[0.85rem] text-tinta-suave">Asiento 7A</p>
        </div>
        <div className="rounded-2xl bg-senal-soft/60 p-4">
          <p className="m-0 text-[0.78rem] font-semibold text-senal-dark">Tramo 2</p>
          <p className="m-0 mt-1 font-semibold">13:00 → 14:05</p>
          <p className="m-0 text-[0.85rem] text-tinta-suave">Asiento 4C</p>
        </div>
      </div>
    </div>
  );
}

export default Home;
