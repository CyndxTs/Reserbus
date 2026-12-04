const { sequelize } = require('../models');
const { QueryTypes } = require('sequelize');

// SELECT crudo -> arreglo de filas. Parámetros nombrados con :nombre
const consultar = (sql, replacements = {}, transaction) =>
  sequelize.query(sql, { replacements, type: QueryTypes.SELECT, transaction });

// Marca como EXPIRADO los viajes PENDIENTE vencidos (el trigger libera sus asientos) y avisa por correo
// a cada viajero. Llamarla antes de consultar disponibilidad o reservar. Devuelve los ids expirados.
const expirarViajes = async () => {
  const filas = await consultar('SELECT reserbus.expirar_viajes() AS id');
  const ids = filas.map(f => f.id);
  if (ids.length) {
    const { avisarCancelacion } = require('../services/notificaciones');
    ids.forEach(id => { avisarCancelacion(id, 'EXPIRADO').catch(() => {}); });
  }
  return ids;
};

// Correo de la cuenta de Supabase Auth (no se guarda en las tablas del proyecto)
async function correoDe(authId) {
  if (!authId) return null;
  const [u] = await consultar('SELECT email FROM auth.users WHERE id = :id', { id: authId });
  return u?.email || null;
}

// Varios a la vez: Map authId -> correo
async function correosDe(authIds) {
  const ids = [...new Set(authIds.filter(Boolean))];
  if (!ids.length) return new Map();
  const filas = await consultar('SELECT id::text AS id, email FROM auth.users WHERE id IN (:ids)', { ids });
  return new Map(filas.map(f => [f.id, f.email]));
}

module.exports = { consultar, expirarViajes, correoDe, correosDe };
