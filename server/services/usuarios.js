const { sequelize, Trabajador, Administrador, Viajero, Empresa } = require('../models');
const { crearUsuarioConPerfil, enviarInvitacion } = require('../lib/supabase');
const { ErrorHttp, requerir } = require('../lib/errores');
const { camposTelefono } = require('../lib/telefono');
const { consultar, correoDe } = require('../lib/sql');
const { avisarEstadoCuenta } = require('./notificaciones');

const CORREO_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NOMBRE_RE = /^[\p{L}][\p{L}\s'.-]*$/u;
const limpiar = (s) => String(s ?? '').trim().replace(/\s+/g, ' ');

function datosPersona(body, { correoObligatorio = true } = {}) {
  requerir(body, ['nombres', 'apellidos', ...(correoObligatorio ? ['correo_electronico'] : [])]);
  const nombres = limpiar(body.nombres), apellidos = limpiar(body.apellidos);
  if (!NOMBRE_RE.test(nombres) || !NOMBRE_RE.test(apellidos)) throw new ErrorHttp(400, 'Nombres y apellidos solo pueden llevar letras.');
  const correo = body.correo_electronico ? limpiar(body.correo_electronico).toLowerCase() : null;
  if (correo && !CORREO_RE.test(correo)) throw new ErrorHttp(400, 'El correo no es válido.');
  return { nombres, apellidos, correo };
}

// Cuentas creadas por el administrador o la empresa: se crean sin contraseña y le llega un correo
// de invitación (Brevo) con un enlace para crearla. Devuelve { perfil, invitacion }.
async function conInvitacion({ correo, nombres, apellidos, rol, empresa }, crearPerfil) {
  const perfil = await crearUsuarioConPerfil({ correo, metadata: { nombres, apellidos } }, crearPerfil);
  let invitacion;
  try {
    invitacion = await enviarInvitacion({ correo, nombre: nombres, rol, empresa });
  } catch (e) {
    invitacion = { error: e.message };   // la cuenta ya existe: se puede reenviar la invitación
  }
  return { perfil, invitacion };
}

async function crearAdministrador(body) {
  const d = datosPersona(body);
  const tel = await camposTelefono(body);
  return conInvitacion({ ...d, rol: 'administrador' },
    (authId) => Administrador.create({ auth_id: authId, nombres: d.nombres, apellidos: d.apellidos, ...tel }));
}

// tipo ADMINISTRATIVO -> cuenta con invitación. tipo CHOFER -> sin cuenta (su correo es solo un dato).
async function crearTrabajador(idEmpresa, body) {
  const tipo = body.tipo === 'CHOFER' ? 'CHOFER' : 'ADMINISTRATIVO';
  const d = datosPersona(body, { correoObligatorio: tipo === 'ADMINISTRATIVO' });
  const tel = await camposTelefono(body);
  const empresa = await Empresa.findByPk(idEmpresa);
  if (!empresa) throw new ErrorHttp(404, 'Empresa no encontrada.');
  if (tipo === 'CHOFER') {
    const perfil = await Trabajador.create({
      id_empresa: idEmpresa, tipo, nombres: d.nombres, apellidos: d.apellidos, correo_electronico: d.correo, ...tel,
    });
    return { perfil, invitacion: null };
  }
  return conInvitacion({ ...d, rol: 'trabajador administrativo', empresa: empresa.nombre },
    (authId) => Trabajador.create({ auth_id: authId, id_empresa: idEmpresa, tipo, nombres: d.nombres, apellidos: d.apellidos, ...tel }));
}

async function crearViajero(body) {
  const d = datosPersona(body);
  const tel = await camposTelefono(body);
  return conInvitacion({ ...d, rol: 'viajero' },
    (authId) => Viajero.create({ auth_id: authId, nombres: d.nombres, apellidos: d.apellidos, ...tel }));
}

// ---------------------------------------------------------------------------
// Listado unificado para el administrador: ADMINISTRADOR | TRABAJADOR (administrativo o chofer) | VIAJERO
// ---------------------------------------------------------------------------
const TIPOS = { ADMINISTRADOR: Administrador, TRABAJADOR: Trabajador, VIAJERO: Viajero };

async function listarUsuarios({ tipo, q, estado, idEmpresa, limite = 50, pagina = 1 }) {
  const lim = Math.min(Math.max(Number(limite) || 50, 1), 200);
  const off = (Math.max(Number(pagina) || 1, 1) - 1) * lim;
  const filtros = {
    tipo: TIPOS[tipo] ? tipo : null,
    q: q ? `%${String(q).trim().toLowerCase()}%` : null,
    activo: estado === 'activos' ? true : estado === 'deshabilitados' ? false : null,
    empresa: idEmpresa ? Number(idEmpresa) : null,
  };
  const base = `
    SELECT 'ADMINISTRADOR' AS tipo, a.id, NULL AS subtipo, a.nombres, a.apellidos, u.email AS correo, a.activo,
           NULL::int AS id_empresa, NULL AS empresa, a.id_pais, a.telefono, (a.auth_id IS NOT NULL) AS tiene_cuenta,
           u.last_sign_in_at AS ultimo_acceso
      FROM reserbus.administrador a LEFT JOIN auth.users u ON u.id = a.auth_id
    UNION ALL
    SELECT 'TRABAJADOR', t.id, t.tipo::text, t.nombres, t.apellidos, COALESCE(u.email, t.correo_electronico), t.activo,
           t.id_empresa, e.nombre, t.id_pais, t.telefono, (t.auth_id IS NOT NULL), u.last_sign_in_at
      FROM reserbus.trabajador t JOIN reserbus.empresa e ON e.id = t.id_empresa LEFT JOIN auth.users u ON u.id = t.auth_id
    UNION ALL
    SELECT 'VIAJERO', v.id, NULL, v.nombres, v.apellidos, u.email, v.activo,
           NULL, NULL, v.id_pais, v.telefono, (v.auth_id IS NOT NULL), u.last_sign_in_at
      FROM reserbus.viajero v LEFT JOIN auth.users u ON u.id = v.auth_id
     WHERE v.eliminado_en IS NULL`;
  const where = `
     WHERE (CAST(:tipo AS text) IS NULL OR x.tipo = CAST(:tipo AS text))
       AND (CAST(:activo AS boolean) IS NULL OR x.activo = CAST(:activo AS boolean))
       AND (CAST(:empresa AS int) IS NULL OR x.id_empresa = CAST(:empresa AS int))
       AND (CAST(:q AS text) IS NULL OR lower(x.nombres || ' ' || COALESCE(x.apellidos, '') || ' ' || COALESCE(x.correo, '')) LIKE CAST(:q AS text))`;
  const [{ total }] = await consultar(`SELECT count(*)::int AS total FROM (${base}) x ${where}`, filtros);
  const filas = await consultar(
    `SELECT x.*, p.codigo_telefono FROM (${base}) x LEFT JOIN reserbus.pais p ON p.id = x.id_pais ${where}
      ORDER BY CASE x.tipo WHEN 'ADMINISTRADOR' THEN 0 WHEN 'TRABAJADOR' THEN 1 ELSE 2 END, x.empresa NULLS FIRST, x.subtipo DESC NULLS FIRST, x.apellidos, x.nombres
      LIMIT :lim OFFSET :off`, { ...filtros, lim, off });
  return { total, pagina: Math.max(Number(pagina) || 1, 1), limite: lim, usuarios: filas };
}

async function perfilDe(tipo, id) {
  const Modelo = TIPOS[tipo];
  if (!Modelo) throw new ErrorHttp(400, 'tipo debe ser ADMINISTRADOR, TRABAJADOR o VIAJERO.');
  const p = await Modelo.findByPk(id);
  if (!p || (tipo === 'VIAJERO' && p.eliminado_en)) throw new ErrorHttp(404, 'Usuario no encontrado.');
  return p;
}

// { activo, nombres, apellidos, id_pais, telefono }. Deshabilitar o reactivar avisa por correo.
async function editarUsuario(tipo, id, body, { authIdQuienEdita } = {}) {
  const p = await perfilDe(tipo, id);
  const cambios = {};
  if (body.nombres !== undefined) {
    const n = limpiar(body.nombres);
    if (!n || !NOMBRE_RE.test(n)) throw new ErrorHttp(400, 'Los nombres solo pueden llevar letras.');
    cambios.nombres = n;
  }
  if (body.apellidos !== undefined) {
    const a = limpiar(body.apellidos);
    if (a && !NOMBRE_RE.test(a)) throw new ErrorHttp(400, 'Los apellidos solo pueden llevar letras.');
    if (!a && tipo !== 'VIAJERO') throw new ErrorHttp(400, 'Los apellidos son obligatorios.');
    cambios.apellidos = a || null;
  }
  Object.assign(cambios, await camposTelefono(body));
  let cambioEstado = false;
  if (body.activo !== undefined && Boolean(body.activo) !== p.activo) {
    if (p.auth_id && p.auth_id === authIdQuienEdita) throw new ErrorHttp(400, 'No puedes deshabilitar tu propia cuenta.');
    cambios.activo = Boolean(body.activo);
    cambioEstado = true;
  }
  await p.update(cambios);
  if (cambioEstado) {
    const correo = p.auth_id ? await correoDe(p.auth_id) : null;
    avisarEstadoCuenta({ correo, nombre: p.nombres, activo: p.activo }).catch(() => {});
  }
  return p;
}

async function reenviarInvitacion(tipo, id) {
  const p = await perfilDe(tipo, id);
  if (!p.auth_id) throw new ErrorHttp(400, 'Este usuario no tiene cuenta de acceso (los choferes no entran a la web).');
  const correo = await correoDe(p.auth_id);
  let empresa = null;
  if (tipo === 'TRABAJADOR') empresa = (await Empresa.findByPk(p.id_empresa))?.nombre;
  const rol = tipo === 'ADMINISTRADOR' ? 'administrador' : tipo === 'TRABAJADOR' ? 'trabajador administrativo' : 'viajero';
  return enviarInvitacion({ correo, nombre: p.nombres, rol, empresa });
}

module.exports = {
  crearAdministrador, crearTrabajador, crearViajero, listarUsuarios, editarUsuario, reenviarInvitacion, datosPersona,
};
