const crypto = require('crypto');
const { Op } = require('sequelize');
const { Verificacion } = require('../models');
const { ErrorHttp } = require('../lib/errores');

// Códigos de 6 dígitos por correo. Se guarda solo su HMAC (no el código). Vence a los 10 min,
// admite 5 intentos y no se puede pedir otro antes de 60 s.
//   proposito: REGISTRO (cuenta aún no existe) | VERIFICACION (Google sin perfil) | CAMBIO_CORREO
const VIDA_MIN = 10;
const ESPERA_SEG = 60;
const MAX_INTENTOS = 5;

const secreto = () => process.env.VERIFICACION_SECRETO || process.env.SUPABASE_SECRET_KEY || 'reserbus-dev';
const normalizar = (correo) => String(correo ?? '').trim().toLowerCase();
const hash = (proposito, correo, codigo) =>
  crypto.createHmac('sha256', secreto()).update(`${proposito}|${correo}|${codigo}`).digest('hex');
const codigoNuevo = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0');
const iguales = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

// Crea un código nuevo (reemplaza al anterior). Devuelve el código en claro SOLO para enviarlo.
async function emitir({ proposito, correo, authId = null, datos = {} }) {
  const clave = normalizar(correo);
  const ultimo = await Verificacion.findOne({ where: { proposito, correo: clave }, order: [['creado_en', 'DESC']] });
  if (ultimo) {
    const falta = ESPERA_SEG - (Date.now() - new Date(ultimo.creado_en).getTime()) / 1000;
    if (falta > 0) {
      throw new ErrorHttp(429, `Espera ${Math.ceil(falta)} segundos para pedir otro código.`,
        { codigo: 'ESPERA', reintentar_en: Math.ceil(falta) });
    }
  }
  await Verificacion.destroy({ where: { [Op.or]: [{ proposito, correo: clave }, { vence_en: { [Op.lt]: new Date() } }] } });
  const codigo = codigoNuevo();
  const vence = new Date(Date.now() + VIDA_MIN * 60000);
  await Verificacion.create({ proposito, correo: clave, auth_id: authId, codigo_hash: hash(proposito, clave, codigo), datos, vence_en: vence });
  return { codigo, vence_en: vence, reenviar_en: new Date(Date.now() + ESPERA_SEG * 1000) };
}

// Si el envío falla, se descarta el código para que se pueda reintentar enseguida
const descartar = (proposito, correo) => Verificacion.destroy({ where: { proposito, correo: normalizar(correo) } });

// Comprueba el código SIN gastarlo: devuelve { datos, correo, consumir }. Quien lo usa llama a consumir()
// solo cuando lo que sigue (crear la cuenta, cambiar el correo) salió bien.
// Con authId y sin correo (CAMBIO_CORREO) busca el último código de esa cuenta.
async function validar({ proposito, correo, codigo, authId }) {
  if (!/^\d{6}$/.test(String(codigo ?? '').trim())) throw new ErrorHttp(400, 'El código tiene 6 dígitos.', { codigo: 'CODIGO_FORMATO' });
  const where = { proposito, ...(correo && { correo: normalizar(correo) }), ...(authId && { auth_id: authId }) };
  const v = await Verificacion.findOne({ where, order: [['creado_en', 'DESC']] });
  if (!v) throw new ErrorHttp(400, 'Primero pide un código.', { codigo: 'SIN_CODIGO' });
  if (new Date(v.vence_en) < new Date()) {
    await v.destroy();
    throw new ErrorHttp(400, 'El código venció. Pide uno nuevo.', { codigo: 'CODIGO_VENCIDO' });
  }
  if (v.intentos >= MAX_INTENTOS) throw new ErrorHttp(429, 'Demasiados intentos. Pide un código nuevo.', { codigo: 'DEMASIADOS_INTENTOS' });
  if (!iguales(v.codigo_hash, hash(proposito, v.correo, String(codigo).trim()))) {
    const previos = v.intentos;
    await v.increment('intentos');
    const quedan = Math.max(MAX_INTENTOS - previos - 1, 0);
    throw new ErrorHttp(400, quedan ? `Código incorrecto. Te quedan ${quedan} intento${quedan > 1 ? 's' : ''}.` : 'Código incorrecto. Pide un código nuevo.',
      { codigo: 'CODIGO_INCORRECTO', intentos_restantes: quedan });
  }
  return { datos: v.datos || {}, correo: v.correo, consumir: () => v.destroy() };
}

module.exports = { emitir, validar, descartar, VIDA_MIN, ESPERA_SEG };
