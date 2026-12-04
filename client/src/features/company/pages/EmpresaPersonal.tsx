import { useTareas } from '../../tareas/TareasContext';
import { FormEvent, useEffect, useState } from 'react';
import { Mail, UserPlus, Users } from 'lucide-react';
import { Campo, Encabezado, Hoja, Interruptor, Pestanas, Pill, Vacio, useAviso } from '../../../components/panel/ui';
import { BarraTabla, FiltroOpciones, TablaColeccion } from '../../../components/panel/tablas';
import { pBtnPrimario, pBtnSecundario, pCampo } from '../../../components/panel/estilosPanel';
import { CampoTelefono, telefonoValido } from '../../../components/panel/CamposComunes';
import ConfirmModal from '../../../components/ui/ConfirmModal/ConfirmModal';
import { invalidar, useColeccion, useDiferido } from '../../../lib/coleccion';
import { fechaHoraLocal } from '../../../lib/fechas';
import { useClient } from '../../auth/ClientContext';
import { DetalleInvitacion } from '../../admin/pages/AdminEmpresas';
import { Trabajador, crearPersonal, editarPersonal, listarPersonal, reinvitarPersonal } from '../services/EmpresaService';

type Tipo = 'CHOFER' | 'ADMINISTRATIVO';

// Ruta: /empresa/personal.
export default function EmpresaPersonal() {
  const { client } = useClient();
  const { guardar } = useTareas();
  const [tipo, setTipo] = useState<Tipo>('CHOFER');
  const [estado, setEstado] = useState<'' | 'ACTIVO' | 'INACTIVO'>('');
  const [q, setQ] = useState('');
  const qDif = useDiferido(q.trim());
  const c = useColeccion('empresa-personal', { tipo, estado, q: qDif }, (l) => listarPersonal({ ...l, tipo, estado, q: qDif }));
  const recargar = async () => { invalidar('empresa-choferes-sel'); await c.recargar(); };
  const [editar, setEditar] = useState<Trabajador | 'nuevo' | null>(null);
  const [baja, setBaja] = useState<Trabajador | null>(null);
  const esYo = (t: Trabajador) => !!client && 'id' in client && client.id === t.id;
  const cambiar = (t: Trabajador, activo: boolean) => {
    c.mutar((l) => l.map((x) => (x.id === t.id ? { ...x, activo } : x)));
    guardar(`${activo ? 'Reactivar' : 'Dar de baja'} a ${t.nombres}`, () => editarPersonal(t.id, { activo }), recargar);
  };
  return (
    <>
      <Encabezado titulo="Personal" descripcion="Tu equipo: quienes manejan y quienes administran."
        acciones={<button type="button" className={pBtnPrimario} onClick={() => setEditar('nuevo')}><UserPlus /> {tipo === 'CHOFER' ? 'Registrar chofer' : 'Invitar administrativo'}</button>} />
      <Pestanas<Tipo> valor={tipo} onCambio={setTipo} opciones={[{ id: 'CHOFER', texto: 'Choferes' }, { id: 'ADMINISTRATIVO', texto: 'Administrativos' }]} />
      <BarraTabla titulo={tipo === 'CHOFER' ? 'choferes' : 'administrativos'} onActualizar={recargar} busqueda={q} onBusqueda={setQ} placeholder="Buscar por nombre o correo"
        activos={estado ? 1 : 0} onLimpiar={() => setEstado('')}
        filtros={<FiltroOpciones<'ACTIVO' | 'INACTIVO'> etiqueta="Estado" valor={estado} onCambio={setEstado}
          opciones={[{ valor: '', texto: 'Todos' }, { valor: 'ACTIVO', texto: 'Activos' }, { valor: 'INACTIVO', texto: 'De baja' }]} />} />
      <TablaColeccion<Trabajador> c={c} clave={(t) => t.id} onFila={setEditar}
        vacio={<Vacio icono={<Users />} titulo={q || estado ? 'Nadie coincide' : tipo === 'CHOFER' ? 'Sin choferes' : 'Sin otros administrativos'} />}
        columnas={[
          { id: 'n', titulo: 'Nombre', celda: (t) => (
            <span className="block min-w-0 max-md:max-w-[220px]">
              <span className="block truncate font-semibold">{t.nombres} {t.apellidos}{esYo(t) && <span className="ml-1.5 text-[0.8rem] font-normal text-tinta-suave">(tú)</span>}</span>
              <span className="block truncate text-[0.82rem] text-tinta-suave">{t.correo ?? 'Sin correo'}</span>
            </span>
          ) },
          { id: 't', titulo: 'Teléfono', ocultarEnMovil: true, celda: (t) => <span className="text-tinta-suave">{t.telefono ? `+${t.codigo_telefono} ${t.telefono}` : '—'}</span> },
          tipo === 'CHOFER'
            ? { id: 'p', titulo: 'Planes activos', alinear: 'right', celda: (t) => t.planes ? t.planes : <Pill>Libre</Pill> }
            : { id: 'u', titulo: 'Último acceso', ocultarEnMovil: true, celda: (t) => <span className="text-tinta-suave">{t.ultimo_acceso ? fechaHoraLocal(t.ultimo_acceso) : 'Aún no entra'}</span> },
          { id: 'a', titulo: 'Activo', alinear: 'right', celda: (t) => <Interruptor activo={t.activo} disabled={esYo(t)} etiqueta={`${t.activo ? 'Dar de baja' : 'Reactivar'} a ${t.nombres}`} onCambio={(v) => (v ? cambiar(t, true) : setBaja(t))} /> },
        ]} />
      <EditarPersona valor={editar} tipo={tipo} onCerrar={() => setEditar(null)} recargar={recargar} />
      {baja && (
        <ConfirmModal peligro title={`¿Dar de baja a ${baja.nombres}?`}
          message={baja.tipo === 'CHOFER' ? 'Sigue en el historial, pero no podrás asignarlo a nuevos planes.' : 'No podrá entrar hasta que lo reactives.'}
          primaryButtonText="Dar de baja" secondaryButtonText="Volver" onConfirm={() => { cambiar(baja, false); setBaja(null); }} onCancel={() => setBaja(null)} />
      )}
    </>
  );
}

function EditarPersona({ valor, tipo, onCerrar, recargar }: { valor: Trabajador | 'nuevo' | null; tipo: Tipo; onCerrar: () => void; recargar: () => Promise<unknown> }) {
  const avisar = useAviso();
  const { guardar: guardarTarea } = useTareas();
  const t = valor && valor !== 'nuevo' ? valor : null;
  const tipoForm: Tipo = t?.tipo ?? tipo;
  const [f, setF] = useState({ nombres: '', apellidos: '', correo: '', id_pais: null as number | null, telefono: '' });
  useEffect(() => { if (valor) setF({ nombres: t?.nombres ?? '', apellidos: t?.apellidos ?? '', correo: t?.correo ?? '', id_pais: t?.id_pais ?? null, telefono: t?.telefono ?? '' }); }, [valor]);   // eslint-disable-line react-hooks/exhaustive-deps
  const correoOk = tipoForm === 'CHOFER' ? !f.correo || /\S+@\S+\.\S+/.test(f.correo) : !!t || /\S+@\S+\.\S+/.test(f.correo);
  const valido = f.nombres.trim() && f.apellidos.trim() && correoOk && telefonoValido(f.telefono);
  const guardar = (e: FormEvent) => {
    e.preventDefault();
    const tel = f.telefono ? { id_pais: f.id_pais, telefono: f.telefono } : { telefono: null };
    const d = { ...f };
    if (t) {
      guardarTarea(`Editar a ${d.nombres}`, () => editarPersonal(t.id, { nombres: d.nombres, apellidos: d.apellidos, ...tel, ...(t.tipo === 'CHOFER' && { correo_electronico: d.correo }) }), recargar);
    } else {
      guardarTarea(tipoForm === 'CHOFER' ? `Registrar a ${d.nombres}` : `Invitar a ${d.nombres}`, async () => {
        const r = await crearPersonal({ tipo: tipoForm, nombres: d.nombres, apellidos: d.apellidos, ...(d.correo && { correo_electronico: d.correo }), ...(d.telefono && tel) });
        if (r.invitacion?.enlace_dev || r.invitacion?.error) avisar({ tipo: 'ok', texto: `Invitación para ${d.correo}`, detalle: <DetalleInvitacion inv={r.invitacion} /> });
      }, recargar);
    }
    onCerrar();
  };
  return (
    <Hoja abierta={!!valor} onCerrar={onCerrar} titulo={t ? `${t.nombres} ${t.apellidos}` : tipoForm === 'CHOFER' ? 'Registrar chofer' : 'Invitar administrativo'}
      descripcion={tipoForm === 'CHOFER' ? 'Sus datos de contacto para los viajes.' : t ? 'El correo solo lo cambia la propia persona.' : 'Le llegará un correo para crear su contraseña.'}
      pie={<><button type="button" className={pBtnSecundario} onClick={onCerrar}>Cancelar</button><button type="submit" form="form-persona" className={pBtnPrimario} disabled={!valido}>{t ? 'Guardar cambios' : tipoForm === 'CHOFER' ? 'Registrar chofer' : 'Enviar invitación'}</button></>}>
      <form id="form-persona" onSubmit={guardar} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Nombres" htmlFor="pe-n"><input id="pe-n" className={pCampo} value={f.nombres} onChange={(e) => setF({ ...f, nombres: e.target.value })} /></Campo>
          <Campo etiqueta="Apellidos" htmlFor="pe-a"><input id="pe-a" className={pCampo} value={f.apellidos} onChange={(e) => setF({ ...f, apellidos: e.target.value })} /></Campo>
        </div>
        <Campo etiqueta={tipoForm === 'CHOFER' ? 'Correo (opcional)' : 'Correo'} htmlFor="pe-c">
          <input id="pe-c" type="email" className={pCampo} disabled={!!t && tipoForm === 'ADMINISTRATIVO'} value={f.correo} onChange={(e) => setF({ ...f, correo: e.target.value.trim() })} />
        </Campo>
        <CampoTelefono id="pe-t" idPais={f.id_pais} telefono={f.telefono} onCambio={(v) => setF({ ...f, ...v })} />
        {t && t.tipo === 'ADMINISTRATIVO' && (
          <button type="button" className={`${pBtnSecundario} self-start`} onClick={() => guardarTarea(`Reenviar invitación a ${t.nombres}`, async () => {
            const r = await reinvitarPersonal(t.id);
            if (r?.enlace_dev || r?.error) avisar({ tipo: 'ok', texto: `Enlace para ${t.correo}`, detalle: <DetalleInvitacion inv={r} /> });
          })}><Mail /> Reenviar enlace para crear contraseña</button>
        )}
      </form>
    </Hoja>
  );
}
