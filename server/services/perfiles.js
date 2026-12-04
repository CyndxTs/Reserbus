const { Administrador, Trabajador, Viajero, Empresa, Pais } = require('../models');

// Deduce el rol desde las tablas de perfil (auth_id es UNIQUE en cada una):
//   administrador -> ADMIN | trabajador ADMINISTRATIVO -> EMPRESA | viajero -> VIAJERO
// Los choferes no tienen cuenta de acceso (auth_id NULL), por eso nunca aparecen aquí.
// Devuelve null si el usuario de Auth todavía no tiene perfil (cuenta de Google sin confirmar el correo).
async function resolverPerfil(authId) {
  const [adm, trab, via] = await Promise.all([
    Administrador.findOne({ where: { auth_id: authId }, include: [{ model: Pais }] }),
    Trabajador.findOne({ where: { auth_id: authId }, include: [{ model: Empresa }, { model: Pais }] }),
    Viajero.findOne({ where: { auth_id: authId }, include: [{ model: Pais }] }),
  ]);
  if (adm) return { rol: 'ADMIN', perfil: adm, habilitado: adm.activo };
  if (trab) {
    return {
      rol: 'EMPRESA',
      perfil: trab,
      id_empresa: trab.id_empresa,
      habilitado: trab.activo && trab.Empresa.activa,
    };
  }
  if (via) return { rol: 'VIAJERO', perfil: via, habilitado: via.activo };
  return null;
}

// Un viajero está completo cuando tiene apellidos y documento (los pide /completar-perfil)
const perfilCompleto = (p) => !!(p && p.nombres && p.apellidos && p.numero_documento);

// Nombres para el perfil de viajero a partir de lo que trae el token de Google.
// Supabase suele entregar solo el nombre completo (full_name / name): en ese caso va completo en `nombres`
// y `apellidos` queda null (se completa en Mi cuenta). Si Google manda given_name/family_name, se usan.
function nombresDesdeToken(meta = {}, email = '') {
  const nombre = String(meta.given_name || '').trim();
  const apellido = String(meta.family_name || '').trim();
  const completo = String(meta.full_name || meta.name || '').trim();
  if (nombre || apellido) return { nombres: nombre || completo || email.split('@')[0], apellidos: apellido || null };
  if (completo) return { nombres: completo, apellidos: null };
  return { nombres: email.split('@')[0] || 'Viajero', apellidos: null };
}

module.exports = { perfilCompleto, resolverPerfil, nombresDesdeToken };
