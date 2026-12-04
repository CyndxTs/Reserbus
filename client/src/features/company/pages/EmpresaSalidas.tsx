import { useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Bus as IconoBus, Clock, Users } from 'lucide-react';
import { Encabezado, Hoja, Pill, Vacio } from '../../../components/panel/ui';
import { BarraTabla, Esqueleto, FiltroOpciones, TablaColeccion } from '../../../components/panel/tablas';
import { pBtnFantasma, pBtnIcono, pBtnSecundario, pCampo } from '../../../components/panel/estilosPanel';
import { useCarga } from '../../../lib/useCarga';
import { useColeccion, useDiferido } from '../../../lib/coleccion';
import { diaLargo, duracion, fechaLocal, horaLocal, hoyLocal, soles, sumarDias } from '../../../lib/fechas';
import { DetalleSalida, EstadoSalida, Salida, listarRutas, listarSalidas, obtenerSalida, registrarTiempo } from '../services/EmpresaService';
import { useTareas } from '../../tareas/TareasContext';

export const ESTADO_SALIDA: Record<EstadoSalida, { texto: string; tono: 'neutro' | 'marca' | 'ok' | 'alerta' }> = {
  PROGRAMADA: { texto: 'Programada', tono: 'neutro' },
  EN_RUTA: { texto: 'En ruta', tono: 'marca' },
  FINALIZADA: { texto: 'Finalizada', tono: 'ok' },
  SIN_REGISTRO: { texto: 'Sin registro', tono: 'alerta' },
};

// Barra de ocupación: muestra asientos vendidos (o retenidos) sobre la capacidad
export const Ocupacion = ({ ocupados, asientos }: { ocupados: number; asientos: number }) => {
  const p = asientos ? ocupados / asientos : 0;
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-brand/10" aria-hidden><span className="block h-full rounded-full bg-brand" style={{ width: `${Math.min(100, p * 100)}%` }} /></span>
      <span className="tabular-nums text-tinta-suave"><b className="font-semibold text-tinta">{ocupados}</b>/{asientos}</span>
    </span>
  );
};

// Código corto de ruta
export const CodigoRuta = ({ codigo }: { codigo?: string }) => codigo
  ? <span className="inline-flex shrink-0 rounded-md bg-brand-soft px-1.5 py-0.5 font-mono text-[0.76rem] font-bold tracking-wide text-brand-dark">{codigo}</span> : null;

const ESTADOS: { valor: EstadoSalida | ''; texto: string }[] = [
  { valor: '', texto: 'Todas' }, { valor: 'PROGRAMADA', texto: 'Programadas' }, { valor: 'EN_RUTA', texto: 'En ruta' },
  { valor: 'FINALIZADA', texto: 'Finalizadas' }, { valor: 'SIN_REGISTRO', texto: 'Sin registro' },
];

// Ruta: /empresa/salidas. Salidas del día, su ocupación y el manifiesto.
export default function EmpresaSalidas() {
  const [fecha, setFecha] = useState(hoyLocal());
  const [idRuta, setIdRuta] = useState<number | ''>('');
  const [estado, setEstado] = useState<EstadoSalida | ''>('');
  const [q, setQ] = useState('');
  const qDif = useDiferido(q.trim());
  const c = useColeccion('empresa-salidas', { fecha, idRuta, estado, q: qDif }, (l) => listarSalidas({ ...l, fecha, id_ruta: idRuta, estado, q: qDif }));
  const { datos: rutas } = useCarga(() => listarRutas({ desde: 0, limite: 100 }), [], 'empresa-rutas-sel');
  const [abierta, setAbierta] = useState<Salida | null>(null);
  const hoy = hoyLocal();

  return (
    <>
      <Encabezado titulo="Salidas" descripcion="Lo que sale cada día, cuántos van a bordo y quién viaja." />
      <BarraTabla titulo="salidas" onActualizar={c.recargar} busqueda={q} onBusqueda={setQ} placeholder="Buscar por código, ruta o placa"
        activos={(estado ? 1 : 0) + (idRuta ? 1 : 0)} onLimpiar={() => { setEstado(''); setIdRuta(''); }}
        filtros={<>
          <FiltroOpciones<EstadoSalida> etiqueta="Estado" valor={estado} onCambio={setEstado} opciones={ESTADOS} />
          <label className="flex flex-col gap-1.5 text-[0.78rem] font-semibold text-tinta-suave">Ruta
            <select className={pCampo} value={idRuta} onChange={(e) => setIdRuta(e.target.value ? Number(e.target.value) : '')}>
              <option value="">Todas las rutas</option>
              {(rutas ?? []).map((r) => <option key={r.id} value={r.id}>{r.codigo} · {r.nombre}</option>)}
            </select>
          </label>
        </>}
        acciones={
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Día anterior" className={pBtnIcono} onClick={() => setFecha(sumarDias(fecha, -1))}><ChevronLeft /></button>
            <input type="date" aria-label="Fecha" className={`${pCampo} !w-auto`} value={fecha} onChange={(e) => e.target.value && setFecha(e.target.value)} />
            <button type="button" aria-label="Día siguiente" className={pBtnIcono} onClick={() => setFecha(sumarDias(fecha, 1))}><ChevronRight /></button>
            {fecha !== hoy && <button type="button" className={pBtnFantasma} onClick={() => setFecha(hoy)}>Hoy</button>}
          </div>
        } />
      <p className="mb-3 text-[0.9rem] font-semibold capitalize text-tinta-suave">{diaLargo(fecha)}</p>

      <TablaColeccion<Salida> c={c} clave={(s) => s.clave} onFila={setAbierta} seleccionada={abierta?.clave}
        vacio={<Vacio icono={<IconoBus />} titulo={q || estado || idRuta ? 'Ninguna salida coincide' : 'No hay salidas este día'} texto={q || estado || idRuta ? 'Cambia la búsqueda o los filtros.' : 'Prueba con otro día.'} />}
        columnas={[
          { id: 'hora', titulo: 'Sale', ancho: 'w-20', celda: (s) => <span className="text-[1.05rem] font-bold tabular-nums">{horaLocal(s.salida)}</span> },
          { id: 'ruta', titulo: 'Ruta', celda: (s) => (
            <span className="block min-w-0">
              <span className="flex min-w-0 items-center gap-2"><CodigoRuta codigo={s.codigo_ruta} /><span className="truncate font-semibold">{s.origen} → {s.destino}</span></span>
              <span className="mt-0.5 block text-[0.82rem] text-tinta-suave">Llega {fechaLocal(s.llegada) !== fechaLocal(s.salida) ? `${fechaLocal(s.llegada)} ` : ''}{horaLocal(s.llegada)}</span>
            </span>
          ) },
          { id: 'bus', titulo: 'Bus', ocultarEnMovil: true, celda: (s) => <span><b className="font-semibold">{s.placa}</b> <span className="text-[0.82rem] text-tinta-suave">{s.tipo_bus}</span></span> },
          { id: 'ocu', titulo: 'Ocupación', celda: (s) => <Ocupacion ocupados={s.ocupados} asientos={s.asientos} /> },
          { id: 'ing', titulo: 'Ingresos', alinear: 'right', ocultarEnMovil: true, celda: (s) => soles(s.ingresos) },
          { id: 'est', titulo: 'Estado', alinear: 'right', celda: (s) => <Pill tono={ESTADO_SALIDA[s.estado].tono} punto>{ESTADO_SALIDA[s.estado].texto}</Pill> },
        ]} />
      <DetalleSalidaHoja salida={abierta} onCerrar={() => setAbierta(null)} onCambio={c.recargar} />
    </>
  );
}

export function DetalleSalidaHoja({ salida, onCerrar, onCambio }: { salida: Salida | null; onCerrar: () => void; onCambio?: () => Promise<unknown> }) {
  const { iniciarTarea, guardar } = useTareas();
  const { datos, cargando, recargarOFallar } = useCarga<DetalleSalida | null>(() => (salida ? obtenerSalida(salida.clave) : Promise.resolve(null)), [salida?.clave]);
  const [ocupado, setOcupado] = useState<number | null>(null);
  const marcar = async (id: number, campo: 'salida_real' | 'llegada_real', valor: string | null) => {
    setOcupado(id);
    const texto = valor ? `Marcar ${campo === 'salida_real' ? 'salida' : 'llegada'}` : 'Deshacer hora';
    await guardar(`${texto} · ${salida?.placa ?? ''}`, () => registrarTiempo(id, campo, valor), async () => { await Promise.all([recargarOFallar(), onCambio?.()]); });
    setOcupado(null);
  };
  const d = datos;
  return (
    <Hoja abierta={!!salida} onCerrar={onCerrar} ancho="max-w-[760px]" titulo={salida ? <span className="flex items-center gap-2"><CodigoRuta codigo={salida.codigo_ruta} />{salida.origen} → {salida.destino}</span> : ''}
      descripcion={salida ? `${diaLargo(fechaLocal(salida.salida).split('/').reverse().join('-'))} · sale ${horaLocal(salida.salida)} · bus ${salida.placa}` : undefined}
      pie={d && <button type="button" className={pBtnSecundario} onClick={() => iniciarTarea('PDF_MANIFIESTO', { clave: d.clave, etiqueta: `${d.placa} · ${fechaLocal(d.tramos[0].salida_estimada)} ${horaLocal(d.tramos[0].salida_estimada)}` })}><Download /> Descargar manifiesto PDF</button>}>
      {cargando && !d && <Esqueleto className="h-40" />}
      {d && (
        <div className="flex flex-col gap-6">
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[['Bus', `${d.placa}`], ['Tipo', d.tipo_bus], ['Pasajeros', `${d.manifiesto.length}`], ['Asientos', `${d.total_asientos}`]].map(([k, v]) => (
              <div key={k}><dt className="text-[0.78rem] font-semibold text-tinta-suave">{k}</dt><dd className="m-0 font-semibold tabular-nums">{v}</dd></div>
            ))}
          </dl>
          <section>
            <h3 className="mb-1 text-[0.95rem] font-bold">Ruta completa</h3>
            <p className="text-[0.9rem] text-tinta-suave">{d.ruta}</p>
          </section>
          <section>
            <h3 className="mb-1 text-[0.95rem] font-bold">Choferes</h3>
            <p className="text-[0.9rem] text-tinta-suave">{(d.choferes ?? []).map((c) => `${c.nombre}${c.telefono ? ` (${c.telefono})` : ''}`).join(' · ') || 'Sin choferes asignados.'}</p>
          </section>
          <section>
            <h3 className="mb-3 flex items-center gap-2 text-[0.95rem] font-bold"><Clock className="h-4 w-4 text-brand" /> Recorrido y horas reales</h3>
            <ol className="m-0 list-none p-0">
              {d.tramos.map((t, i) => (
                <li key={t.id} className="relative pb-4 pl-7 last:pb-0">
                  <span className={`absolute left-0 top-1.5 h-3 w-3 rounded-full border-2 ${t.llegada_real ? 'border-brand bg-brand' : t.salida_real ? 'border-brand bg-white' : 'border-brand/30 bg-white'}`} />
                  {i < d.tramos.length - 1 && <span className="absolute left-[5px] top-5 h-[calc(100%-0.75rem)] w-0.5 bg-brand/15" />}
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <p className="font-semibold">{t.origen} → {t.destino}</p>
                    <p className="text-[0.85rem] tabular-nums text-tinta-suave">{horaLocal(t.salida_estimada)}–{horaLocal(t.llegada_estimada)} · {t.ocupados}/{d.total_asientos} ocupados</p>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2 text-[0.85rem]">
                    {(['salida_real', 'llegada_real'] as const).map((campo) => (
                      t[campo] ? (
                        <span key={campo} className="inline-flex items-center gap-1.5 rounded-lg bg-niebla px-2.5 py-1.5">
                          {campo === 'salida_real' ? 'Salió' : 'Llegó'} {horaLocal(t[campo])}
                          <button type="button" className="cursor-pointer border-0 bg-transparent p-0 text-[0.8rem] font-semibold text-brand hover:underline" disabled={ocupado === t.id} onClick={() => marcar(t.id, campo, null)}>Deshacer</button>
                        </span>
                      ) : (
                        <button key={campo} type="button" className={`${pBtnSecundario} !px-3 !py-1.5 !text-[0.85rem]`} disabled={ocupado === t.id || (campo === 'llegada_real' && !t.salida_real)}
                          onClick={() => marcar(t.id, campo, 'now')}>Marcar {campo === 'salida_real' ? 'salida' : 'llegada'} ahora</button>
                      )
                    ))}
                  </div>
                </li>
              ))}
            </ol>
          </section>
          <section>
            <h3 className="mb-3 flex items-center gap-2 text-[0.95rem] font-bold"><Users className="h-4 w-4 text-brand" /> Manifiesto de pasajeros</h3>
            {d.manifiesto.length === 0 ? <p className="rounded-xl bg-niebla px-4 py-5 text-center text-[0.9rem] text-tinta-suave">Todavía no hay pasajeros en esta salida.</p> : (
              <div className="overflow-x-auto rounded-xl border border-brand/10">
                <table className="w-full border-collapse text-[0.88rem] tabular-nums">
                  <thead><tr className="bg-niebla text-left text-[0.74rem] uppercase tracking-[0.04em] text-tinta-suave">
                    {['Asiento', 'Pasajero', 'Documento', 'Tramo', 'Estado'].map((h) => <th key={h} className="px-3 py-2 font-bold">{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {d.manifiesto.map((p) => (
                      <tr key={p.id_pasajero} className="border-t border-brand/5">
                        <td className="px-3 py-2.5 font-bold">{[...new Set(p.asientos.map((a) => a.codigo))].join(', ')}</td>
                        <td className="px-3 py-2.5">{p.apellidos}, {p.nombres}</td>
                        <td className="px-3 py-2.5 text-tinta-suave">{p.tipo_documento} {p.numero_documento}</td>
                        <td className="px-3 py-2.5 text-tinta-suave">{p.sube} → {p.baja}</td>
                        <td className="px-3 py-2.5">{p.estado === 'CONFIRMADO' ? <Pill tono="ok">Confirmado</Pill> : <Pill tono="alerta">Pendiente</Pill>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {d.manifiesto.some((p) => p.estado !== 'CONFIRMADO') && <p className="mt-2 text-[0.82rem] text-tinta-suave">Los pendientes tienen el asiento retenido {duracion(10)}: si no confirman, se libera.</p>}
          </section>
        </div>
      )}
    </Hoja>
  );
}
