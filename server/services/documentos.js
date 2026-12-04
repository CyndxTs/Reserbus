const { ErrorHttp } = require('../lib/errores');

const TIPOS = ['DNI', 'CE', 'PASAPORTE'];

// Mismas reglas que valida el front al reservar: DNI = 8 dígitos; CE y pasaporte = 6 a 20 letras/números
function validarDocumento(tipo, numero) {
  const t = String(tipo ?? '').trim().toUpperCase();
  const n = String(numero ?? '').trim();
  if (!TIPOS.includes(t)) throw new ErrorHttp(400, `tipo_documento debe ser ${TIPOS.join(', ')}.`);
  const ok = t === 'DNI' ? /^\d{8}$/.test(n) : /^[A-Za-z0-9]{6,20}$/.test(n);
  if (!ok) throw new ErrorHttp(400, t === 'DNI' ? 'El DNI tiene 8 dígitos.' : 'El número de documento debe tener entre 6 y 20 letras o números.');
  return { tipo_documento: t, numero_documento: n };
}

module.exports = { validarDocumento, TIPOS };
