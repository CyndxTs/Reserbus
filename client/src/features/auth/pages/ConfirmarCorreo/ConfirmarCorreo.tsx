import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Copy, MailCheck } from 'lucide-react';
import Pagina from '../../../../components/layout/Pagina';
import Aviso from '../../../../components/ui/Aviso';
import Cargando from '../../../../components/ui/Cargando';
import CodigoInput from '../../components/CodigoInput';
import { useClient } from '../../ClientContext';
import { consumirDestino } from '../../utils/DestinoUtil';
import { btnPrimario, btnTexto, titulo } from '../../../../lib/estilos';

const segundosHasta = (iso?: string) => (iso ? Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 1000)) : 0);

// Ruta: /confirmar-correo. El server envía un código de 6 dígitos al correo; al confirmarlo se crea la cuenta
// (o el perfil, si entró con Google) y la persona vuelve a la pantalla donde estaba, ya con la sesión iniciada.
function ConfirmarCorreo() {
  const navigate = useNavigate();
  const { pendingVerification, lastCodeSent, loading, client, resendCode, confirmEmail, cancelVerification } = useClient();
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [espera, setEspera] = useState(() => segundosHasta(lastCodeSent?.reenviar_en));
  const [aviso, setAviso] = useState<string | null>(null);
  const pidioInicial = useRef(false);

  const reenviar = useCallback(async (silencioso = false) => {
    setError(null); setAviso(null);
    const r = await resendCode();
    if (r.ok) { setEspera(segundosHasta(r.envio.reenviar_en)); if (!silencioso) setAviso('Te enviamos un código nuevo.'); }
    else if (r.reintentarEn) { setEspera(r.reintentarEn); if (!silencioso) setAviso('Ya te enviamos un código hace un momento. Revisa tu correo.'); }
    else setError(r.error);
  }, [resendCode]);

  // Google ya no pasa por aquí: completa sus datos en /completar-perfil (sin código)
  useEffect(() => {
    if (pendingVerification?.modo === 'google' && !pidioInicial.current) { pidioInicial.current = true; navigate('/completar-perfil', { replace: true }); }
  }, [pendingVerification?.modo, navigate]);

  // Contador para volver a pedir el código
  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  const confirmar = async (valor = codigo) => {
    if (valor.length !== 6 || enviando) return;
    setEnviando(true); setError(null);
    const r = await confirmEmail(valor);
    if (r.ok) navigate(consumirDestino() ?? '/', { replace: true });
    else { setError(r.error); setCodigo(''); setEnviando(false); }
  };

  if (loading) return <Pagina ancho="max-w-[560px]"><Cargando /></Pagina>;
  // Nada pendiente: si ya tiene sesión vuelve a lo suyo; si no, al inicio
  if (!pendingVerification) return <Navigate to={client ? (consumirDestino() ?? '/') : '/'} replace />;

  const dev = lastCodeSent?.codigo_dev;
  return (
    <Pagina ancho="max-w-[560px]">
      <div className="py-12">
        <div className="vidrio rounded-[2rem] p-6 text-center sm:p-10">
          <span className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand text-white shadow-brillo"><MailCheck className="h-8 w-8" /></span>
          <h1 className={`${titulo} mb-3 text-[clamp(1.5rem,4vw,2rem)]`}>Confirma tu correo</h1>
          <p className="mb-8 text-[1.02rem] leading-relaxed text-tinta-suave">
            Enviamos un código de 6 dígitos a <strong className="break-all text-tinta">{pendingVerification.correo}</strong>.
            {pendingVerification.modo === 'registro' ? '' : ' Lo necesitamos para terminar de activar tu cuenta.'}
          </p>

          <CodigoInput value={codigo} onChange={(v) => { setCodigo(v); setError(null); }} onComplete={confirmar} disabled={enviando} invalido={!!error} autoFocus />

          <div className="mt-5 min-h-12 text-left">
            {error && <Aviso tipo="error">{error}</Aviso>}
            {!error && aviso && <Aviso tipo="ok">{aviso}</Aviso>}
            {dev && (
              <div className="mt-3">
                <Aviso tipo="alerta">
                  <span>Modo desarrollo (el server no tiene SMTP configurado): tu código es <strong className="font-display tracking-widest">{dev}</strong>.{' '}
                    <button type="button" className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 font-bold text-tinta underline" onClick={() => { setCodigo(dev); setError(null); }}><Copy className="h-3.5 w-3.5" /> Usar</button>
                  </span>
                </Aviso>
              </div>
            )}
          </div>

          <button type="button" className={`${btnPrimario} mt-4 w-full`} disabled={codigo.length !== 6 || enviando} onClick={() => confirmar()}>
            {enviando ? 'Confirmando…' : 'Confirmar correo'}
          </button>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[0.92rem] text-tinta-suave">
            <span>¿No te llegó?{' '}
              <button type="button" className={btnTexto} disabled={espera > 0} onClick={() => reenviar()} style={espera > 0 ? { opacity: 0.5, cursor: 'not-allowed' } : undefined}>
                {espera > 0 ? `Reenviar en ${espera} s` : 'Reenviar código'}
              </button>
            </span>
            <button type="button" className={btnTexto} onClick={async () => { await cancelVerification(); navigate('/', { replace: true }); }}>
              {pendingVerification.modo === 'registro' ? 'Usar otro correo' : 'Cancelar'}
            </button>
          </div>
          <p className="mt-6 text-[0.8rem] text-tinta-suave">El código vence en 10 minutos. Revisa también la carpeta de spam.</p>
        </div>
      </div>
    </Pagina>
  );
}

export default ConfirmarCorreo;
