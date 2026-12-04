const { AsyncLocalStorage } = require('async_hooks');

// En Vercel NODE_ENV puede no estar definido en tiempo de ejecución, pero VERCEL siempre lo está.
const enProduccion = () => process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

// Guarda el Origin de cada petición para armar enlaces de correo que apunten al client real
// (por ejemplo https://reserbus.vercel.app) y no a localhost.
const peticion = new AsyncLocalStorage();
const origenesPermitidos = () => (process.env.CLIENT_ORIGINS || '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
const esLocal = (u) => /localhost|127\.0\.0\.1/.test(u || '');

// URL pública del client para los enlaces de los correos (invitación, crear contraseña):
// 1) CLIENT_URL (si en producción apunta a localhost se ignora), 2) el Origin de la petición si es un
// origen permitido, 3) el primer CLIENT_ORIGINS, 4) el dominio de producción de Vercel, 5) localhost.
function urlCliente() {
  const limpiar = (u) => String(u).trim().replace(/\/$/, '');
  const prod = enProduccion();
  const fijo = process.env.CLIENT_URL && limpiar(process.env.CLIENT_URL);
  if (fijo && !(prod && esLocal(fijo))) return fijo;
  const origen = peticion.getStore()?.origen && limpiar(peticion.getStore().origen);
  const permitidos = origenesPermitidos();
  if (origen && (permitidos.includes(origen) || (!prod && esLocal(origen)))) return origen;
  const primero = permitidos.find((o) => !(prod && esLocal(o)));
  if (primero) return primero;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return 'http://localhost:3000';
}

const conPeticion = (req, res, next) => peticion.run({ origen: req.headers.origin || null }, next);

module.exports = { enProduccion, urlCliente, conPeticion };
