const { Pais } = require('../models');
const { ErrorHttp } = require('./errores');

// Valida un teléfono SIN código de país contra el país elegido (el código sale de pais.codigo_telefono).
// Devuelve { id_pais, telefono } normalizados (Perú: 9 dígitos que empiezan con 9; otros países: 6 a 12 dígitos).
// El teléfono es un dato opcional de contacto (no se verifica por SMS).
async function validarTelefono(idPais, telefono) {
  if (!idPais) throw new ErrorHttp(400, 'Elige el país del teléfono.');
  const pais = await Pais.findByPk(idPais);
  if (!pais) throw new ErrorHttp(400, 'El país del teléfono no existe.');
  const tel = String(telefono ?? '').replace(/[\s-]/g, '');
  const valido = /^\d{6,12}$/.test(tel) && (pais.codigo_telefono !== '51' || /^9\d{8}$/.test(tel));
  if (!valido) throw new ErrorHttp(400, 'El número ingresado tiene un formato inválido.');
  return { pais, id_pais: pais.id, telefono: tel };
}

// Campos de teléfono al crear/editar: { id_pais, telefono } | { telefono: null } (quitarlo) | {} (no tocar)
async function camposTelefono(body = {}) {
  if (body.telefono === undefined) return {};
  if (body.telefono === null || body.telefono === '') return { telefono: null };
  const { id_pais, telefono } = await validarTelefono(body.id_pais, body.telefono);
  return { id_pais, telefono };
}

module.exports = { validarTelefono, camposTelefono };
