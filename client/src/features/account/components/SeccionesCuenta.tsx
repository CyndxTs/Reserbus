import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { KeyRound, Mail, UserRound } from 'lucide-react';
import Aviso from '../../../components/ui/Aviso';
import ConfirmModal from '../../../components/ui/ConfirmModal/ConfirmModal';
import CodigoInput from '../../auth/components/CodigoInput';
import { pBtnPeligro, pBtnPrimario, pBtnSecundario, pCampo, pSuperficie } from '../../../components/panel/estilosPanel';
import { TipoDocumentoCuenta, Viajero, useClient } from '../../auth/ClientContext';
import { confirmarCambioCorreo, eliminarCuenta, guardarDatos, guardarPerfilViajero, pedirCambioCorreo } from '../services/CuentaService';

// Secciones de "Mi cuenta" que comparten viajero, administrador y trabajador administrativo.
type Msg = { ok: boolean; texto: string } | null;
const LETRAS = /^[A-Za-zÁÉÍÓÚÜáéíóúüÑñ\s'.-]*$/;
const docValido = (tipo: string, n: string) => !n || (tipo === 'DNI' ? /^\d{8}$/.test(n) : /^[A-Za-z0-9]{6,20}$/.test(n));
const segundosHasta = (iso?: string) => (iso ? Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 1000)) : 0);

export const Tarjeta = ({ titulo, icono, children, peligro }: { titulo: string; icono: ReactNode; children: ReactNode; peligro?: boolean }) => (
  <section className={`${pSuperficie} mb-5 p-5 sm:p-6 ${peligro ? '!border-rose-200' : ''}`}>
    <h2 className={`mb-4 flex items-center gap-2 text-[1.02rem] font-bold [&_svg]:h-[18px] [&_svg]:w-[18px] ${peligro ? 'text-rose-600' : 'text-tinta [&_svg]:text-brand'}`}>{icono}{titulo}</h2>
    {children}
  </section>
);
const Mensaje = ({ m }: { m: Msg }) => (m ? <div className="mt-3"><Aviso tipo={m.ok ? 'ok' : 'error'}>{m.texto}</Aviso></div> : null);

export function SeccionDatos() {
  const { client, clientType, refreshProfile } = useClient();
  const esViajero = clientType === 'VIAJERO';
  const v = client as Viajero;
  const inicial = { nombres: v?.nombres ?? '', apellidos: v?.apellidos ?? '', tipo: (v?.tipo_documento ?? (v?.numero_documento ? 'DNI' : '')) as TipoDocumentoCuenta | '', numero: v?.numero_documento ?? '' };
  const [f, setF] = useState(inicial);
  const [msg, setMsg] = useState<Msg>(null);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => { setF(inicial); }, [client]);   // eslint-disable-line react-hooks/exhaustive-deps
  const cambio = JSON.stringify(f) !== JSON.stringify(inicial);
  const errNom = !f.nombres.trim() ? 'Escribe tus nombres' : !LETRAS.test(f.nombres) ? 'Solo letras' : null;
  const errApe = !LETRAS.test(f.apellidos) ? 'Solo letras' : !esViajero && !f.apellidos.trim() ? 'Escribe tus apellidos' : null;
  const errDoc = f.numero && !f.tipo ? 'Elige el tipo' : !docValido(f.tipo, f.numero) ? (f.tipo === 'DNI' ? 'El DNI tiene 8 dígitos' : '6 a 20 letras o números') : null;

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true); setMsg(null);
    const r = esViajero
      ? await guardarPerfilViajero({ nombres: f.nombres.trim(), apellidos: f.apellidos.trim(), tipo_documento: f.numero ? f.tipo : '', numero_documento: f.numero.trim() })
      : await guardarDatos({ nombres: f.nombres.trim(), apellidos: f.apellidos.trim() });
    if (r.ok) { await refreshProfile(); setMsg({ ok: true, texto: 'Datos actualizados.' }); } else setMsg({ ok: false, texto: r.mensaje });
    setGuardando(false);
  };

  return (
    <Tarjeta titulo="Mis datos" icono={<UserRound />}>
      {esViajero && (!v?.apellidos || !v?.numero_documento) && (
        <div className="mb-4"><Aviso tipo="alerta">Completa tus <strong>apellidos</strong> y tu <strong>documento</strong>: los usamos para llenar tus datos de pasajero al reservar.</Aviso></div>
      )}
      <form onSubmit={guardar} className="grid gap-4 sm:grid-cols-2" noValidate>
        <div>
          <label htmlFor="c-nom" className="mb-1 block text-[0.8rem] font-semibold text-tinta-suave">Nombres</label>
          <input id="c-nom" className={`${pCampo} disabled:bg-niebla disabled:text-tinta-suave`} value={f.nombres} onChange={(e) => setF({ ...f, nombres: e.target.value })} />
          {cambio && errNom && <p className="mt-1 text-[0.78rem] font-semibold text-rose-600">{errNom}</p>}
        </div>
        <div>
          <label htmlFor="c-ape" className="mb-1 block text-[0.8rem] font-semibold text-tinta-suave">Apellidos</label>
          <input id="c-ape" className={`${pCampo} disabled:bg-niebla disabled:text-tinta-suave`} value={f.apellidos} onChange={(e) => setF({ ...f, apellidos: e.target.value })} />
          {cambio && errApe && <p className="mt-1 text-[0.78rem] font-semibold text-rose-600">{errApe}</p>}
        </div>
        {esViajero && (
          <>
            <div>
              <label htmlFor="c-tipo" className="mb-1 block text-[0.8rem] font-semibold text-tinta-suave">Tipo de documento</label>
              <select id="c-tipo" className={pCampo} value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value as TipoDocumentoCuenta | '' })}>
                <option value="">Sin documento</option><option value="DNI">DNI</option><option value="CE">Carné de extranjería</option><option value="PASAPORTE">Pasaporte</option>
              </select>
            </div>
            <div>
              <label htmlFor="c-num" className="mb-1 block text-[0.8rem] font-semibold text-tinta-suave">Número de documento</label>
              <input id="c-num" className={pCampo} value={f.numero} onChange={(e) => setF({ ...f, numero: e.target.value.trim() })} />
              {cambio && errDoc && <p className="mt-1 text-[0.78rem] font-semibold text-rose-600">{errDoc}</p>}
            </div>
          </>
        )}
        <div className="sm:col-span-2">
          <button type="submit" className={pBtnPrimario} disabled={!cambio || !!errNom || !!errApe || !!errDoc || guardando}>{guardando ? 'Guardando…' : 'Guardar cambios'}</button>
          <Mensaje m={msg} />
        </div>
      </form>
    </Tarjeta>
  );
}

export function SeccionCorreo() {
  const { client, refreshProfile } = useClient();
  const [nuevo, setNuevo] = useState('');
  const [paso, setPaso] = useState<'inicio' | 'codigo'>('inicio');
  const [codigo, setCodigo] = useState('');
  const [espera, setEspera] = useState(0);
  const [dev, setDev] = useState<string | undefined>();
  const [msg, setMsg] = useState<Msg>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (espera <= 0) return; const t = setTimeout(() => setEspera((s) => s - 1), 1000); return () => clearTimeout(t); }, [espera]);

  const pedir = async (e?: FormEvent) => {
    e?.preventDefault();
    setOcupado(true); setMsg(null);
    const r = await pedirCambioCorreo(nuevo.trim().toLowerCase());
    if (r.ok) { setPaso('codigo'); setEspera(segundosHasta(r.envio.reenviar_en)); setDev(r.envio.codigo_dev); }
    else { if (r.reintentarEn) setEspera(r.reintentarEn); setMsg({ ok: false, texto: r.mensaje }); }
    setOcupado(false);
  };
  const confirmar = async (valor = codigo) => {
    if (valor.length !== 6 || ocupado) return;
    setOcupado(true); setMsg(null);
    const r = await confirmarCambioCorreo(valor);
    if (r.ok) { await refreshProfile(); setPaso('inicio'); setNuevo(''); setCodigo(''); setMsg({ ok: true, texto: `Tu correo ahora es ${r.correo}. Úsalo para iniciar sesión.` }); }
    else { setMsg({ ok: false, texto: r.mensaje }); setCodigo(''); }
    setOcupado(false);
  };

  return (
    <Tarjeta titulo="Correo" icono={<Mail />}>
      <p className="mb-4 text-[0.92rem]">Inicias sesión con <strong className="break-all">{client?.correo_electronico}</strong>.</p>
      {paso === 'inicio' ? (
        <form onSubmit={pedir} className="flex max-w-[520px] flex-wrap gap-2">
          <input aria-label="Nuevo correo" type="email" className={`${pCampo} min-w-[220px] flex-1`} placeholder="Nuevo correo" value={nuevo} onChange={(e) => setNuevo(e.target.value)} />
          <button type="submit" className={pBtnSecundario} disabled={!/\S+@\S+\.\S+/.test(nuevo) || ocupado}>Enviar código</button>
        </form>
      ) : (
        <div className="max-w-[460px]">
          <p className="mb-4 text-[0.9rem] text-tinta-suave">Enviamos un código de 6 dígitos a <strong className="text-tinta">{nuevo}</strong>. Vence en 10 minutos.</p>
          <CodigoInput value={codigo} onChange={setCodigo} onComplete={confirmar} disabled={ocupado} autoFocus />
          {dev && <div className="mt-3"><Aviso tipo="alerta">Modo desarrollo (sin Brevo): el código es <strong className="tracking-widest">{dev}</strong>.</Aviso></div>}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={pBtnPrimario} disabled={codigo.length !== 6 || ocupado} onClick={() => confirmar()}>Confirmar nuevo correo</button>
            <button type="button" className={pBtnSecundario} disabled={espera > 0 || ocupado} onClick={() => pedir()}>{espera > 0 ? `Reenviar en ${espera} s` : 'Reenviar código'}</button>
            <button type="button" className={pBtnSecundario} onClick={() => { setPaso('inicio'); setCodigo(''); setMsg(null); }}>Cancelar</button>
          </div>
        </div>
      )}
      <Mensaje m={msg} />
    </Tarjeta>
  );
}

export function SeccionContrasena() {
  const { client, sendPasswordReset } = useClient();
  const [msg, setMsg] = useState<{ ok: boolean; texto: string; enlace?: string } | null>(null);
  const pedir = async () => {
    const r = await sendPasswordReset(client?.correo_electronico ?? '');
    setMsg(r.ok ? { ok: true, texto: `Te enviamos un enlace a ${client?.correo_electronico} para crear o cambiar tu contraseña.`, enlace: r.enlaceDev } : { ok: false, texto: r.error ?? 'No se pudo enviar el correo.' });
  };
  return (
    <Tarjeta titulo="Contraseña" icono={<KeyRound />}>
      <p className="mb-4 text-[0.9rem] text-tinta-suave">Te enviamos un enlace al correo para cambiarla. Si entraste con Google, así también puedes crear una.</p>
      <button type="button" className={pBtnSecundario} onClick={pedir}>Enviar enlace para cambiar contraseña</button>
      {msg && <div className="mt-3"><Aviso tipo={msg.ok ? 'ok' : 'error'}>{msg.texto}{msg.enlace && <> <a href={msg.enlace} className="font-semibold text-brand">(modo desarrollo: abrir enlace)</a></>}</Aviso></div>}
    </Tarjeta>
  );
}

export function SeccionEliminar({ alEliminar }: { alEliminar: () => void }) {
  const [pidiendo, setPidiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Tarjeta titulo="Eliminar cuenta" icono={null} peligro>
      <p className="mb-4 text-[0.9rem] text-tinta-suave">Cancelamos tus reservas que aún no salieron, borramos tus datos personales y cerramos tu acceso. Tus viajes ya realizados quedan en el historial de las empresas sin tu cuenta. No se puede deshacer.</p>
      <button type="button" className={pBtnPeligro} onClick={() => setPidiendo(true)}>Eliminar mi cuenta</button>
      {error && <div className="mt-3"><Aviso tipo="error">{error}</Aviso></div>}
      {pidiendo && (
        <ConfirmModal peligro title="¿Eliminar tu cuenta?" message="Se cancelarán tus reservas pendientes y se borrarán tus datos. Esta acción no se puede deshacer."
          primaryButtonText="Sí, eliminar" secondaryButtonText="Volver" onCancel={() => setPidiendo(false)}
          onConfirm={async () => { setPidiendo(false); const r = await eliminarCuenta(); if (r.ok) alEliminar(); else setError(r.mensaje); }} />
      )}
    </Tarjeta>
  );
}
