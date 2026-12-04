import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, IdCard } from 'lucide-react';
import { useClient } from '../../ClientContext';
import { EstadoPerfil, TipoDoc, leerCompletarPerfil } from '../../services/AuthService';
import { consumirDestino } from '../../utils/DestinoUtil';
import { Fondo } from '../../../../components/layout/Pagina';
import Cargando from '../../../../components/ui/Cargando';
import { btnPrimario, campo, etiqueta } from '../../../../lib/estilos';
import { errorDe } from '../../../../lib/errores';

const LETRAS = /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü][A-Za-zÁÉÍÓÚáéíóúÑñÜü\s'.-]*$/;
const docOk = (t: TipoDoc, n: string) => (t === 'DNI' ? /^\d{8}$/.test(n) : /^[A-Za-z0-9]{6,20}$/.test(n));

// Ruta: /completar-perfil. Quien entra con Google por primera vez (Google ya verificó su correo, así que no hay
// código) llena sus datos de viajero y acepta los términos. También sirve a un viajero al que le faltan datos:
// ahí solo se piden los campos vacíos (nombre y apellidos ya guardados no se pueden cambiar).
export default function CompletarPerfil() {
  const navigate = useNavigate();
  const { completarPerfil, cancelVerification, logout, pendingVerification, perfilIncompleto, loading } = useClient();
  const [estado, setEstado] = useState<EstadoPerfil | null>(null);
  const [f, setF] = useState({ nombres: '', apellidos: '', tipo: 'DNI' as TipoDoc, numero: '', terminos: false });
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const debe = pendingVerification?.modo === 'google' || perfilIncompleto;

  useEffect(() => {
    if (loading) return;
    if (!debe) { navigate('/', { replace: true }); return; }
    leerCompletarPerfil().then((e) => {
      setEstado(e);
      setF({ nombres: e.nombres ?? '', apellidos: e.apellidos ?? '', tipo: e.tipo_documento ?? 'DNI', numero: e.numero_documento ?? '', terminos: !!e.terminos });
    }).catch((e) => setError(errorDe(e).mensaje));
  }, [loading, debe, navigate]);

  if (!estado && !error) return <Cargando />;
  const fijoNombre = !!(estado && !estado.nuevo && estado.nombres);
  const fijoApellido = !!(estado && !estado.nuevo && estado.apellidos);
  const fijoDoc = !!(estado && !estado.nuevo && estado.numero_documento);
  const fijoTerminos = !!(estado && !estado.nuevo && estado.terminos);
  const errNom = !LETRAS.test(f.nombres.trim()) ? 'Escribe tus nombres (solo letras)' : null;
  const errApe = !LETRAS.test(f.apellidos.trim()) ? 'Escribe tus apellidos (solo letras)' : null;
  const errDoc = !docOk(f.tipo, f.numero.trim()) ? (f.tipo === 'DNI' ? 'El DNI tiene 8 dígitos' : '6 a 20 letras o números') : null;
  const valido = !errNom && !errApe && !errDoc && f.terminos;

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setEnviando(true); setError(null);
    const r = await completarPerfil({ nombres: f.nombres.trim(), apellidos: f.apellidos.trim(), tipo_documento: f.tipo, numero_documento: f.numero.trim(), acepta_terminos: f.terminos });
    setEnviando(false);
    if (!r.ok) { setError(r.error); return; }
    navigate(consumirDestino() || '/', { replace: true });
  };
  const salir = async () => {
    if (pendingVerification?.modo === 'google') await cancelVerification(); else await logout();
    navigate('/');
  };

  return (
    <div className="relative isolate flex min-h-screen flex-col bg-niebla text-left text-tinta">
      <Fondo />
      <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between px-4 pt-5 sm:px-6">
        <button type="button" onClick={salir} className="boton-mov inline-flex cursor-pointer items-center gap-2 rounded-xl border-0 bg-white/70 px-3 py-2 text-[0.95rem] font-semibold text-tinta-suave backdrop-blur hover:bg-white hover:text-brand">
          <ArrowLeft className="h-4 w-4" /> Salir
        </button>
        <span className="flex items-center gap-2.5">
          <img src="/RB_LogoWhite.png" alt="" className="h-9 w-9 rounded-xl bg-brand p-0.5 shadow-brillo" />
          <span className="font-display text-[1.2rem] font-bold tracking-tight">reserbus</span>
        </span>
      </div>
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <section className="w-full max-w-[520px] rounded-[1.75rem] border border-brand/10 bg-white p-7 shadow-[0_30px_80px_-30px_rgba(27,22,71,0.45)] sm:p-9">
          <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand"><IdCard className="h-6 w-6" /></span>
          <h1 className="m-0 font-display text-[1.6rem] font-bold leading-tight tracking-tight">{estado?.nuevo ? 'Completa tus datos de viajero' : 'Faltan algunos datos'}</h1>
          <p className="mb-0 mt-2 leading-relaxed text-tinta-suave">
            {estado?.nuevo ? <>Entraste con Google como <strong className="text-tinta">{estado.correo}</strong>. Con estos datos llenamos al pasajero 1 en cada reserva.</> : 'Los necesitamos para tus reservas. Tu nombre y apellidos no se podrán cambiar después.'}
          </p>
          <form onSubmit={guardar} noValidate className="mt-7 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cp-nom" className={etiqueta}>Nombres</label>
              <input id="cp-nom" className={campo} disabled={fijoNombre} autoComplete="given-name" value={f.nombres} onChange={(e) => setF({ ...f, nombres: e.target.value })} />
              {f.nombres && errNom && <p className="mt-1 text-[0.8rem] font-semibold text-rose-600">{errNom}</p>}
            </div>
            <div>
              <label htmlFor="cp-ape" className={etiqueta}>Apellidos</label>
              <input id="cp-ape" className={campo} disabled={fijoApellido} autoComplete="family-name" value={f.apellidos} onChange={(e) => setF({ ...f, apellidos: e.target.value })} />
              {f.apellidos && errApe && <p className="mt-1 text-[0.8rem] font-semibold text-rose-600">{errApe}</p>}
            </div>
            <div>
              <label htmlFor="cp-tipo" className={etiqueta}>Documento</label>
              <select id="cp-tipo" className={campo} disabled={fijoDoc} value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value as TipoDoc })}>
                <option value="DNI">DNI</option><option value="CE">Carné de extranjería</option><option value="PASAPORTE">Pasaporte</option>
              </select>
            </div>
            <div>
              <label htmlFor="cp-num" className={etiqueta}>Número</label>
              <input id="cp-num" className={campo} disabled={fijoDoc} inputMode={f.tipo === 'DNI' ? 'numeric' : 'text'} value={f.numero} onChange={(e) => setF({ ...f, numero: e.target.value.trim() })} />
              {f.numero && errDoc && <p className="mt-1 text-[0.8rem] font-semibold text-rose-600">{errDoc}</p>}
            </div>
            <label className="flex cursor-pointer items-start gap-2.5 text-[0.95rem] text-tinta-suave sm:col-span-2">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-[#4f2ff0]" disabled={fijoTerminos} checked={f.terminos} onChange={(e) => setF({ ...f, terminos: e.target.checked })} />
              <span>Acepto los <Link to="/terminos" target="_blank" className="font-semibold text-brand underline-offset-4 hover:underline">términos y condiciones</Link> de Reserbus.</span>
            </label>
            {error && <p role="alert" className="m-0 rounded-xl bg-rose-50 px-3 py-2.5 text-[0.88rem] font-semibold text-rose-700 sm:col-span-2">{error}</p>}
            <button type="submit" disabled={!valido || enviando} className={`${btnPrimario} sm:col-span-2`}>{enviando ? 'Guardando…' : 'Guardar y continuar'}</button>
          </form>
        </section>
      </main>
    </div>
  );
}
