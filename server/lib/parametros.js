const { consultar } = require('./sql');

// Parámetros de la plataforma (tabla reserbus.parametro). Esta lista es la única fuente: define la sección,
// el texto que ve el administrador, el rango permitido y el valor por defecto.
const DEFINICION = [
  { seccion: 'Reservas', clave: 'hold_minutos', titulo: 'Minutos que se guarda un asiento', descripcion: 'Tiempo para confirmar la reserva antes de que los asientos se liberen.', tipo: 'numero', min: 5, max: 20, paso: 1, unidad: 'min', defecto: 10 },
  { seccion: 'Reservas', clave: 'max_pasajeros', titulo: 'Pasajeros por reserva', descripcion: 'Cuántas personas puede llevar una misma reserva.', tipo: 'numero', min: 3, max: 10, paso: 1, unidad: 'pasajeros', defecto: 5 },
  { seccion: 'Reservas', clave: 'cancelar_horas_antes', titulo: 'Cancelar hasta', descripcion: 'Una reserva confirmada se puede cancelar hasta estas horas antes de la salida.', tipo: 'numero', min: 1, max: 12, paso: 1, unidad: 'h antes', defecto: 8 },
  { seccion: 'Reservas', clave: 'cierre_venta_min', titulo: 'Cierre de venta', descripcion: 'Un bus deja de venderse estos minutos antes de salir.', tipo: 'numero', min: 15, max: 120, paso: 5, unidad: 'min antes', defecto: 30 },
  { seccion: 'Trasbordos', clave: 'trasbordo_min_min', titulo: 'Espera mínima', descripcion: 'Tiempo mínimo entre la llegada de un bus y la salida del siguiente.', tipo: 'numero', min: 15, max: 120, paso: 5, unidad: 'min', defecto: 30 },
  { seccion: 'Trasbordos', clave: 'trasbordo_max_horas', titulo: 'Espera máxima', descripcion: 'Conexiones con más espera no aparecen en la búsqueda.', tipo: 'numero', min: 1, max: 12, paso: 1, unidad: 'h', defecto: 3 },
  { seccion: 'Empresas', clave: 'plan_dias_venta', titulo: 'Días a la venta al crear un plan', descripcion: 'Valor que viene marcado al crear un plan o generar salidas.', tipo: 'numero', min: 30, max: 180, paso: 10, unidad: 'días', defecto: 60 },
  { seccion: 'Sistema', clave: 'health_check', titulo: 'Revisar la conexión al abrir la app', descripcion: 'Muestra la tarea «Conexión con el servidor» y espera a que el servidor y la base de datos respondan antes de cargar datos.', tipo: 'si_no', defecto: true },
  { seccion: 'Sistema', clave: 'tareas_paralelo', titulo: 'Tareas a la vez por persona', descripcion: 'Las demás esperan en cola hasta que se libere un espacio.', tipo: 'numero', min: 3, max: 10, paso: 1, unidad: 'tareas', defecto: 5 },
];
const PORCLAVE = Object.fromEntries(DEFINICION.map((d) => [d.clave, d]));

// Caché corto: se leen en cada búsqueda o reserva y casi nunca cambian
let cache = null;
const TTL = 15000;

async function leerParametros() {
  if (cache && cache.hasta > Date.now()) return cache.valores;
  const filas = await consultar('SELECT clave, valor FROM reserbus.parametro');
  const valores = Object.fromEntries(DEFINICION.map((d) => [d.clave, d.defecto]));
  filas.forEach((f) => { if (f.clave in valores) valores[f.clave] = normalizar(PORCLAVE[f.clave], f.valor) ?? valores[f.clave]; });
  cache = { valores, hasta: Date.now() + TTL };
  return valores;
}
const olvidarParametros = () => { cache = null; };

// Valor válido para la definición o null
function normalizar(d, v) {
  if (d.tipo === 'si_no') return typeof v === 'boolean' ? v : null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < d.min || n > d.max) return null;
  return Math.round(n);
}

module.exports = { DEFINICION, PORCLAVE, leerParametros, olvidarParametros, normalizar };
