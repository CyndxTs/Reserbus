// Paginación de los listados de los paneles: ?limite=30&desde=0 (el client pide de a 30 y muestra de a 10).
// Sin ?limite el listado sale completo (lo usan los selectores de los formularios).
function paginacion(req, maximo = 100) {
  if (req.query.limite === undefined) return null;
  const limit = Math.min(Math.max(parseInt(req.query.limite, 10) || 30, 1), maximo);
  const offset = Math.max(parseInt(req.query.desde, 10) || 0, 0);
  return { limit, offset };
}
// Texto de búsqueda para LIKE (o null)
const busqueda = (q) => (q && String(q).trim() ? `%${String(q).trim().toLowerCase()}%` : null);
// SQL: " LIMIT n OFFSET m" o ""
const sqlPagina = (pg) => (pg ? ` LIMIT ${pg.limit} OFFSET ${pg.offset}` : '');
// Código visible de una ruta (RT-012): sirve para distinguir rutas con el mismo recorrido y buscarlas
const codigoRuta = (id) => `RT-${String(id).padStart(3, '0')}`;

module.exports = { paginacion, busqueda, sqlPagina, codigoRuta };
