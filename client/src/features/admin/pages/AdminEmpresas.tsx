import { FormEvent, useState } from 'react';
import { Building2, Download, Mail, Plus } from 'lucide-react';
import { Campo, Encabezado, Hoja, Interruptor, Pill, Vacio, useAviso } from '../../../components/panel/ui';
import { BarraTabla, Esqueleto, FiltroOpciones, TablaColeccion } from '../../../components/panel/tablas';
import { pBtnPrimario, pBtnSecundario, pCampo } from '../../../components/panel/estilosPanel';
import ConfirmModal from '../../../components/ui/ConfirmModal/ConfirmModal';
import { useCarga } from '../../../lib/useCarga';
import { useColeccion, useDiferido } from '../../../lib/coleccion';
import { fechaHoraLocal } from '../../../lib/fechas';
import { EmpresaResumen, Invitacion, crearEmpresa, editarEmpresa, invitarAdministrativo, listarEmpresas, obtenerEmpresa } from '../services/AdminService';
import { useTareas } from '../../tareas/TareasContext';

const vacioAdm = { correo_electronico: '', nombres: '', apellidos: '' };

// Enlace de invitación visible solo en local sin Brevo
export const DetalleInvitacion = ({ inv }: { inv?: Invitacion | null }) => inv?.enlace_dev
  ? <span>Modo desarrollo (sin Brevo): <a href={inv.enlace_dev} className="font-semibold text-brand">abrir el enlace para crear la contraseña</a></span>
  : inv?.error ? <span>La cuenta se creó, pero el correo no salió: {inv.error} Reenvíalo desde la lista.</span> : undefined;

// Ruta: /admin/empresas
export default function AdminEmpresas() {
  const { iniciarTarea, guardar } = useTareas();
  const [q, setQ] = useState('');
  const [estado, setEstado] = useState<'' | 'ACTIVA' | 'INACTIVA'>('');
  const qDif = useDiferido(q);
  const c = useColeccion('admin-empresas', { q: qDif, estado }, (l) => listarEmpresas({ ...l, q: qDif, estado }));
  const [nueva, setNueva] = useState(false);
  const [detalle, setDetalle] = useState<EmpresaResumen | null>(null);
  const [desactivar, setDesactivar] = useState<EmpresaResumen | null>(null);

  const cambiarActiva = (e: EmpresaResumen, activa: boolean) => {
    c.mutar((l) => l.map((x) => (x.id === e.id ? { ...x, activa } : x)));
    guardar(`${activa ? 'Activar' : 'Desactivar'} ${e.nombre}`, () => editarEmpresa(e.id, { activa }), c.recargar);
  };

  return (
    <>
      <Encabezado titulo="Empresas" descripcion="Las empresas de transporte que venden pasajes en Reserbus."
        acciones={<button type="button" className={pBtnPrimario} onClick={() => setNueva(true)}><Plus /> Registrar empresa</button>} />

      <BarraTabla titulo="empresas" onActualizar={c.recargar} busqueda={q} onBusqueda={setQ} placeholder="Buscar empresa"
        activos={estado ? 1 : 0} onLimpiar={() => setEstado('')}
        filtros={<FiltroOpciones etiqueta="Estado" valor={estado} onCambio={setEstado}
          opciones={[{ valor: '', texto: 'Todas' }, { valor: 'ACTIVA', texto: 'Activas' }, { valor: 'INACTIVA', texto: 'Desactivadas' }]} />}
        acciones={<button type="button" className={pBtnSecundario} onClick={() => iniciarTarea('PDF_REPORTE', { tipo: 'empresas' })}><Download /> Exportar PDF</button>} />

      <TablaColeccion<EmpresaResumen> c={c} clave={(e) => e.id} onFila={(e) => setDetalle(e)} seleccionada={detalle?.id}
        vacio={<Vacio icono={<Building2 />} titulo={q || estado ? 'Ninguna empresa coincide' : 'Aún no hay empresas'} texto={q || estado ? 'Prueba con otro nombre o cambia los filtros.' : 'Registra la primera empresa.'} />}
        columnas={[
          { id: 'nombre', titulo: 'Empresa', celda: (e) => <span className="font-semibold">{e.nombre}</span> },
          { id: 'estado', titulo: 'Estado', celda: (e) => e.activa ? <Pill tono="ok" punto>Activa</Pill> : <Pill tono="neutro" punto>Desactivada</Pill> },
          { id: 'buses', titulo: 'Buses', alinear: 'right', celda: (e) => e.buses },
          { id: 'rutas', titulo: 'Rutas', alinear: 'right', celda: (e) => e.rutas, ocultarEnMovil: true },
          { id: 'planes', titulo: 'Planes activos', alinear: 'right', celda: (e) => e.planes_activos, ocultarEnMovil: true },
          { id: 'personal', titulo: 'Personal', alinear: 'right', ocultarEnMovil: true, celda: (e) => <span className="text-tinta-suave"><b className="font-semibold text-tinta">{e.administrativos}</b> adm. · <b className="font-semibold text-tinta">{e.choferes}</b> chof.</span> },
          { id: 'prox', titulo: 'Próxima salida', ocultarEnMovil: true, celda: (e) => <span className="text-tinta-suave">{fechaHoraLocal(e.proxima_salida)}</span> },
          { id: 'act', titulo: <span className="sr-only">Activa</span>, alinear: 'right', celda: (e) => (
            <Interruptor activo={e.activa} etiqueta={`${e.activa ? 'Desactivar' : 'Activar'} ${e.nombre}`} onCambio={(v) => (v ? cambiarActiva(e, true) : setDesactivar(e))} />
          ) },
        ]} />

      <NuevaEmpresa abierta={nueva} onCerrar={() => setNueva(false)} recargar={c.recargar} />
      <DetalleEmpresa empresa={detalle} onCerrar={() => setDetalle(null)} recargarLista={c.recargar} />
      {desactivar && (
        <ConfirmModal peligro title={`¿Desactivar ${desactivar.nombre}?`}
          message="Sus viajes dejan de aparecer en la búsqueda y su personal no podrá entrar. Puedes reactivarla cuando quieras."
          primaryButtonText="Desactivar empresa" secondaryButtonText="Volver"
          onConfirm={() => { cambiarActiva(desactivar, false); setDesactivar(null); }} onCancel={() => setDesactivar(null)} />
      )}
    </>
  );
}

function NuevaEmpresa({ abierta, onCerrar, recargar }: { abierta: boolean; onCerrar: () => void; recargar: () => Promise<unknown> }) {
  const avisar = useAviso();
  const { guardar } = useTareas();
  const [nombre, setNombre] = useState('');
  const [adm, setAdm] = useState(vacioAdm);
  const valido = nombre.trim().length >= 2 && /\S+@\S+\.\S+/.test(adm.correo_electronico) && adm.nombres.trim() && adm.apellidos.trim();

  // Se cierra al instante; el registro y la invitación corren en el panel de tareas
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (!valido) return;
    const datos = { nombre: nombre.trim(), administrativo: { ...adm } };
    guardar(`Registrar ${datos.nombre}`, async () => {
      const r = await crearEmpresa(datos);
      const detalle = <DetalleInvitacion inv={r.administrativo?.invitacion} />;
      if (detalle.props.inv?.enlace_dev || detalle.props.inv?.error) avisar({ tipo: 'ok', texto: `Invitación para ${datos.administrativo.correo_electronico}`, detalle });
    }, recargar);
    setNombre(''); setAdm(vacioAdm);
    onCerrar();
  };

  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} titulo="Registrar empresa"
      descripcion="Su primer administrativo recibirá un correo para crear su contraseña."
      pie={<><button type="button" className={pBtnSecundario} onClick={onCerrar}>Cancelar</button>
        <button type="submit" form="form-empresa" className={pBtnPrimario} disabled={!valido}>Registrar y enviar invitación</button></>}>
      <form id="form-empresa" onSubmit={enviar} className="flex flex-col gap-4">
        <Campo etiqueta="Nombre de la empresa" htmlFor="emp-nombre"><input id="emp-nombre" className={pCampo} value={nombre} onChange={(e) => setNombre(e.target.value)} /></Campo>
        <p className="mt-2 text-[0.85rem] font-bold text-tinta">Administrativo</p>
        <Campo etiqueta="Correo" htmlFor="emp-correo"><input id="emp-correo" type="email" className={pCampo} value={adm.correo_electronico} onChange={(e) => setAdm({ ...adm, correo_electronico: e.target.value.trim() })} /></Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Nombres" htmlFor="emp-nom"><input id="emp-nom" className={pCampo} value={adm.nombres} onChange={(e) => setAdm({ ...adm, nombres: e.target.value })} /></Campo>
          <Campo etiqueta="Apellidos" htmlFor="emp-ape"><input id="emp-ape" className={pCampo} value={adm.apellidos} onChange={(e) => setAdm({ ...adm, apellidos: e.target.value })} /></Campo>
        </div>
      </form>
    </Hoja>
  );
}

function DetalleEmpresa({ empresa, onCerrar, recargarLista }: { empresa: EmpresaResumen | null; onCerrar: () => void; recargarLista: () => Promise<unknown> }) {
  const avisar = useAviso();
  const { guardar } = useTareas();
  const { datos, recargarOFallar } = useCarga(() => (empresa ? obtenerEmpresa(empresa.id) : Promise.resolve(null)), [empresa?.id], 'admin-empresa');
  const [nombre, setNombre] = useState<string | null>(null);
  const [adm, setAdm] = useState(vacioAdm);
  const e = datos ?? empresa;
  const recargarTodo = async () => { await Promise.all([recargarOFallar(), recargarLista()]); };

  const guardarNombre = () => {
    if (!e || !nombre?.trim()) return;
    const n = nombre.trim();
    setNombre(null);
    guardar(`Renombrar ${e.nombre}`, () => editarEmpresa(e.id, { nombre: n }), recargarTodo);
  };
  const invitar = (ev: FormEvent) => {
    ev.preventDefault();
    if (!e) return;
    const datosAdm = { ...adm };
    setAdm(vacioAdm);
    guardar(`Invitar a ${datosAdm.nombres}`, async () => {
      const r = await invitarAdministrativo(e.id, datosAdm);
      if (r.invitacion?.enlace_dev || r.invitacion?.error) avisar({ tipo: 'ok', texto: `Invitación para ${datosAdm.correo_electronico}`, detalle: <DetalleInvitacion inv={r.invitacion} /> });
    }, recargarTodo);
  };

  return (
    <Hoja abierta={!!empresa} onCerrar={() => { setNombre(null); onCerrar(); }} titulo={e?.nombre ?? ''} descripcion={e ? `${e.buses} buses · ${e.rutas} rutas · ${e.planes_activos} planes activos · ${e.choferes} choferes` : undefined}>
      {!e && <Esqueleto className="h-40" />}
      {e && (
        <div className="flex flex-col gap-6">
          <Campo etiqueta="Nombre" htmlFor="det-nombre">
            <div className="flex gap-2">
              <input id="det-nombre" className={pCampo} value={nombre ?? e.nombre} onChange={(ev) => setNombre(ev.target.value)} />
              {nombre !== null && nombre !== e.nombre && <button type="button" className={pBtnSecundario} onClick={guardarNombre}>Guardar</button>}
            </div>
          </Campo>
          <section>
            <h3 className="mb-2 text-[0.95rem] font-bold">Administrativos</h3>
            {!datos ? <Esqueleto className="h-24" /> : (
              <ul className="m-0 flex list-none flex-col divide-y divide-brand/10 rounded-xl border border-brand/10 p-0">
                {(datos.administrativos_lista ?? []).map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{a.nombres} {a.apellidos}</span>
                      <span className="block truncate text-[0.82rem] text-tinta-suave">{a.correo} · {a.ultimo_acceso ? `entró ${fechaHoraLocal(a.ultimo_acceso)}` : 'aún no entra'}</span>
                    </span>
                    {a.activo ? <Pill tono="ok">Activo</Pill> : <Pill>Deshabilitado</Pill>}
                  </li>
                ))}
                {!(datos.administrativos_lista ?? []).length && <li className="px-3.5 py-3 text-[0.88rem] text-tinta-suave">Sin administrativos.</li>}
              </ul>
            )}
          </section>
          <form onSubmit={invitar} className="rounded-xl bg-niebla p-4">
            <p className="mb-3 text-[0.9rem] font-bold">Invitar a otro administrativo</p>
            <div className="flex flex-col gap-3">
              <input aria-label="Correo" type="email" className={pCampo} placeholder="Correo" value={adm.correo_electronico} onChange={(ev) => setAdm({ ...adm, correo_electronico: ev.target.value.trim() })} />
              <div className="grid grid-cols-2 gap-3">
                <input aria-label="Nombres" className={pCampo} placeholder="Nombres" value={adm.nombres} onChange={(ev) => setAdm({ ...adm, nombres: ev.target.value })} />
                <input aria-label="Apellidos" className={pCampo} placeholder="Apellidos" value={adm.apellidos} onChange={(ev) => setAdm({ ...adm, apellidos: ev.target.value })} />
              </div>
              <button type="submit" className={`${pBtnSecundario} self-start`} disabled={!/\S+@\S+\.\S+/.test(adm.correo_electronico) || !adm.nombres || !adm.apellidos}><Mail /> Enviar invitación</button>
            </div>
          </form>
        </div>
      )}
    </Hoja>
  );
}
