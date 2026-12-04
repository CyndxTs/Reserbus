const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');
const { ErrorHttp } = require('./errores');
const { enviarCorreo, urlCliente, modoSimulado } = require('./correo');
const { correoInvitacion, correoRecuperar } = require('./plantillasCorreo');

// Cliente con la SECRET key: salta RLS y puede administrar usuarios.
// Solo se usa en el server. Nunca exponerlo al front.
const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

const errorAuth = (error) => { const e = new Error(error.message); e.code = error.code; return e; };

// Crea un usuario en Supabase Auth ya confirmado. Sin contraseña -> se pone una aleatoria que nadie conoce
// (la persona crea la suya con el enlace de la invitación). Devuelve su UUID (= auth_id de los perfiles).
async function crearUsuarioAuth({ correo, contrasenia, metadata }) {
  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email: correo,
    password: contrasenia || crypto.randomBytes(24).toString('base64url'),
    email_confirm: true,
    user_metadata: metadata || {},
  });
  if (error) throw errorAuth(error);
  return data.user.id;
}

async function borrarUsuarioAuth(authId) {
  try { await supabaseAdmin.auth.admin.deleteUser(authId); } catch (_) { /* best effort */ }
}

// Auth primero, perfil después (hay FK a auth.users). Si el perfil falla, se borra el usuario de Auth.
async function crearUsuarioConPerfil({ correo, contrasenia, metadata }, crearPerfil) {
  const authId = await crearUsuarioAuth({ correo, contrasenia, metadata });
  try {
    return await crearPerfil(authId);
  } catch (err) {
    await borrarUsuarioAuth(authId);
    throw err;
  }
}

// Enlace propio (no el de Supabase) para crear/restablecer la contraseña: /crear-contrasena?token_hash=...
// El client lo canjea con supabase.auth.verifyOtp({ token_hash, type: 'recovery' }) y luego updateUser({ password }).
async function enlaceContrasenia(correo, motivo) {
  const { data, error } = await supabaseAdmin.auth.admin.generateLink({ type: 'recovery', email: correo });
  if (error) throw errorAuth(error);
  const q = new URLSearchParams({ token_hash: data.properties.hashed_token, type: 'recovery', motivo });
  return `${urlCliente()}/crear-contrasena?${q.toString()}`;
}

// Correo de invitación (Brevo) con el enlace para crear la contraseña
async function enviarInvitacion({ correo, nombre, rol, empresa }) {
  const url = await enlaceContrasenia(correo, 'invitacion');
  const { html, texto } = correoInvitacion({ nombre, rol, empresa, url });
  const envio = await enviarCorreo({ para: correo, nombre, asunto: 'Crea tu contraseña de Reserbus', texto, html });
  // Solo en local y sin Brevo: el enlace se devuelve para poder probar sin correo real
  return { ...envio, ...(envio.simulado && modoSimulado() && { enlace_dev: url }) };
}

// "Olvidé mi contraseña" por Brevo. Si el correo no existe no se avisa (no se revela quién tiene cuenta).
async function enviarRecuperacion(correo) {
  let url;
  try { url = await enlaceContrasenia(correo, 'recuperar'); } catch (_) { return { simulado: false }; }
  const { html, texto } = correoRecuperar({ url });
  const envio = await enviarCorreo({ para: correo, asunto: 'Crea una nueva contraseña de Reserbus', texto, html });
  return { ...envio, ...(envio.simulado && modoSimulado() && { enlace_dev: url }) };
}

async function cambiarCorreoAuth(authId, correo) {
  const { error } = await supabaseAdmin.auth.admin.updateUserById(authId, { email: correo, email_confirm: true });
  if (error) {
    if (error.code === 'email_exists') throw new ErrorHttp(409, 'Ese correo ya está registrado en otra cuenta.');
    throw errorAuth(error);
  }
}

module.exports = {
  supabaseAdmin, crearUsuarioAuth, borrarUsuarioAuth, crearUsuarioConPerfil,
  enviarInvitacion, enviarRecuperacion, cambiarCorreoAuth,
};
