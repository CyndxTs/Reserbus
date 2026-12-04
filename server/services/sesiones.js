const { consultar } = require('../lib/sql');
const { ErrorHttp } = require('../lib/errores');

// Sesiones de trabajo de 8 horas para ADMIN y EMPRESA (tabla reserbus.sesion).
// La clave es el claim "session_id" del JWT de Supabase: se mantiene igual aunque el access token se
// renueve cada hora, así que las 8 horas cuentan desde que la persona inició sesión, no desde el último token.
const HORAS = Number(process.env.SESION_HORAS) || 8;
const ROLES_CON_SESION = ['ADMIN', 'EMPRESA'];

const expirada = (mensaje = 'Tu sesión de trabajo terminó. Vuelve a iniciar sesión.') =>
  new ErrorHttp(401, mensaje, { codigo: 'SESION_EXPIRADA' });

// Inicio real de la sesión: el claim amr de Supabase trae la hora del login (segundos unix).
function inicioDesdeToken(t) {
  const marcas = (t.amr || []).map((a) => Number(a.timestamp)).filter((n) => n > 0);
  const ts = marcas.length ? Math.min(...marcas) : t.iat;
  const d = ts ? new Date(ts * 1000) : new Date();
  return d > new Date() ? new Date() : d;
}

// Registra la sesión la primera vez que se usa y la valida después. Devuelve { id, expira_en }.
async function revisarSesion(t, rol) {
  if (!ROLES_CON_SESION.includes(rol)) return null;
  const id = t.sid || `sub:${t.id}:${t.iat}`;
  const inicio = inicioDesdeToken(t);
  const [s] = await consultar(
    `INSERT INTO reserbus.sesion (id, auth_id, rol, iniciada_en, expira_en)
     VALUES (:id, :auth, :rol, CAST(:inicio AS timestamptz), CAST(:inicio AS timestamptz) + make_interval(hours => CAST(:horas AS int)))
     ON CONFLICT (id) DO UPDATE SET ultimo_uso = now()
     RETURNING id, auth_id::text AS auth_id, iniciada_en, expira_en, cerrada_en`,
    { id, auth: t.id, rol, inicio: inicio.toISOString(), horas: HORAS }
  );
  if (s.auth_id !== t.id) throw expirada();
  if (s.cerrada_en) throw expirada('Cerraste esta sesión. Vuelve a iniciar sesión.');
  if (new Date(s.expira_en) <= new Date()) throw expirada();
  return { id: s.id, iniciada_en: s.iniciada_en, expira_en: s.expira_en };
}

async function cerrarSesion(t) {
  const id = t.sid || `sub:${t.id}:${t.iat}`;
  await consultar(`UPDATE reserbus.sesion SET cerrada_en = now() WHERE id = :id AND auth_id = CAST(:auth AS uuid) AND cerrada_en IS NULL`, { id, auth: t.id });
  // limpieza: sesiones de hace más de 7 días
  await consultar(`DELETE FROM reserbus.sesion WHERE expira_en < now() - interval '7 days'`);
}

module.exports = { revisarSesion, cerrarSesion, HORAS, ROLES_CON_SESION };
