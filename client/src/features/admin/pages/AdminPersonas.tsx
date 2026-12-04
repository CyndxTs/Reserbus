import { useTareas } from '../../tareas/TareasContext';
import { FormEvent, useEffect, useState } from 'react';
import { Download, Mail, UserPlus, Users } from 'lucide-react';
import { Campo, Encabezado, Hoja, Interruptor, Pill, Vacio, useAviso } from '../../../components/panel/ui';
import { BarraTabla, FiltroOpciones, TablaColeccion } from '../../../components/panel/tablas';
import { pBtnPrimario, pBtnSecundario, pCampo } from '../../../components/panel/estilosPanel';
import { CampoTelefono, telefonoValido } from '../../../components/panel/CamposComunes';
import ConfirmModal from '../../../components/ui/ConfirmModal/ConfirmModal';
import { useCarga } from '../../../lib/useCarga';
import { useColeccion, useDiferido } from '../../../lib/coleccion';
import { errorDe } from '../../../lib/errores';
import { fechaHoraLocal } from '../../../lib/fechas';
import { useClient } from '../../auth/ClientContext';
import { DetalleInvitacion } from './AdminEmpresas';
import {
  FiltroUsuarios, TipoUsuario, Usuario, crearUsuario, editarUsuario, listarEmpresas, listarUsuarios, reenviarInvitacion,
} from '../services/AdminService';

const ROL: Record<string, { texto: string; tono: 'marca' | 'alerta' | 'neutro' | 'ok' }> = {
  ADMINISTRADOR: { texto: 'Administrador', tono: 'marca' },
  ADMINISTRATIVO: { texto: 'Administrativo', tono: 'ok' },
  CHOFER: { texto: 'Chofer', tono: 'neutro' },
  VIAJERO: { texto: 'Viajero', tono: 'alerta' },
};
const rolDe = (u: Usuario) => ROL[u.tipo === 'TRABAJADOR' ? (u.subtipo ?? 'ADMINISTRATIVO') : u.tipo];

// Ruta: /admin/personas. "Eliminar" = deshabilitar: no puede entrar, se conserva su historial y se puede reactivar.
export default function AdminPersonas() {
  const { iniciarTarea, guardar } = useTareas();
  const { client } = useClient();
  const [tipo, setTipo] = useState<TipoUsuario | ''>('');
  const [estado, setEstado] = useState<'' | 'activos' | 'deshabilitados'>('');
  const [idEmpresa, setIdEmpresa] = useState<number | ''>('');
  const [q, setQ] = useState('');
  const qDif = useDiferido(q.trim());
  const filtro: FiltroUsuarios = { tipo, q: qDif, estado, id_empresa: tipo === 'TRABAJADOR' ? idEmpresa : '' };
  const c = useColeccion('admin-personas', { ...filtro }, (l) => listarUsuarios({ ...filtro, ...l }));
  const { datos: empresas } = useCarga(() => listarEmpresas({ desde: 0, limite: 100 }), [], 'admin-empresas-sel');
  const [editando, setEditando] = useState<Usuario | null>(null);
  const [creando, setCreando] = useState(false);
  const [deshabilitar, setDeshabilitar] = useState<Usuario | null>(null);

  const cambiarEstado = (u: Usuario, activo: boolean) => {
    c.mutar((l) => l.map((x) => (x.tipo === u.tipo && x.id === u.id ? { ...x, activo } : x)));
    guardar(`${activo ? 'Reactivar' : 'Deshabilitar'} a ${u.nombres}`, () => editarUsuario(u.tipo, u.id, { activo }), c.recargar);
  };
  const esYo = (u: Usuario) => u.tipo === 'ADMINISTRADOR' && client && 'id' in client && client.id === u.id;
  const activos = (tipo ? 1 : 0) + (estado ? 1 : 0) + (tipo === 'TRABAJADOR' && idEmpresa ? 1 : 0);

  return (
    <>
      <Encabezado titulo="Personas" descripcion="Todas las cuentas de Reserbus en un solo lugar. Deshabilitar a alguien le quita el acceso sin borrar su historial."
        acciones={<button type="button" className={pBtnPrimario} onClick={() => setCreando(true)}><UserPlus /> Crear usuario</button>} />

      <BarraTabla titulo="personas" onActualizar={c.recargar} busqueda={q} onBusqueda={setQ} placeholder="Buscar por nombre o correo"
        activos={activos} onLimpiar={() => { setTipo(''); setEstado(''); setIdEmpresa(''); }}
        filtros={<>
          <FiltroOpciones<TipoUsuario> etiqueta="Rol" valor={tipo} onCambio={(v) => { setTipo(v); if (v !== 'TRABAJADOR') setIdEmpresa(''); }}
            opciones={[{ valor: '', texto: 'Todos' }, { valor: 'ADMINISTRADOR', texto: 'Administradores' }, { valor: 'TRABAJADOR', texto: 'Personal de empresas' }, { valor: 'VIAJERO', texto: 'Viajeros' }]} />
          <FiltroOpciones<'activos' | 'deshabilitados'> etiqueta="Estado" valor={estado} onCambio={setEstado}
            opciones={[{ valor: '', texto: 'Cualquiera' }, { valor: 'activos', texto: 'Activos' }, { valor: 'deshabilitados', texto: 'Deshabilitados' }]} />
          {tipo === 'TRABAJADOR' && (
            <label className="flex flex-col gap-1.5 text-[0.78rem] font-semibold text-tinta-suave">Empresa
              <select className={pCampo} value={idEmpresa} onChange={(e) => setIdEmpresa(e.target.value ? Number(e.target.value) : '')}>
                <option value="">Todas las empresas</option>
                {(empresas ?? []).map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
              </select>
            </label>
          )}
        </>}
        acciones={<button type="button" className={pBtnSecundario} onClick={() => iniciarTarea('PDF_REPORTE', { tipo: 'usuarios', filtros: Object.fromEntries(Object.entries(filtro).filter(([, v]) => v)) })}><Download /> Exportar PDF</button>} />

      <TablaColeccion<Usuario> c={c} clave={(u) => `${u.tipo}-${u.id}`} onFila={setEditando}
        seleccionada={editando ? `${editando.tipo}-${editando.id}` : null}
        vacio={<Vacio icono={<Users />} titulo="Nadie coincide" texto="Cambia la búsqueda o los filtros." />}
        columnas={[
          { id: 'nombre', titulo: 'Nombre', celda: (u) => (
            <span className="block min-w-0 max-md:max-w-[220px]">
              <span className="block truncate font-semibold">{u.nombres} {u.apellidos ?? ''}{esYo(u) && <span className="ml-1.5 text-[0.8rem] font-normal text-tinta-suave">(tú)</span>}</span>
              <span className="block truncate text-[0.82rem] text-tinta-suave">{u.correo ?? 'Sin correo'}</span>
              <span className="mt-1 block md:hidden"><Pill tono={rolDe(u).tono}>{rolDe(u).texto}</Pill></span>
            </span>
          ) },
          { id: 'rol', titulo: 'Rol', ocultarEnMovil: true, celda: (u) => <Pill tono={rolDe(u).tono}>{rolDe(u).texto}</Pill> },
          { id: 'empresa', titulo: 'Empresa', ocultarEnMovil: true, celda: (u) => <span className="text-tinta-suave">{u.empresa ?? '—'}</span> },
          { id: 'tel', titulo: 'Teléfono', ocultarEnMovil: true, celda: (u) => <span className="text-tinta-suave">{u.telefono ? `+${u.codigo_telefono} ${u.telefono}` : '—'}</span> },
          { id: 'acceso', titulo: 'Último acceso', ocultarEnMovil: true, celda: (u) => <span className="text-tinta-suave">{u.tiene_cuenta ? (u.ultimo_acceso ? fechaHoraLocal(u.ultimo_acceso) : 'Nunca') : 'Sin cuenta'}</span> },
          { id: 'estado', titulo: 'Activo', alinear: 'right', celda: (u) => (
            <Interruptor activo={u.activo} disabled={!!esYo(u)} etiqueta={`${u.activo ? 'Deshabilitar' : 'Reactivar'} a ${u.nombres}`}
              onCambio={(v) => (v ? cambiarEstado(u, true) : setDeshabilitar(u))} />
          ) },
        ]} />

      <EditarUsuario usuario={editando} onCerrar={() => setEditando(null)} recargar={c.recargar} esYo={!!editando && !!esYo(editando)} />
      <CrearUsuario abierta={creando} empresas={empresas ?? []} onCerrar={() => setCreando(false)} recargar={c.recargar} />
      {deshabilitar && (
        <ConfirmModal peligro title={`¿Deshabilitar a ${deshabilitar.nombres}?`}
          message={deshabilitar.tiene_cuenta ? 'No podrá iniciar sesión hasta que lo reactives. Su historial se conserva y le avisaremos por correo.' : 'Quedará inactivo. Su historial se conserva.'}
          primaryButtonText="Deshabilitar" secondaryButtonText="Volver"
          onConfirm={() => { cambiarEstado(deshabilitar, false); setDeshabilitar(null); }} onCancel={() => setDeshabilitar(null)} />
      )}
    </>
  );
}

function EditarUsuario({ usuario, onCerrar, recargar, esYo }: { usuario: Usuario | null; onCerrar: () => void; recargar: () => Promise<unknown>; esYo: boolean }) {
  const avisar = useAviso();
  const { guardar: guardarTarea } = useTareas();
  const [f, setF] = useState({ nombres: '', apellidos: '', id_pais: null as number | null, telefono: '' });
  useEffect(() => {
    if (usuario) setF({ nombres: usuario.nombres, apellidos: usuario.apellidos ?? '', id_pais: usuario.id_pais, telefono: usuario.telefono ?? '' });
  }, [usuario]);
  if (!usuario) return null;
  const cambio = f.nombres !== usuario.nombres || f.apellidos !== (usuario.apellidos ?? '') || f.telefono !== (usuario.telefono ?? '') || (f.telefono && f.id_pais !== usuario.id_pais);
  const valido = f.nombres.trim() && (usuario.tipo === 'VIAJERO' || f.apellidos.trim()) && telefonoValido(f.telefono);

  const guardar = (e: FormEvent) => {
    e.preventDefault();
    const d = { nombres: f.nombres, apellidos: f.apellidos, ...(f.telefono ? { id_pais: f.id_pais, telefono: f.telefono } : { telefono: null }) };
    guardarTarea(`Editar a ${f.nombres}`, () => editarUsuario(usuario.tipo, usuario.id, d), recargar);
    onCerrar();
  };
  const reenviar = async () => {
    try { const r = await reenviarInvitacion(usuario.tipo, usuario.id); avisar({ tipo: 'ok', texto: `Reenviamos el enlace a ${usuario.correo}.`, detalle: <DetalleInvitacion inv={r} /> }); }
    catch (err) { avisar({ tipo: 'error', texto: errorDe(err).mensaje }); }
  };

  return (
    <Hoja abierta onCerrar={onCerrar} titulo={`${usuario.nombres} ${usuario.apellidos ?? ''}`} descripcion={<>{rolDe(usuario).texto}{usuario.empresa ? ` de ${usuario.empresa}` : ''} · {usuario.correo ?? 'sin correo'}</>}
      pie={<><button type="button" className={pBtnSecundario} onClick={onCerrar}>Cerrar</button>
        <button type="submit" form="form-usuario" className={pBtnPrimario} disabled={!cambio || !valido}>Guardar cambios</button></>}>
      <form id="form-usuario" onSubmit={guardar} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Nombres" htmlFor="u-nom"><input id="u-nom" className={pCampo} value={f.nombres} onChange={(e) => setF({ ...f, nombres: e.target.value })} /></Campo>
          <Campo etiqueta="Apellidos" htmlFor="u-ape"><input id="u-ape" className={pCampo} value={f.apellidos} onChange={(e) => setF({ ...f, apellidos: e.target.value })} /></Campo>
        </div>
        <CampoTelefono id="u-tel" idPais={f.id_pais} telefono={f.telefono} onCambio={(v) => setF({ ...f, ...v })} />
        <div className="mt-2 rounded-xl bg-niebla p-4 text-[0.88rem] text-tinta-suave">
          <p className="mb-1 font-semibold text-tinta">Acceso</p>
          {!usuario.tiene_cuenta ? <p>Esta persona no tiene cuenta de acceso; su correo es solo un dato de contacto.</p> : (
            <>
              <p>{usuario.ultimo_acceso ? `Último acceso: ${fechaHoraLocal(usuario.ultimo_acceso)}.` : 'Todavía no inicia sesión.'} Solo esta persona puede cambiar su correo desde Mi cuenta.</p>
              {!esYo && <button type="button" className={`${pBtnSecundario} mt-3`} onClick={reenviar}><Mail /> Enviar enlace para crear contraseña</button>}
            </>
          )}
        </div>
      </form>
    </Hoja>
  );
}

const vacio = { tipo: 'ADMINISTRADOR' as TipoUsuario, id_empresa: '' as number | '', correo_electronico: '', nombres: '', apellidos: '', id_pais: null as number | null, telefono: '' };

function CrearUsuario({ abierta, empresas, onCerrar, recargar }: { abierta: boolean; empresas: { id: number; nombre: string; activa: boolean }[]; onCerrar: () => void; recargar: () => Promise<unknown> }) {
  const avisar = useAviso();
  const { guardar } = useTareas();
  const [f, setF] = useState(vacio);
  const valido = /\S+@\S+\.\S+/.test(f.correo_electronico) && f.nombres.trim() && f.apellidos.trim() && telefonoValido(f.telefono) && (f.tipo !== 'TRABAJADOR' || f.id_empresa);
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const d = { ...f, ...(f.telefono ? {} : { telefono: undefined, id_pais: undefined }) };
    guardar(`Crear cuenta de ${f.nombres}`, async () => {
      const r = await crearUsuario(d);
      if (r.invitacion?.enlace_dev || r.invitacion?.error) avisar({ tipo: 'ok', texto: `Invitación para ${d.correo_electronico}`, detalle: <DetalleInvitacion inv={r.invitacion} /> });
    }, recargar);
    setF(vacio);
    onCerrar();
  };
  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} titulo="Crear usuario" descripcion="Le llegará un correo para crear su contraseña."
      pie={<><button type="button" className={pBtnSecundario} onClick={onCerrar}>Cancelar</button>
        <button type="submit" form="form-crear-usuario" className={pBtnPrimario} disabled={!valido}>Crear y enviar invitación</button></>}>
      <form id="form-crear-usuario" onSubmit={enviar} className="flex flex-col gap-4">
        <fieldset className="m-0 border-0 p-0">
          <legend className="mb-1.5 text-[0.8rem] font-semibold text-tinta-suave">Rol</legend>
          <div className="grid grid-cols-3 gap-2">
            {([['ADMINISTRADOR', 'Administrador'], ['TRABAJADOR', 'Administrativo de empresa'], ['VIAJERO', 'Viajero']] as const).map(([v, t]) => (
              <label key={v} className={`flex cursor-pointer items-center justify-center rounded-xl border px-2 py-2.5 text-center text-[0.85rem] font-semibold transition-colors duration-150 ${f.tipo === v ? 'border-brand bg-brand-soft text-brand-dark' : 'border-brand/15 text-tinta-suave hover:border-brand/35'}`}>
                <input type="radio" name="rol" className="sr-only" checked={f.tipo === v} onChange={() => setF({ ...f, tipo: v })} />{t}
              </label>
            ))}
          </div>
        </fieldset>
        {f.tipo === 'TRABAJADOR' && (
          <Campo etiqueta="Empresa" htmlFor="cu-emp">
            <select id="cu-emp" className={pCampo} value={f.id_empresa} onChange={(e) => setF({ ...f, id_empresa: e.target.value ? Number(e.target.value) : '' })}>
              <option value="">Elige la empresa</option>
              {empresas.filter((e) => e.activa).map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
            </select>
          </Campo>
        )}
        <Campo etiqueta="Correo" htmlFor="cu-correo"><input id="cu-correo" type="email" className={pCampo} value={f.correo_electronico} onChange={(e) => setF({ ...f, correo_electronico: e.target.value.trim() })} /></Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Nombres" htmlFor="cu-nom"><input id="cu-nom" className={pCampo} value={f.nombres} onChange={(e) => setF({ ...f, nombres: e.target.value })} /></Campo>
          <Campo etiqueta="Apellidos" htmlFor="cu-ape"><input id="cu-ape" className={pCampo} value={f.apellidos} onChange={(e) => setF({ ...f, apellidos: e.target.value })} /></Campo>
        </div>
        <CampoTelefono id="cu-tel" idPais={f.id_pais} telefono={f.telefono} onCambio={(v) => setF({ ...f, ...v })} />
      </form>
    </Hoja>
  );
}
