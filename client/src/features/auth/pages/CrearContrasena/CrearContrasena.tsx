import { FormEvent, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import Pagina from '../../../../components/layout/Pagina';
import Aviso from '../../../../components/ui/Aviso';
import Cargando from '../../../../components/ui/Cargando';
import { supabase } from '../../../../lib/supabase';
import { useClient } from '../../ClientContext';
import { btnPrimario, campo, etiqueta, titulo } from '../../../../lib/estilos';

// Ruta: /crear-contrasena?token_hash=...&type=recovery&motivo=invitacion|recuperar
// Destino del enlace que llega por correo (Brevo): invitación a una cuenta nueva u "olvidé mi contraseña".
// Se canjea el token por una sesión y la persona define su contraseña; luego entra a su panel.
export default function CrearContrasena() {
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const { clientType, updatePassword, refreshProfile } = useClient();
  const motivo = sp.get('motivo') === 'invitacion' ? 'invitacion' : 'recuperar';
  const [estado, setEstado] = useState<'verificando' | 'listo' | 'invalido' | 'hecho'>('verificando');
  const [pass, setPass] = useState('');
  const [pass2, setPass2] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const hecho = useRef(false);

  useEffect(() => {
    if (hecho.current) return;
    hecho.current = true;
    const token_hash = sp.get('token_hash');
    if (!token_hash) { setEstado('invalido'); return; }
    supabase.auth.verifyOtp({ token_hash, type: 'recovery' })
      .then(({ error: e }) => setEstado(e ? 'invalido' : 'listo'))
      .catch(() => setEstado('invalido'));
  }, [sp]);

  const destino = clientType === 'EMPRESA' ? '/empresa' : clientType === 'ADMINISTRADOR' ? '/admin' : '/';
  const valido = pass.length >= 6 && pass === pass2;

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!valido) return;
    setEnviando(true); setError(null);
    const r = await updatePassword(pass);
    if (!r.ok) { setError(r.error ?? 'No se pudo guardar la contraseña.'); setEnviando(false); return; }
    await refreshProfile();
    setEstado('hecho');
    setTimeout(() => navigate(destino, { replace: true }), 1200);
  };

  return (
    <Pagina ancho="max-w-[520px]" pie={false}>
      <div className="py-14">
        <div className="vidrio rounded-[2rem] p-7 sm:p-10">
          <span className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-white shadow-brillo"><KeyRound className="h-7 w-7" /></span>
          {estado === 'verificando' && <Cargando texto="Verificando el enlace…" />}
          {estado === 'invalido' && (
            <>
              <h1 className={`${titulo} mb-3 text-[1.6rem]`}>El enlace venció o ya se usó</h1>
              <p className="mb-6 text-tinta-suave">{motivo === 'invitacion' ? 'Pide a quien te invitó que te reenvíe el correo.' : 'Pide uno nuevo desde «¿Olvidaste tu contraseña?» al iniciar sesión.'}</p>
              <button className={btnPrimario} onClick={() => navigate('/')}>Ir al inicio</button>
            </>
          )}
          {estado === 'listo' && (
            <form onSubmit={guardar} className="flex flex-col gap-4">
              <h1 className={`${titulo} text-[1.6rem]`}>{motivo === 'invitacion' ? 'Crea tu contraseña' : 'Crea una nueva contraseña'}</h1>
              <p className="-mt-2 text-tinta-suave">{motivo === 'invitacion' ? 'Es lo último para activar tu cuenta de Reserbus.' : 'Úsala desde ahora para iniciar sesión con tu correo.'}</p>
              <div>
                <label htmlFor="pass" className={etiqueta}>Contraseña</label>
                <input id="pass" type="password" autoComplete="new-password" className={campo} value={pass} onChange={(e) => setPass(e.target.value)} />
                <p className="mt-1 text-[0.8rem] text-tinta-suave">Al menos 6 caracteres.</p>
              </div>
              <div>
                <label htmlFor="pass2" className={etiqueta}>Repite la contraseña</label>
                <input id="pass2" type="password" autoComplete="new-password" className={campo} value={pass2} onChange={(e) => setPass2(e.target.value)} />
                {pass2 && pass !== pass2 && <p className="mt-1 text-[0.8rem] font-semibold text-rose-600">No coinciden.</p>}
              </div>
              {error && <Aviso tipo="error">{error}</Aviso>}
              <button type="submit" className={btnPrimario} disabled={!valido || enviando}>{enviando ? 'Guardando…' : 'Guardar contraseña'}</button>
            </form>
          )}
          {estado === 'hecho' && (
            <>
              <h1 className={`${titulo} mb-3 text-[1.6rem]`}>Listo</h1>
              <Aviso tipo="ok">Guardamos tu contraseña. Te llevamos a tu cuenta…</Aviso>
            </>
          )}
        </div>
      </div>
    </Pagina>
  );
}
