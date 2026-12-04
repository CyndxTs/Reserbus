import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bus as IconoBus, Download, RotateCw } from 'lucide-react';
import { Cifra, Encabezado, Pill, Tabla, Vacio } from '../../../components/panel/ui';
import { Esqueleto } from '../../../components/panel/tablas';
import { pBtnSecundario, pCampo, pSuperficie } from '../../../components/panel/estilosPanel';
import { useCarga } from '../../../lib/useCarga';
import { diaLargo, horaLocal, hoyLocal, soles, sumarDias } from '../../../lib/fechas';
import { useClient, Empresa } from '../../auth/ClientContext';
import { useTareas } from '../../tareas/TareasContext';
import { Salida, Ventas, listarSalidas, obtenerVentas } from '../services/EmpresaService';
import { CodigoRuta, DetalleSalidaHoja, ESTADO_SALIDA, Ocupacion } from './EmpresaSalidas';

const CADA_MS = 90_000;   // el resumen se refresca solo cada 90 s, sin esqueleto

const pct = (n: number) => `${(n * 100).toFixed(n < 0.1 ? 1 : 0)}%`;
const corta = (f: string) => { const [, m, d] = f.split('-'); return `${d}/${m}`; };

// Barras de ingresos por día de salida (una serie, un color). Los días sin ventas cuentan como 0.
export function GraficoDias({ v }: { v: Ventas }) {
  const dias = useMemo(() => {
    const m = new Map(v.por_dia.map((d) => [d.fecha, d]));
    const out: { fecha: string; ingresos: number; boletos: number }[] = [];
    for (let f = v.desde; f <= v.hasta; f = sumarDias(f, 1)) out.push(m.get(f) ?? { fecha: f, ingresos: 0, boletos: 0 });
    return out;
  }, [v]);
  const max = Math.max(...dias.map((d) => d.ingresos), 1);
  const techo = Math.ceil(max / 10 ** Math.floor(Math.log10(max))) * 10 ** Math.floor(Math.log10(max));
  const W = 720, H = 200, izq = 56, abajo = 24, arriba = 8;
  const ancho = (W - izq) / dias.length;
  const marcas = [0, 0.5, 1].map((k) => techo * k);
  const cadaN = Math.ceil(dias.length / 8);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Ingresos por día del ${corta(v.desde)} al ${corta(v.hasta)}`}>
      {marcas.map((t) => {
        const y = arriba + (H - abajo - arriba) * (1 - t / techo);
        return (
          <g key={t}>
            <line x1={izq} x2={W} y1={y} y2={y} stroke="currentColor" className="text-brand/10" />
            <text x={izq - 8} y={y + 4} textAnchor="end" className="fill-tinta-suave text-[11px] tabular-nums">{t >= 1000 ? `${(t / 1000).toFixed(t % 1000 ? 1 : 0)}k` : t}</text>
          </g>
        );
      })}
      {dias.map((d, i) => {
        const h = ((H - abajo - arriba) * d.ingresos) / techo;
        const x = izq + i * ancho + ancho * 0.18;
        return (
          <g key={d.fecha}>
            <rect x={x} y={H - abajo - h} width={Math.max(ancho * 0.64, 1)} height={Math.max(h, d.ingresos ? 2 : 0)} rx={Math.min(3, ancho * 0.2)} className="fill-brand">
              <title>{`${corta(d.fecha)}: ${soles(d.ingresos)} · ${d.boletos} boletos`}</title>
            </rect>
            {i % cadaN === 0 && <text x={izq + i * ancho + ancho / 2} y={H - 6} textAnchor="middle" className="fill-tinta-suave text-[11px] tabular-nums">{corta(d.fecha)}</text>}
          </g>
        );
      })}
    </svg>
  );
}

const RANGOS = [
  { id: '7', texto: 'Últimos 7 días', dias: 7 }, { id: '30', texto: 'Últimos 30 días', dias: 30 },
  { id: '90', texto: 'Últimos 90 días', dias: 90 }, { id: 'prox30', texto: 'Próximos 30 días', dias: -30 },
];

// Ruta: /empresa. Lo que pasa hoy y cómo van las ventas.
export default function EmpresaResumen() {
  const { client } = useClient();
  const { iniciarTarea, actualizar } = useTareas();
  const t = client as Empresa;
  const hoy = hoyLocal();
  const [rango, setRango] = useState({ desde: sumarDias(hoy, -29), hasta: hoy });
  const salidas = useCarga(() => listarSalidas({ fecha: hoy, desde: 0, limite: 30 }), [hoy], 'empresa-resumen-salidas');
  const ventas = useCarga(() => obtenerVentas(rango.desde, rango.hasta), [rango.desde, rango.hasta], 'empresa-resumen-ventas');
  const [abierta, setAbierta] = useState<Salida | null>(null);
  const preset = (dias: number) => setRango(dias > 0 ? { desde: sumarDias(hoy, -(dias - 1)), hasta: hoy } : { desde: hoy, hasta: sumarDias(hoy, -dias - 1) });
  const recargarTodo = async () => { await Promise.all([salidas.recargarOFallar(), ventas.recargarOFallar()]); };

  // Refresco periódico silencioso (solo con la pestaña visible)
  useEffect(() => {
    const a = salidas.recargarOFallar, b = ventas.recargarOFallar;
    const id = setInterval(() => { if (document.visibilityState === 'visible') { a().catch(() => undefined); b().catch(() => undefined); } }, CADA_MS);
    return () => clearInterval(id);
  }, [salidas.recargarOFallar, ventas.recargarOFallar]);

  const proximas = (salidas.datos ?? []).filter((s) => s.estado !== 'FINALIZADA');
  const v = ventas.datos;

  return (
    <>
      <Encabezado titulo={t?.Empresa?.nombre ?? 'Mi empresa'} descripcion={<span className="capitalize">{diaLargo(hoy)}</span>}
        acciones={<button type="button" className={pBtnSecundario} onClick={() => iniciarTarea('PDF_VENTAS', rango)}><Download /> Exportar PDF</button>} />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => actualizar('Actualizar resumen', recargarTodo)} aria-label="Actualizar resumen" title="Actualizar"
          className="boton-mov flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-brand/15 bg-white text-brand hover:border-brand/40 hover:bg-brand-soft/50"><RotateCw className="h-4 w-4" /></button>
        <select aria-label="Periodo" className={`${pCampo} !w-auto`} defaultValue="30" onChange={(e) => preset(RANGOS.find((r) => r.id === e.target.value)?.dias ?? 30)}>
          {RANGOS.map((r) => <option key={r.id} value={r.id}>{r.texto}</option>)}
        </select>
        <span className="text-tinta-suave">del</span>
        <input type="date" aria-label="Desde" className={`${pCampo} !w-auto`} value={rango.desde} max={rango.hasta} onChange={(e) => e.target.value && setRango({ ...rango, desde: e.target.value })} />
        <span className="text-tinta-suave">al</span>
        <input type="date" aria-label="Hasta" className={`${pCampo} !w-auto`} value={rango.hasta} min={rango.desde} onChange={(e) => e.target.value && setRango({ ...rango, hasta: e.target.value })} />
      </div>

      {ventas.error && !v && <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-3 py-2.5 text-[0.88rem] font-semibold text-rose-700">{ventas.error}</p>}
      <section className={`${pSuperficie} mb-5 grid grid-cols-2 gap-6 p-5 md:grid-cols-5`}>
        {!v ? Array.from({ length: 5 }, (_, i) => <Esqueleto key={i} className="h-14" />) : <>
          <Cifra tono="brand" etiqueta="Ingresos" valor={soles(v.ingresos)} />
          <Cifra tono="senal" etiqueta="Boletos" valor={v.boletos} nota={`${v.pasajeros} pasajeros`} />
          <Cifra tono="violeta" etiqueta="Reservas" valor={v.reservas} nota={`${v.cancelaciones} canceladas`} />
          <Cifra tono="tinta" etiqueta="Ocupación" valor={v.tramos_operados ? pct(v.ocupacion) : '—'} />
          <Cifra tono="brand" etiqueta="Ticket promedio" valor={v.reservas ? soles(v.ingresos / v.reservas) : '—'} />
        </>}
      </section>

      <div className="mb-5 grid items-start gap-5 xl:grid-cols-[1fr_1.15fr] [&>*]:min-w-0">
        <section className={`${pSuperficie} overflow-hidden`}>
          <div className="flex items-center justify-between border-b border-brand/10 px-5 py-4">
            <h2 className="m-0 text-[1rem] font-bold">Próximas salidas de hoy</h2>
            <Link to="/empresa/salidas" className="inline-flex items-center gap-1 text-[0.88rem] font-semibold text-brand no-underline hover:underline">Ver todas <ArrowRight className="h-4 w-4" /></Link>
          </div>
          {!salidas.datos && <div className="flex flex-col gap-2 p-5">{Array.from({ length: 4 }, (_, i) => <Esqueleto key={i} className="h-12" />)}</div>}
          {salidas.datos && proximas.length === 0 && <Vacio icono={<IconoBus />} titulo="No quedan salidas hoy" texto="Mañana arranca de nuevo." />}
          <ul className="m-0 list-none p-0">
            {proximas.slice(0, 6).map((s) => (
              <li key={s.clave}>
                <button type="button" onClick={() => setAbierta(s)} className="grid w-full cursor-pointer grid-cols-[56px_1fr_auto] items-center gap-4 border-0 border-b border-brand/5 bg-transparent px-5 py-3 text-left transition-colors duration-100 hover:bg-niebla">
                  <span className="text-[1.05rem] font-bold tabular-nums">{horaLocal(s.salida)}</span>
                  <span className="min-w-0">
                    <span className="flex min-w-0 items-center gap-2"><CodigoRuta codigo={s.codigo_ruta} /><span className="truncate font-semibold">{s.origen} → {s.destino}</span></span>
                    <span className="mt-1 flex flex-wrap items-center gap-3 text-[0.82rem] text-tinta-suave">{s.placa} <Ocupacion ocupados={s.ocupados} asientos={s.asientos} /></span>
                  </span>
                  <Pill tono={ESTADO_SALIDA[s.estado].tono} punto>{ESTADO_SALIDA[s.estado].texto}</Pill>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className={`${pSuperficie} p-5`}>
          <h2 className="mb-3 mt-0 text-[1rem] font-bold">Ingresos por día</h2>
          {!v && <Esqueleto className="h-[200px]" />}
          {v && (v.ingresos > 0 ? <GraficoDias v={v} /> : <Vacio titulo="Sin ventas en este periodo" texto="Prueba con otro rango de fechas." />)}
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 text-[1rem] font-bold">Por ruta</h2>
          <Tabla filas={v?.por_ruta ?? null} cargando={!v} clave={(r) => r.id} vacio={<Vacio titulo="Sin ventas por ruta" />}
            columnas={[
              { id: 'r', titulo: 'Ruta', celda: (r) => <span className="font-semibold">{r.ruta}</span> },
              { id: 'b', titulo: 'Boletos', alinear: 'right', celda: (r) => r.boletos },
              { id: 'i', titulo: 'Ingresos', alinear: 'right', celda: (r) => soles(r.ingresos) },
            ]} />
        </section>
        <section>
          <h2 className="mb-3 text-[1rem] font-bold">Por bus</h2>
          <Tabla filas={v?.por_bus ?? null} cargando={!v} clave={(b) => b.id} vacio={<Vacio titulo="Sin ventas por bus" />}
            columnas={[
              { id: 'p', titulo: 'Bus', celda: (b) => <span><b className="font-semibold">{b.placa}</b> <span className="text-[0.82rem] text-tinta-suave">{b.tipo_bus}</span></span> },
              { id: 'b', titulo: 'Boletos', alinear: 'right', celda: (b) => b.boletos },
              { id: 'i', titulo: 'Ingresos', alinear: 'right', celda: (b) => soles(b.ingresos) },
            ]} />
        </section>
      </div>
      <DetalleSalidaHoja salida={abierta} onCerrar={() => setAbierta(null)} onCambio={salidas.recargarOFallar} />
    </>
  );
}
