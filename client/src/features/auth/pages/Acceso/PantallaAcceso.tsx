import { FormEvent, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Clock3, LockKeyhole, ShieldAlert } from 'lucide-react';
import { ClientType, useClient } from '../../ClientContext';
import { Fondo } from '../../../../components/layout/Pagina';
import { GoogleIcon } from '../../components/AuthModals/AuthModals';
import { btnPrimario, campo, etiqueta } from '../../../../lib/estilos';
import { useTareas } from '../../../tareas/TareasContext';

// Una sola pantalla para los tres casos en que alguien no puede ver una ruta:
//   expirada: su sesión de trabajo de 8 h terminó (administrador o trabajador)
//   login:    la ruta exige iniciar sesión
//   rol:      inició sesión, pero la ruta es de otro tipo de cuenta
type Modo = 'expirada' | 'login' | 'rol';
const PANEL: Partial<Record<ClientType, string>> = { ADMINISTRADOR: '/admin', EMPRESA: '/empresa' };
const NOMBRE: Record<ClientType, string> = { ADMINISTRADOR: 'administración', EMPRESA: 'empresas', VIAJERO: 'viajeros', CHOFER: 'choferes' };
const CUENTA: Record<ClientType, string> = { ADMINISTRADOR: 'administrador', EMPRESA: 'empresa', VIAJERO: 'viajero', CHOFER: 'chofer' };
const inicioDe = (t: ClientType | null) => (t && PANEL[t]) || '/';

export default function PantallaAcceso({ modo: modoProp, roles }: { modo?: Modo; roles?: ClientType[] }) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { client, clientType, signInWithPassword, signInWithGoogle, sesionExpirada, olvidarSesionExpirada } = useClient();
  const { cerrarSesion } = useTareas();
  const modo: Modo = modoProp ?? (sesionExpirada ? 'expirada' : 'login');
  const [correo, setCorreo] = useState(sesionExpirada?.correo ?? '');
  const [clave, setClave] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const destinoExpirada = inicioDe(sesionExpirada?.clientType ?? null);

  // Si ya entró (p. ej. volvió de Google) se va a su panel
  useEffect(() => {
    if (modo === 'expirada' && client && clientType) navigate(inicioDe(clientType), { replace: true });
  }, [modo, client, clientType, navigate]);

  const volverInicio = () => { olvidarSesionExpirada(); navigate('/'); };
  const entrar = async (e: FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    const r = await signInWithPassword(correo.trim(), clave);
    setEnviando(false);
    if (!r.ok) { setError(r.error); setClave(''); return; }
    if (modo === 'expirada') navigate(inicioDe(r.clientType), { replace: true });
  };

  const textos = {
    expirada: {
      icono: <Clock3 />, titulo: 'Tu sesión terminó',
      texto: sesionExpirada?.mensaje ?? 'Tu sesión de trabajo de 8 horas terminó. Vuelve a iniciar sesión para seguir.',
      nota: 'Por seguridad, las sesiones de administración y de empresa duran 8 horas. Tus tareas en segundo plano siguieron corriendo: las verás al entrar.',
    },
    login: { icono: <LockKeyhole />, titulo: 'Inicia sesión para continuar', texto: 'Esta sección es solo para cuentas registradas.', nota: null },
    rol: {
      icono: <ShieldAlert />, titulo: 'Esta sección no es para tu cuenta',
      texto: `Es para cuentas de ${roles?.map((r) => NOMBRE[r]).join(' o ') ?? 'otro tipo'} y entraste con una cuenta de ${clientType ? CUENTA[clientType] : 'otro tipo'}.`,
      nota: null,
    },
  }[modo];

  return (
    <div className="relative isolate flex min-h-screen flex-col bg-niebla text-left text-tinta">
      <Fondo />
      <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between px-4 pt-5 sm:px-6">
        <button type="button" onClick={volverInicio}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl border-0 bg-white/70 px-3 py-2 text-[0.95rem] font-semibold text-tinta-suave backdrop-blur transition hover:bg-white hover:text-brand">
          <ArrowLeft className="h-4 w-4" /> Volver al inicio
        </button>
        <Link to="/" onClick={() => olvidarSesionExpirada()} className="flex items-center gap-2.5 no-underline" aria-label="Reserbus">
          <img src="/RB_LogoWhite.png" alt="" className="h-9 w-9 rounded-xl bg-brand p-0.5 shadow-brillo" />
          <span className="font-display text-[1.2rem] font-bold tracking-tight text-tinta">reserbus</span>
        </Link>
      </div>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <section className="w-full max-w-[440px] rounded-[1.75rem] border border-brand/10 bg-white p-7 shadow-[0_30px_80px_-30px_rgba(27,22,71,0.45)] sm:p-9">
          <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand [&_svg]:h-6 [&_svg]:w-6">{textos.icono}</span>
          <h1 className="m-0 font-display text-[1.6rem] font-bold leading-tight tracking-tight">{textos.titulo}</h1>
          <p className="mb-0 mt-2 text-[1rem] leading-relaxed text-tinta-suave">{textos.texto}</p>

          {modo === 'rol' ? (
            <div className="mt-7 flex flex-col gap-3">
              <button type="button" className={btnPrimario} onClick={() => navigate(inicioDe(clientType))}>
                {clientType && PANEL[clientType] ? 'Ir a mi panel' : 'Ir al inicio'}
              </button>
              <button type="button" onClick={() => cerrarSesion(() => navigate(`${pathname}${search}`))}
                className="cursor-pointer rounded-2xl border border-brand/20 bg-white px-5 py-3 text-[0.95rem] font-semibold text-tinta transition hover:border-brand/50">
                Entrar con otra cuenta
              </button>
            </div>
          ) : (
            <>
              <button type="button" onClick={() => signInWithGoogle(modo === 'expirada' ? destinoExpirada : `${pathname}${search}`)}
                className="mt-7 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl border border-brand/20 bg-white px-4 py-3 text-[0.95rem] font-semibold text-tinta transition hover:border-brand/50 hover:bg-brand-soft/50">
                <GoogleIcon /> Continuar con Google
              </button>
              <div className="my-5 flex items-center gap-3 text-[0.8rem] text-tinta-suave before:h-px before:flex-1 before:bg-brand/15 after:h-px after:flex-1 after:bg-brand/15">o con tu correo</div>
              <form onSubmit={entrar} className="flex flex-col gap-4">
                <div>
                  <label htmlFor="acc-correo" className={etiqueta}>Correo</label>
                  <input id="acc-correo" type="email" autoComplete="email" required className={campo} value={correo} onChange={(e) => setCorreo(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="acc-clave" className={etiqueta}>Contraseña</label>
                  <input id="acc-clave" type="password" autoComplete="current-password" required className={campo} value={clave} onChange={(e) => setClave(e.target.value)} />
                </div>
                {error && <p role="alert" className="m-0 rounded-xl bg-rose-50 px-3 py-2.5 text-[0.88rem] font-semibold text-rose-700">{error}</p>}
                <button type="submit" className={`${btnPrimario} mt-1 w-full`} disabled={enviando || !correo || !clave}>{enviando ? 'Entrando…' : 'Iniciar sesión'}</button>
              </form>
            </>
          )}
          {textos.nota && <p className="mb-0 mt-6 border-t border-brand/10 pt-5 text-[0.85rem] leading-relaxed text-tinta-suave">{textos.nota}</p>}
        </section>
      </main>
    </div>
  );
}
