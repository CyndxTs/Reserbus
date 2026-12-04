const { createRemoteJWKSet, jwtVerify } = require('jose');
const { resolverPerfil } = require('../services/perfiles');
const { revisarSesion } = require('../services/sesiones');

// Valida el token de Supabase localmente con las llaves públicas (JWKS).
const JWKS = createRemoteJWKSet(new URL(process.env.SUPABASE_JWKS_URL));

async function leerToken(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: `${process.env.SUPABASE_URL}/auth/v1`,
      audience: 'authenticated',
    });
    if (!payload.sub) return null;
    return {
      id: payload.sub, email: payload.email, metadata: payload.user_metadata || {},
      sid: payload.session_id || null, iat: payload.iat, amr: payload.amr,
      proveedor: payload.app_metadata?.provider || null,
    };
  } catch (_) {
    return null;
  }
}

// Solo valida el token (sirve para /auth/verificacion, cuando el perfil aún no existe)
async function verificarToken(req, res, next) {
  const t = await leerToken(req);
  if (!t) return res.status(401).json({ error: 'No autenticado o token inválido.' });
  req.token = t;
  next();
}

// Token + perfil + sesión de trabajo. Deja req.auth = { id, email, rol, perfil, id_empresa, sesion }
// ADMIN y EMPRESA además deben tener su sesión de 8 h vigente (401 SESION_EXPIRADA si no).
async function requireAuth(req, res, next) {
  const t = await leerToken(req);
  if (!t) return res.status(401).json({ error: 'No autenticado o token inválido.' });
  const r = await resolverPerfil(t.id);
  if (!r) return res.status(403).json({ error: 'Falta confirmar el correo de la cuenta (POST /api/auth/verificacion/solicitar y /confirmar).', codigo: 'SIN_PERFIL' });
  if (r.habilitado === false) {
    return res.status(403).json({ error: 'Tu cuenta está deshabilitada. Escríbenos desde Contacto si crees que es un error.', codigo: 'DESHABILITADA' });
  }
  const sesion = await revisarSesion(t, r.rol);   // lanza 401 SESION_EXPIRADA (Express 5 lo envía al manejador)
  req.token = t;
  req.auth = { id: t.id, email: t.email, rol: r.rol, perfil: r.perfil, id_empresa: r.id_empresa, sesion };
  next();
}

const requireRol = (...roles) => (req, res, next) =>
  roles.includes(req.auth?.rol)
    ? next()
    : res.status(403).json({ error: 'No tienes permisos para esta acción.' });

module.exports = { verificarToken, requireAuth, requireRol };
