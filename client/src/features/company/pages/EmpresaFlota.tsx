import { useTareas } from '../../tareas/TareasContext';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Armchair, Bus as IconoBus, Pencil, Plus, Trash2, Wrench } from 'lucide-react';
import { Campo, Encabezado, Hoja, Interruptor, Pestanas, Pill, Vacio } from '../../../components/panel/ui';
import { BarraTabla, Esqueleto, FiltroOpciones, TablaColeccion } from '../../../components/panel/tablas';
import { pBtnIcono, pBtnPrimario, pBtnSecundario, pCampo, pSuperficie } from '../../../components/panel/estilosPanel';
import ConfirmModal from '../../../components/ui/ConfirmModal/ConfirmModal';
import { useCarga } from '../../../lib/useCarga';
import { invalidar, useColeccion, useDiferido } from '../../../lib/coleccion';
import { soles } from '../../../lib/fechas';
import { useAsientosSel, useServiciosSel, useTiposSel } from '../selectores';
import {
  Bus, Servicio, TipoAsiento, TipoBus, borrarServicioPropio, crearBus, crearServicioPropio, crearTipoAsiento, crearTipoBus,
  editarBus, editarRangos, editarServicioPropio, editarTipoAsiento, listarBuses, listarServiciosEmpresa, listarTiposAsiento, listarTiposBus,
} from '../services/EmpresaService';

type Seccion = 'buses' | 'tipos' | 'asientos' | 'servicios';

// Ruta: /empresa/flota
export default function EmpresaFlota() {
  const [s, setS] = useState<Seccion>('buses');
  return (
    <>
      <Encabezado titulo="Flota" descripcion="Tus buses, cómo son por dentro y lo que ofreces a bordo." />
      <Pestanas<Seccion> valor={s} onCambio={setS} opciones={[
        { id: 'buses', texto: 'Buses' }, { id: 'tipos', texto: 'Tipos de bus' }, { id: 'asientos', texto: 'Tipos de asiento' }, { id: 'servicios', texto: 'Servicios' },
      ]} />
      {s === 'buses' && <Buses />}
      {s === 'tipos' && <TiposBus />}
      {s === 'asientos' && <TiposAsiento />}
      {s === 'servicios' && <Servicios />}
    </>
  );
}

function Buses() {
  const { guardar } = useTareas();
  const [q, setQ] = useState('');
  const [estado, setEstado] = useState<'' | 'ACTIVO' | 'INACTIVO'>('');
  const [idTipo, setIdTipo] = useState<number | ''>('');
  const qDif = useDiferido(q.trim());
  const c = useColeccion('empresa-buses', { q: qDif, estado, idTipo }, (l) => listarBuses({ ...l, q: qDif, estado, id_tipo_bus: idTipo }));
  const recargar = async () => { invalidar('empresa-buses-sel'); await c.recargar(); };
  const tipos = useTiposSel();
  const servicios = useServiciosSel();
  const [editar, setEditar] = useState<Bus | 'nuevo' | null>(null);
  const cambiarActivo = (b: Bus, activo: boolean) => {
    c.mutar((l) => l.map((x) => (x.id === b.id ? { ...x, activo } : x)));
    guardar(`${activo ? 'Poner en servicio' : 'Sacar de servicio'} ${b.placa}`, () => editarBus(b.id, { activo }), recargar);
  };
  return (
    <>
      <BarraTabla titulo="buses" onActualizar={recargar} busqueda={q} onBusqueda={setQ} placeholder="Buscar placa"
        activos={(estado ? 1 : 0) + (idTipo ? 1 : 0)} onLimpiar={() => { setEstado(''); setIdTipo(''); }}
        filtros={<>
          <FiltroOpciones<'ACTIVO' | 'INACTIVO'> etiqueta="Estado" valor={estado} onCambio={setEstado}
            opciones={[{ valor: '', texto: 'Todos' }, { valor: 'ACTIVO', texto: 'En servicio' }, { valor: 'INACTIVO', texto: 'Fuera de servicio' }]} />
          <label className="flex flex-col gap-1.5 text-[0.78rem] font-semibold text-tinta-suave">Tipo de bus
            <select className={pCampo} value={idTipo} onChange={(e) => setIdTipo(e.target.value ? Number(e.target.value) : '')}>
              <option value="">Todos</option>
              {(tipos.datos ?? []).map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
            </select>
          </label>
        </>}
        acciones={<button type="button" className={pBtnPrimario} disabled={!tipos.datos?.length} onClick={() => setEditar('nuevo')}><Plus /> Registrar bus</button>} />
      <TablaColeccion<Bus> c={c} clave={(b) => b.id} onFila={setEditar}
        vacio={<Vacio icono={<IconoBus />} titulo={q || estado || idTipo ? 'Ningún bus coincide' : 'Aún no tienes buses'} texto={q || estado || idTipo ? 'Cambia la búsqueda o los filtros.' : tipos.datos?.length ? 'Registra el primero.' : 'Primero crea un tipo de bus.'} />}
        columnas={[
          { id: 'placa', titulo: 'Placa', celda: (b) => <span className="font-bold tracking-wide">{b.placa}</span> },
          { id: 'tipo', titulo: 'Tipo', celda: (b) => <span>{b.TipoBus?.nombre} <span className="text-[0.82rem] text-tinta-suave">· {b.TipoBus?.total_asientos} asientos</span></span> },
          { id: 'serv', titulo: 'Servicios', ocultarEnMovil: true, celda: (b) => <span className="text-[0.85rem] text-tinta-suave">{b.servicios.map((x) => x.nombre).sort((x, y) => x.localeCompare(y)).join(', ') || '—'}</span> },
          { id: 'act', titulo: 'En servicio', alinear: 'right', celda: (b) => <Interruptor activo={b.activo} etiqueta={`${b.activo ? 'Sacar de servicio' : 'Poner en servicio'} ${b.placa}`} onCambio={(v) => cambiarActivo(b, v)} /> },
        ]} />
      <EditarBus valor={editar} tipos={tipos.datos ?? []} servicios={servicios.datos ?? []} onCerrar={() => setEditar(null)} recargar={recargar} />
    </>
  );
}

function EditarBus({ valor, tipos, servicios, onCerrar, recargar }: { valor: Bus | 'nuevo' | null; tipos: TipoBus[]; servicios: Servicio[]; onCerrar: () => void; recargar: () => Promise<unknown> }) {
  const { guardar: guardarTarea } = useTareas();
  const bus = valor && valor !== 'nuevo' ? valor : null;
  const [f, setF] = useState({ placa: '', id_tipo_bus: 0, servicios: [] as number[] });
  useEffect(() => { if (valor) setF({ placa: bus?.placa ?? '', id_tipo_bus: bus?.id_tipo_bus ?? tipos[0]?.id ?? 0, servicios: bus?.servicios.map((s) => s.id) ?? [] }); }, [valor]);   // eslint-disable-line react-hooks/exhaustive-deps
  const alternar = (id: number) => setF((x) => ({ ...x, servicios: x.servicios.includes(id) ? x.servicios.filter((s) => s !== id) : [...x.servicios, id] }));
  const guardar = (e: FormEvent) => {
    e.preventDefault();
    const d = { ...f };
    guardarTarea(bus ? `Editar bus ${bus.placa}` : `Registrar bus ${d.placa}`, () => (bus ? editarBus(bus.id, d) : crearBus(d)), recargar);
    onCerrar();
  };
  const grupo = (titulo: string, lista: Servicio[]) => lista.length > 0 && (
    <fieldset className="m-0 border-0 p-0">
      <legend className="mb-2 text-[0.8rem] font-semibold text-tinta-suave">{titulo}</legend>
      <div className="flex flex-wrap gap-2">
        {lista.map((s) => (
          <label key={s.id} className={`cursor-pointer rounded-full border px-3 py-1.5 text-[0.85rem] font-semibold transition-colors duration-150 ${f.servicios.includes(s.id) ? 'border-brand bg-brand text-white' : 'border-brand/20 text-tinta-suave hover:border-brand/45'}`}>
            <input type="checkbox" className="sr-only" checked={f.servicios.includes(s.id)} onChange={() => alternar(s.id)} />{s.nombre}
          </label>
        ))}
      </div>
    </fieldset>
  );
  return (
    <Hoja abierta={!!valor} onCerrar={onCerrar} titulo={bus ? `Bus ${bus.placa}` : 'Registrar bus'}
      pie={<><button type="button" className={pBtnSecundario} onClick={onCerrar}>Cancelar</button><button type="submit" form="form-bus" className={pBtnPrimario} disabled={f.placa.trim().length < 5 || !f.id_tipo_bus}>Guardar bus</button></>}>
      <form id="form-bus" onSubmit={guardar} className="flex flex-col gap-5">
        <Campo etiqueta="Placa" htmlFor="b-placa" ayuda="Única en todo Reserbus, por ejemplo ABC-123.">
          <input id="b-placa" className={`${pCampo} uppercase tracking-wide`} maxLength={10} value={f.placa} onChange={(e) => setF({ ...f, placa: e.target.value.toUpperCase() })} />
        </Campo>
        <Campo etiqueta="Tipo de bus" htmlFor="b-tipo" ayuda={bus ? 'Aplica a las salidas futuras.' : undefined}>
          <select id="b-tipo" className={pCampo} value={f.id_tipo_bus} onChange={(e) => setF({ ...f, id_tipo_bus: Number(e.target.value) })}>
            {tipos.map((t) => <option key={t.id} value={t.id}>{t.nombre} · {t.total_asientos} asientos</option>)}
          </select>
        </Campo>
        {grupo('Servicios genéricos', servicios.filter((s) => s.id_empresa === null))}
        {grupo('Servicios propios', servicios.filter((s) => s.id_empresa !== null))}
      </form>
    </Hoja>
  );
}

// Mini plano del bus: filas con el color de su tipo de asiento
const COLORES = ['bg-brand', 'bg-senal', 'bg-emerald-500', 'bg-sky-500', 'bg-amber-500'];
function Plano({ filas, porFila, rangos, tipos }: { filas: number; porFila: number; rangos: { fila_desde: number; fila_hasta: number; id_tipo_asiento: number }[]; tipos: TipoAsiento[] }) {
  const color = (fila: number) => {
    const r = rangos.find((x) => fila >= x.fila_desde && fila <= x.fila_hasta);
    const i = r ? tipos.findIndex((t) => t.id === r.id_tipo_asiento) : -1;
    return i >= 0 ? COLORES[i % COLORES.length] : 'bg-brand/15';
  };
  return (
    <div className="inline-flex flex-col gap-1 rounded-2xl border border-brand/15 bg-niebla p-3" aria-hidden>
      {Array.from({ length: Math.min(filas, 20) }, (_, f) => (
        <div key={f} className="flex gap-1">
          {Array.from({ length: porFila }, (_, c) => (
            <span key={c} className={`h-3 w-3 rounded-[3px] ${color(f + 1)} ${c === porFila / 2 - 1 ? 'mr-2.5' : ''}`} />
          ))}
        </div>
      ))}
      {filas > 20 && <span className="text-center text-[0.7rem] text-tinta-suave">+{filas - 20} filas</span>}
    </div>
  );
}

function TiposBus() {
  const c = useColeccion('empresa-tipos', {}, (l) => listarTiposBus(l));
  const asientos = useAsientosSel();
  const recargar = async () => { invalidar('empresa-tipos-sel'); await c.recargar(); };
  const [editar, setEditar] = useState<TipoBus | 'nuevo' | null>(null);
  return (
    <>
      <BarraTabla titulo="tipos de bus" onActualizar={recargar}
        acciones={<button type="button" className={pBtnPrimario} disabled={!asientos.datos?.length} onClick={() => setEditar('nuevo')}><Plus /> Crear tipo de bus</button>} />
      <TablaColeccion<TipoBus> c={c} clave={(t) => t.id} onFila={setEditar}
        vacio={<Vacio icono={<IconoBus />} titulo="Aún no tienes tipos de bus" texto={asientos.datos?.length ? 'Crea el primero.' : 'Primero crea un tipo de asiento.'} />}
        columnas={[
          { id: 'n', titulo: 'Tipo', celda: (t) => <span className="font-semibold">{t.nombre}</span> },
          { id: 'd', titulo: 'Distribución', celda: (t) => <span className="tabular-nums">{t.filas} filas · {t.asientos_por_fila / 2}+{t.asientos_por_fila / 2}</span> },
          { id: 'a', titulo: 'Asientos', alinear: 'right', celda: (t) => t.total_asientos },
          { id: 'r', titulo: 'Filas por tipo de asiento', ocultarEnMovil: true, celda: (t) => <span className="text-[0.85rem] text-tinta-suave">{t.rangos.map((r) => `${r.TipoAsiento?.nombre} ${r.fila_desde}–${r.fila_hasta}`).join(' · ')}</span> },
        ]} />
      <EditarTipoBus valor={editar} tiposAsiento={asientos.datos ?? []} onCerrar={() => setEditar(null)} recargar={recargar} />
    </>
  );
}

function EditarTipoBus({ valor, tiposAsiento, onCerrar, recargar }: { valor: TipoBus | 'nuevo' | null; tiposAsiento: TipoAsiento[]; onCerrar: () => void; recargar: () => Promise<unknown> }) {
  const { guardar: guardarTarea } = useTareas();
  const tb = valor && valor !== 'nuevo' ? valor : null;
  const [f, setF] = useState({ nombre: '', filas: 12, porFila: 4 });
  const [cortes, setCortes] = useState<{ hasta: number; id_tipo_asiento: number }[]>([]);
  useEffect(() => {
    if (!valor) return;
    setF({ nombre: tb?.nombre ?? '', filas: tb?.filas ?? 12, porFila: tb?.asientos_por_fila ?? 4 });
    setCortes(tb ? tb.rangos.map((r) => ({ hasta: r.fila_hasta, id_tipo_asiento: r.id_tipo_asiento })) : [{ hasta: 12, id_tipo_asiento: tiposAsiento[0]?.id ?? 0 }]);
  }, [valor]);   // eslint-disable-line react-hooks/exhaustive-deps
  // Rangos contiguos: cada uno empieza donde terminó el anterior; el último siempre llega a la última fila
  const rangos = useMemo(() => cortes.map((c, i) => ({ fila_desde: i ? cortes[i - 1].hasta + 1 : 1, fila_hasta: i === cortes.length - 1 ? f.filas : c.hasta, id_tipo_asiento: c.id_tipo_asiento })), [cortes, f.filas]);
  const validos = rangos.every((r) => r.fila_hasta >= r.fila_desde && r.id_tipo_asiento);
  const guardar = (e: FormEvent) => {
    e.preventDefault();
    const r = rangos.map((x) => ({ ...x })); const d = { nombre: f.nombre.trim(), filas: f.filas, asientos_por_fila: f.porFila, rangos: r };
    guardarTarea(tb ? `Editar ${tb.nombre}` : `Crear tipo ${d.nombre}`, () => (tb ? editarRangos(tb.id, r) : crearTipoBus(d)), recargar);
    onCerrar();
  };
  return (
    <Hoja abierta={!!valor} onCerrar={onCerrar} ancho="max-w-[620px]" titulo={tb ? tb.nombre : 'Crear tipo de bus'}
      descripcion={tb ? 'Elige qué tipo de asiento va en cada fila.' : 'Un piso, pasillo al medio.'}
      pie={<><button type="button" className={pBtnSecundario} onClick={onCerrar}>Cancelar</button><button type="submit" form="form-tb" className={pBtnPrimario} disabled={!validos || (!tb && f.nombre.trim().length < 2)}>Guardar</button></>}>
      <form id="form-tb" onSubmit={guardar} className="grid gap-6 sm:grid-cols-[1fr_auto]">
        <div className="flex flex-col gap-4">
          {!tb && (
            <>
              <Campo etiqueta="Nombre" htmlFor="tb-n"><input id="tb-n" className={pCampo} placeholder="Ej. Premium 2+2" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></Campo>
              <div className="grid grid-cols-2 gap-3">
                <Campo etiqueta="Filas" htmlFor="tb-f"><input id="tb-f" type="number" min={1} max={30} className={pCampo} value={f.filas} onChange={(e) => setF({ ...f, filas: Math.max(1, Math.min(30, Number(e.target.value) || 1)) })} /></Campo>
                <Campo etiqueta="Asientos por fila" htmlFor="tb-p">
                  <select id="tb-p" className={pCampo} value={f.porFila} onChange={(e) => setF({ ...f, porFila: Number(e.target.value) })}>
                    <option value={2}>2 (1 + 1)</option><option value={4}>4 (2 + 2)</option><option value={6}>6 (3 + 3)</option>
                  </select>
                </Campo>
              </div>
            </>
          )}
          <div>
            <p className="mb-2 text-[0.8rem] font-semibold text-tinta-suave">Tipo de asiento por filas</p>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {rangos.map((r, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className={`h-3 w-3 shrink-0 rounded-[3px] ${COLORES[Math.max(0, tiposAsiento.findIndex((t) => t.id === r.id_tipo_asiento)) % COLORES.length]}`} />
                  <span className="w-[72px] text-[0.88rem] tabular-nums text-tinta-suave">Filas {r.fila_desde}–</span>
                  <input aria-label={`Hasta la fila (rango ${i + 1})`} type="number" className={`${pCampo} !w-[72px]`} min={r.fila_desde} max={f.filas} value={r.fila_hasta} disabled={i === rangos.length - 1}
                    onChange={(e) => setCortes(cortes.map((c, j) => (j === i ? { ...c, hasta: Math.max(r.fila_desde, Math.min(f.filas - 1, Number(e.target.value) || r.fila_desde)) } : c)))} />
                  <select aria-label={`Tipo de asiento (rango ${i + 1})`} className={pCampo} value={r.id_tipo_asiento} onChange={(e) => setCortes(cortes.map((c, j) => (j === i ? { ...c, id_tipo_asiento: Number(e.target.value) } : c)))}>
                    {tiposAsiento.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                  </select>
                  {rangos.length > 1 && <button type="button" aria-label="Quitar rango" className={pBtnIcono} onClick={() => setCortes(cortes.filter((_, j) => j !== i))}><Trash2 /></button>}
                </li>
              ))}
            </ul>
            {rangos[rangos.length - 1] && rangos[rangos.length - 1].fila_hasta - rangos[rangos.length - 1].fila_desde >= 1 && (
              <button type="button" className={`${pBtnSecundario} mt-3`} onClick={() => {
                const ult = rangos[rangos.length - 1];
                const mitad = Math.floor((ult.fila_desde + ult.fila_hasta) / 2);
                setCortes([...cortes.slice(0, -1), { hasta: mitad, id_tipo_asiento: ult.id_tipo_asiento }, { hasta: f.filas, id_tipo_asiento: tiposAsiento.find((t) => t.id !== ult.id_tipo_asiento)?.id ?? ult.id_tipo_asiento }]);
              }}><Plus /> Dividir las últimas filas</button>
            )}
          </div>
        </div>
        <div className="flex flex-col items-center gap-2">
          <p className="text-[0.78rem] font-semibold text-tinta-suave">Frente</p>
          <Plano filas={f.filas} porFila={f.porFila} rangos={rangos} tipos={tiposAsiento} />
          <p className="text-[0.8rem] tabular-nums text-tinta-suave">{f.filas * f.porFila} asientos</p>
        </div>
      </form>
    </Hoja>
  );
}

function TiposAsiento() {
  const { guardar } = useTareas();
  const c = useColeccion('empresa-asientos', {}, (l) => listarTiposAsiento(l));
  const recargar = async () => { invalidar('empresa-asientos-sel'); invalidar('empresa-tipos'); await c.recargar(); };
  const [nuevo, setNuevo] = useState({ nombre: '', extra: '0' });
  const [editando, setEditando] = useState<{ id: number; nombre: string; extra: string } | null>(null);
  const guardarNuevo = (e: FormEvent) => {
    e.preventDefault();
    const d = { nombre: nuevo.nombre.trim(), tarifa_extra: Number(nuevo.extra) || 0 };
    setNuevo({ nombre: '', extra: '0' });
    guardar(`Crear asiento ${d.nombre}`, () => crearTipoAsiento(d), recargar);
  };
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_320px] [&>*]:min-w-0">
      <div>
      <BarraTabla titulo="tipos de asiento" onActualizar={recargar} />
      <TablaColeccion<TipoAsiento> c={c} clave={(t) => t.id}
        vacio={<Vacio icono={<Armchair />} titulo="Sin tipos de asiento" texto="Por ejemplo «Cama» o «Semicama»." />}
        columnas={[
          { id: 'n', titulo: 'Tipo de asiento', celda: (t) => editando?.id === t.id
            ? <input aria-label="Nombre" className={pCampo} value={editando.nombre} onChange={(e) => setEditando({ ...editando, nombre: e.target.value })} />
            : <span className="font-semibold">{t.nombre}</span> },
          { id: 'x', titulo: 'Extra sobre la tarifa', alinear: 'right', celda: (t) => editando?.id === t.id
            ? <input aria-label="Extra" type="number" min={0} step="0.5" className={`${pCampo} !w-28 text-right`} value={editando.extra} onChange={(e) => setEditando({ ...editando, extra: e.target.value })} />
            : <span className="tabular-nums">{Number(t.tarifa_extra) ? `+ ${soles(Number(t.tarifa_extra))}` : 'Sin extra'}</span> },
          { id: 'a', titulo: <span className="sr-only">Acciones</span>, alinear: 'right', ancho: 'w-40', celda: (t) => editando?.id === t.id ? (
            <span className="inline-flex gap-1">
              <button type="button" className={pBtnSecundario} onClick={() => { const d = { nombre: editando.nombre, tarifa_extra: Number(editando.extra) || 0 }; setEditando(null); guardar(`Editar ${t.nombre}`, () => editarTipoAsiento(t.id, d), recargar); }}>Guardar</button>
              <button type="button" className={pBtnSecundario} onClick={() => setEditando(null)}>Cancelar</button>
            </span>
          ) : <button type="button" aria-label={`Editar ${t.nombre}`} className={pBtnIcono} onClick={() => setEditando({ id: t.id, nombre: t.nombre, extra: String(Number(t.tarifa_extra)) })}><Pencil /></button> },
        ]} />
      </div>
      <form onSubmit={guardarNuevo} className={`${pSuperficie} flex flex-col gap-3 p-5`}>
        <h2 className="text-[1rem] font-bold">Crear tipo de asiento</h2>
        <Campo etiqueta="Nombre" htmlFor="ta-n"><input id="ta-n" className={pCampo} placeholder="Ej. Cama 160°" value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} /></Campo>
        <Campo etiqueta="Extra sobre la tarifa (S/)" htmlFor="ta-x" ayuda="Se suma al precio del tramo."><input id="ta-x" type="number" min={0} step="0.5" className={pCampo} value={nuevo.extra} onChange={(e) => setNuevo({ ...nuevo, extra: e.target.value })} /></Campo>
        <button type="submit" className={pBtnPrimario} disabled={nuevo.nombre.trim().length < 2}><Plus /> Crear tipo de asiento</button>
      </form>
    </div>
  );
}

function Servicios() {
  const { guardar } = useTareas();
  const [q, setQ] = useState('');
  const qDif = useDiferido(q.trim());
  const c = useColeccion('empresa-servicios', { q: qDif }, (l) => listarServiciosEmpresa({ ...l, q: qDif, origen: 'PROPIO' }));
  const genericos = useCarga(() => listarServiciosEmpresa({ desde: 0, limite: 100, origen: 'GENERICO' }), [], 'empresa-servicios-genericos');
  const recargar = async () => { invalidar('empresa-servicios-sel'); await Promise.all([c.recargar(), genericos.recargarOFallar()]); };
  const [nuevo, setNuevo] = useState('');
  const [borrar, setBorrar] = useState<Servicio | null>(null);
  const [editando, setEditando] = useState<{ id: number; nombre: string } | null>(null);
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_340px] [&>*]:min-w-0">
      <div className="flex flex-col gap-6">
        <section>
          <h2 className="mb-3 text-[1rem] font-bold">Propios</h2>
          <BarraTabla titulo="servicios" onActualizar={recargar} busqueda={q} onBusqueda={setQ} placeholder="Buscar servicio" />
          <TablaColeccion<Servicio> c={c} clave={(s) => s.id}
            vacio={<Vacio icono={<Wrench />} titulo={q ? 'Ningún servicio coincide' : 'Aún no tienes servicios propios'} texto={q ? 'Prueba con otro nombre.' : 'Agrega lo que te diferencia.'} />}
            columnas={[
              { id: 'n', titulo: 'Servicio', celda: (s) => editando?.id === s.id ? (
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const n = editando.nombre.trim(); setEditando(null); guardar(`Renombrar ${s.nombre}`, () => editarServicioPropio(s.id, n), recargar); }}>
                  <input aria-label="Nombre" autoFocus className={pCampo} value={editando.nombre} onChange={(e) => setEditando({ ...editando, nombre: e.target.value })} />
                  <button type="submit" className={pBtnSecundario}>Guardar</button>
                </form>
              ) : <span className="font-semibold">{s.nombre}</span> },
              { id: 'a', titulo: <span className="sr-only">Acciones</span>, alinear: 'right', ancho: 'w-28', celda: (s) => (
                <span className="inline-flex gap-1">
                  <button type="button" aria-label={`Renombrar ${s.nombre}`} className={pBtnIcono} onClick={() => setEditando({ id: s.id, nombre: s.nombre })}><Pencil /></button>
                  <button type="button" aria-label={`Borrar ${s.nombre}`} className={`${pBtnIcono} hover:!bg-rose-50 hover:!text-rose-600`} onClick={() => setBorrar(s)}><Trash2 /></button>
                </span>
              ) },
            ]} />
        </section>
        <section>
          <h2 className="mb-3 text-[1rem] font-bold">Comunes</h2>
          {!genericos.datos ? <Esqueleto className="h-10" /> : <div className="flex flex-wrap gap-2">{genericos.datos.map((s) => <Pill key={s.id} tono="marca">{s.nombre}</Pill>)}</div>}
        </section>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); const n = nuevo.trim(); setNuevo(''); guardar(`Agregar servicio ${n}`, () => crearServicioPropio(n), recargar); }}
        className={`${pSuperficie} flex flex-col gap-3 p-5`}>
        <h2 className="text-[1rem] font-bold">Agregar servicio propio</h2>
        <input aria-label="Nombre del servicio" className={pCampo} placeholder="Ej. Menú a bordo" value={nuevo} onChange={(e) => setNuevo(e.target.value)} />
        <button type="submit" className={pBtnPrimario} disabled={nuevo.trim().length < 2}><Plus /> Agregar servicio</button>
      </form>
      {borrar && (
        <ConfirmModal peligro title={`¿Borrar «${borrar.nombre}»?`} message="Se quitará de todos tus buses." primaryButtonText="Borrar servicio" secondaryButtonText="Volver"
          onConfirm={() => { const s = borrar; setBorrar(null); guardar(`Borrar servicio ${s.nombre}`, () => borrarServicioPropio(s.id), recargar); }} onCancel={() => setBorrar(null)} />
      )}
    </div>
  );
}
