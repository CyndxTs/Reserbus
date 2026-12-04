import { useTareas } from '../../tareas/TareasContext';
import { FormEvent, useEffect, useState } from 'react';
import { CalendarPlus, ClipboardList, Plus, X } from 'lucide-react';
import { Campo, Encabezado, Hoja, Interruptor, Pill, Vacio, useAviso } from '../../../components/panel/ui';
import { BarraTabla, FiltroOpciones, TablaColeccion } from '../../../components/panel/tablas';
import { pBtnPrimario, pBtnSecundario, pCampo } from '../../../components/panel/estilosPanel';
import ConfirmModal from '../../../components/ui/ConfirmModal/ConfirmModal';
import { useBusesSel, useChoferesSel, useRutasSel } from '../selectores';
import { useParametros } from '../../../lib/parametros';

// Opciones de días a la venta: cada 30 hasta 180, más el valor del parámetro si no cae en esa lista
const opcionesDias = (def: number) => [...new Set([30, 60, 90, 120, 150, 180, def])].sort((a, b) => a - b);
import { invalidar, useColeccion, useDiferido } from '../../../lib/coleccion';
import { CodigoRuta } from './EmpresaSalidas';
import { horaLocalAUtc, horaUtcALocal } from '../../../lib/fechas';
import {
  Plan, activarPlan, agregarBusPlan, agregarChoferPlan, crearPlan, listarPlanes, quitarBusPlan, quitarChoferPlan,
} from '../services/EmpresaService';

// Ruta: /empresa/planes. Un plan = ruta + hora de salida + buses + choferes.
export default function EmpresaPlanes() {
  const { guardar } = useTareas();
  const [q, setQ] = useState('');
  const [estado, setEstado] = useState<'' | 'ACTIVO' | 'PAUSADO'>('');
  const qDif = useDiferido(q.trim());
  const c = useColeccion('empresa-planes', { q: qDif, estado }, (l) => listarPlanes({ ...l, q: qDif, estado }));
  const [nuevo, setNuevo] = useState(false);
  const [abiertoId, setAbiertoId] = useState<number | null>(null);
  const [desactivar, setDesactivar] = useState<Plan | null>(null);
  const abierto = c.filas?.find((p) => p.id === abiertoId) ?? null;

  const cambiar = (p: Plan, activo: boolean) => {
    c.mutar((l) => l.map((x) => (x.id === p.id ? { ...x, activo } : x)));
    guardar(`${activo ? 'Activar' : 'Pausar'} plan ${p.Ruta.codigo ?? ''}`, () => activarPlan(p.id, activo), c.recargar);
  };

  return (
    <>
      <Encabezado titulo="Planes" descripcion="Tus viajes de todos los días: una ruta, una hora y los buses que la hacen."
        acciones={<button type="button" className={pBtnPrimario} onClick={() => setNuevo(true)}><Plus /> Crear plan</button>} />
      <BarraTabla titulo="planes" onActualizar={c.recargar} busqueda={q} onBusqueda={setQ} placeholder="Buscar por código o ruta"
        activos={estado ? 1 : 0} onLimpiar={() => setEstado('')}
        filtros={<FiltroOpciones<'ACTIVO' | 'PAUSADO'> etiqueta="Estado" valor={estado} onCambio={setEstado}
          opciones={[{ valor: '', texto: 'Todos' }, { valor: 'ACTIVO', texto: 'Activos' }, { valor: 'PAUSADO', texto: 'Pausados' }]} />} />
      <TablaColeccion<Plan> c={c} clave={(p) => p.id} onFila={(p) => setAbiertoId(p.id)} seleccionada={abiertoId}
        vacio={<Vacio icono={<ClipboardList />} titulo={q || estado ? 'Ningún plan coincide' : 'Aún no tienes planes'} texto={q || estado ? 'Cambia la búsqueda o los filtros.' : 'Crea el primero.'} />}
        columnas={[
          { id: 'h', titulo: 'Sale', ancho: 'w-20', celda: (p) => <span className="text-[1.05rem] font-bold tabular-nums">{horaUtcALocal(p.Horario.hora_salida)}</span> },
          { id: 'r', titulo: 'Ruta', celda: (p) => <span className="flex min-w-0 items-center gap-2"><CodigoRuta codigo={p.Ruta.codigo} /><span className="truncate font-semibold">{p.Ruta.nombre}</span></span> },
          { id: 'b', titulo: 'Buses', celda: (p) => <span className="text-tinta-suave">{p.buses.map((b) => b.placa).join(', ') || <Pill tono="alerta">Sin bus</Pill>}</span> },
          { id: 'c', titulo: 'Choferes', ocultarEnMovil: true, celda: (p) => <span className="text-[0.85rem] text-tinta-suave">{p.choferes.map((x) => `${x.nombres.split(' ')[0]} ${x.apellidos.split(' ')[0]}`).join(', ') || '—'}</span> },
          { id: 'a', titulo: 'Activo', alinear: 'right', celda: (p) => <Interruptor activo={p.activo} etiqueta={`${p.activo ? 'Pausar' : 'Activar'} plan ${p.Ruta.nombre}`} onCambio={(v) => (v ? cambiar(p, true) : setDesactivar(p))} /> },
        ]} />
      <NuevoPlan abierta={nuevo} onCerrar={() => setNuevo(false)} recargar={c.recargar} />
      <DetallePlan plan={abierto} onCerrar={() => setAbiertoId(null)} recargar={c.recargar} />
      {desactivar && (
        <ConfirmModal title="¿Pausar este plan?" message="No se crearán nuevas salidas. Las que ya existen siguen a la venta."
          primaryButtonText="Pausar plan" secondaryButtonText="Volver" onConfirm={() => { cambiar(desactivar, false); setDesactivar(null); }} onCancel={() => setDesactivar(null)} />
      )}
    </>
  );
}

function NuevoPlan({ abierta, onCerrar, recargar }: { abierta: boolean; onCerrar: () => void; recargar: () => Promise<unknown> }) {
  const avisar = useAviso();
  const { guardar } = useTareas();
  const rutas = useRutasSel();
  const buses = useBusesSel();
  const choferes = useChoferesSel();
  const { plan_dias_venta: diasDef } = useParametros();
  const [f, setF] = useState({ id_ruta: 0, hora: '', buses: [] as number[], choferes: [] as number[], dias: diasDef });
  useEffect(() => { setF((x) => ({ ...x, dias: diasDef })); }, [diasDef]);
  const ruta = rutas.datos?.find((r) => r.id === f.id_ruta);
  const alternar = (campo: 'buses' | 'choferes', id: number) => setF((x) => ({ ...x, [campo]: x[campo].includes(id) ? x[campo].filter((v) => v !== id) : [...x[campo], id] }));
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const d = { id_ruta: f.id_ruta, hora_salida: horaLocalAUtc(f.hora), buses: f.buses, choferes: f.choferes, generar_dias: f.dias || undefined };
    const dias = f.dias;
    guardar(`Crear plan ${ruta?.codigo ?? ''} ${f.hora}`, async () => {
      const r = await crearPlan(d);
      if (r.generados) avisar({ tipo: 'ok', texto: 'Plan creado.', detalle: `Quedaron ${r.generados.creados} tramos a la venta para los próximos ${dias} días.` });
    }, async () => { invalidar('empresa-rutas-sel'); await recargar(); });
    setF({ id_ruta: 0, hora: '', buses: [], choferes: [], dias: diasDef });
    onCerrar();
  };
  const chip = (activo: boolean) => `cursor-pointer rounded-full border px-3 py-1.5 text-[0.85rem] font-semibold transition-colors duration-150 ${activo ? 'border-brand bg-brand text-white' : 'border-brand/20 text-tinta-suave hover:border-brand/45'}`;
  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} ancho="max-w-[600px]" titulo="Crear plan" descripcion="Elige la ruta, a qué hora sale cada día y qué buses y choferes la hacen."
      pie={<><button type="button" className={pBtnSecundario} onClick={onCerrar}>Cancelar</button><button type="submit" form="form-plan" className={pBtnPrimario} disabled={!f.id_ruta || !f.hora || !f.buses.length}>Crear plan</button></>}>
      <form id="form-plan" onSubmit={enviar} className="flex flex-col gap-5">
        <Campo etiqueta="Ruta" htmlFor="p-ruta">
          <select id="p-ruta" className={pCampo} value={f.id_ruta} onChange={(e) => setF({ ...f, id_ruta: Number(e.target.value) })}>
            <option value={0}>Elige una ruta</option>
            {(rutas.datos ?? []).map((r) => <option key={r.id} value={r.id}>{r.codigo} · {r.nombre}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Hora de salida (hora local)" htmlFor="p-hora" ayuda={ruta?.horarios.length ? `Horas que ya tiene la ruta: ${ruta.horarios.map((h) => horaUtcALocal(h.hora_salida)).sort().join(', ')}.` : undefined}>
          <input id="p-hora" type="time" className={`${pCampo} !w-auto`} value={f.hora} onChange={(e) => setF({ ...f, hora: e.target.value })} />
        </Campo>
        <fieldset className="m-0 border-0 p-0">
          <legend className="mb-2 text-[0.8rem] font-semibold text-tinta-suave">Buses (uno o más; cada uno hace la ruta todos los días)</legend>
          <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto">
            {(buses.datos ?? []).filter((b) => b.activo).map((b) => (
              <label key={b.id} className={chip(f.buses.includes(b.id))}><input type="checkbox" className="sr-only" checked={f.buses.includes(b.id)} onChange={() => alternar('buses', b.id)} />{b.placa} <span className="font-normal opacity-80">· {b.TipoBus?.nombre}</span></label>
            ))}
          </div>
        </fieldset>
        <fieldset className="m-0 border-0 p-0">
          <legend className="mb-2 text-[0.8rem] font-semibold text-tinta-suave">Choferes</legend>
          <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto">
            {(choferes.datos ?? []).filter((c) => c.activo).map((c) => (
              <label key={c.id} className={chip(f.choferes.includes(c.id))}><input type="checkbox" className="sr-only" checked={f.choferes.includes(c.id)} onChange={() => alternar('choferes', c.id)} />{c.nombres} {c.apellidos.split(' ')[0]}</label>
            ))}
          </div>
        </fieldset>
        <Campo etiqueta="Poner a la venta los próximos" htmlFor="p-dias">
          <select id="p-dias" className={`${pCampo} !w-auto`} value={f.dias} onChange={(e) => setF({ ...f, dias: Number(e.target.value) })}>
            <option value={0}>No generar todavía</option>
            {opcionesDias(diasDef).map((d) => <option key={d} value={d}>{d} días</option>)}
          </select>
        </Campo>
      </form>
    </Hoja>
  );
}

function DetallePlan({ plan, onCerrar, recargar }: { plan: Plan | null; onCerrar: () => void; recargar: () => Promise<unknown> }) {
  const { iniciarTarea, guardar } = useTareas();
  const buses = useBusesSel();
  const choferes = useChoferesSel();
  const [nuevoBus, setNuevoBus] = useState(0);
  const [nuevoChofer, setNuevoChofer] = useState(0);
  const { plan_dias_venta: diasDef } = useParametros();
  const [dias, setDias] = useState(diasDef);
  useEffect(() => { setDias(diasDef); }, [diasDef]);
  if (!plan) return null;
  const accion = (fn: () => Promise<unknown>, titulo: string) => { guardar(titulo, fn, recargar); };
  return (
    <Hoja abierta onCerrar={onCerrar} ancho="max-w-[560px]" titulo={<span className="flex items-center gap-2"><CodigoRuta codigo={plan.Ruta.codigo} />{plan.Ruta.nombre}</span>} descripcion={<>Sale todos los días a las <b>{horaUtcALocal(plan.Horario.hora_salida)}</b> · {plan.activo ? 'activo' : 'pausado'}</>}>
      <div className="flex flex-col gap-7">
        <section>
          <h3 className="mb-2 text-[0.95rem] font-bold">Buses</h3>
          <ul className="m-0 mb-3 flex list-none flex-wrap gap-2 p-0">
            {plan.buses.map((b) => (
              <li key={b.id} className="inline-flex items-center gap-1 rounded-full bg-brand-soft py-1 pl-3 pr-1 text-[0.88rem] font-semibold text-brand-dark">
                {b.placa}
                <button type="button" aria-label={`Quitar ${b.placa}`} className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-brand-dark hover:bg-white" onClick={() => accion(() => quitarBusPlan(plan.id, b.id), `Quitar ${b.placa} del plan`)}><X className="h-3.5 w-3.5" /></button>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <select aria-label="Agregar bus" className={pCampo} value={nuevoBus} onChange={(e) => setNuevoBus(Number(e.target.value))}>
              <option value={0}>Agregar un bus…</option>
              {(buses.datos ?? []).filter((b) => b.activo && !plan.buses.some((x) => x.id === b.id)).map((b) => <option key={b.id} value={b.id}>{b.placa} · {b.TipoBus?.nombre}</option>)}
            </select>
            <button type="button" className={pBtnSecundario} disabled={!nuevoBus} onClick={() => { accion(() => agregarBusPlan(plan.id, nuevoBus), 'Agregar bus al plan'); setNuevoBus(0); }}><Plus /> Agregar</button>
          </div>
          <p className="mt-2 text-[0.8rem] text-tinta-suave">Un bus con salidas ya generadas no se puede quitar del plan.</p>
        </section>
        <section>
          <h3 className="mb-2 text-[0.95rem] font-bold">Choferes</h3>
          <ul className="m-0 mb-3 flex list-none flex-wrap gap-2 p-0">
            {plan.choferes.map((c) => (
              <li key={c.id} className="inline-flex items-center gap-1 rounded-full bg-niebla py-1 pl-3 pr-1 text-[0.88rem] font-semibold">
                {c.nombres} {c.apellidos}
                <button type="button" aria-label={`Quitar a ${c.nombres}`} className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-tinta-suave hover:bg-white" onClick={() => accion(() => quitarChoferPlan(plan.id, c.id), `Quitar a ${c.nombres} del plan`)}><X className="h-3.5 w-3.5" /></button>
              </li>
            ))}
            {!plan.choferes.length && <li className="text-[0.88rem] text-tinta-suave">Sin choferes asignados.</li>}
          </ul>
          <div className="flex gap-2">
            <select aria-label="Agregar chofer" className={pCampo} value={nuevoChofer} onChange={(e) => setNuevoChofer(Number(e.target.value))}>
              <option value={0}>Agregar un chofer…</option>
              {(choferes.datos ?? []).filter((c) => c.activo && !plan.choferes.some((x) => x.id === c.id)).map((c) => <option key={c.id} value={c.id}>{c.nombres} {c.apellidos}</option>)}
            </select>
            <button type="button" className={pBtnSecundario} disabled={!nuevoChofer} onClick={() => { accion(() => agregarChoferPlan(plan.id, nuevoChofer), 'Asignar chofer al plan'); setNuevoChofer(0); }}><Plus /> Agregar</button>
          </div>
        </section>
        <section className="rounded-2xl bg-niebla p-4">
          <h3 className="mb-1 flex items-center gap-2 text-[0.95rem] font-bold"><CalendarPlus className="h-4 w-4 text-brand" /> Poner salidas a la venta</h3>
          <p className="mb-3 text-[0.85rem] text-tinta-suave">Crea las que falten desde hoy, sin repetir ninguna.</p>
          <div className="flex flex-wrap gap-2">
            <select aria-label="Días" className={`${pCampo} !w-auto`} value={dias} onChange={(e) => setDias(Number(e.target.value))}>
              {opcionesDias(diasDef).map((d) => <option key={d} value={d}>Próximos {d} días</option>)}
            </select>
            <button type="button" className={pBtnPrimario} disabled={!plan.activo || !plan.buses.length} onClick={() => iniciarTarea('GENERAR_SALIDAS', { id_plan: plan.id, dias, etiqueta: `${horaUtcALocal(plan.Horario.hora_salida)} ${plan.Ruta.nombre}` })}>Generar salidas</button>
          </div>
          {!plan.activo && <p className="mt-2 text-[0.82rem] font-semibold text-tinta">Activa el plan para generar salidas.</p>}
        </section>
      </div>
    </Hoja>
  );
}
