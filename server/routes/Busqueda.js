const express = require('express');
const router = express.Router();
const { Terminal } = require('../models');
const { ErrorHttp } = require('../lib/errores');
const { buscar } = require('../services/busqueda');

const ids = (v) => String(v || '').split(',').map(s => s.trim()).filter(Boolean).map(Number).filter(Number.isInteger);

// GET /api/busqueda?origen=<id_departamento>&destino=<id_departamento>&fecha=YYYY-MM-DD
//   Como redBus: se busca de departamento a departamento ("Arequipa -> Puno") usando todos sus terminales;
//   en los resultados se filtra por punto de embarque / de llegada (terminal).
//   opcionales: embarque=<id_terminal,...>  llegada=<id_terminal,...>  pasajeros=1  max_trasbordos=2
//               trasbordo_min=30  orden=llegada|precio|trasbordos  limite=40  servicios=<id,...> (genéricos)
// "fecha" es el día LOCAL de origen. Responde también los terminales de cada lado con cuántos resultados tiene
// cada uno (para los chips de filtro), calculados ANTES de filtrar por embarque/llegada.
router.get('/', async (req, res) => {
  const q = req.query;
  const [deO, deD] = [Number(q.origen), Number(q.destino)];
  if (!Number.isInteger(deO) || !Number.isInteger(deD)) throw new ErrorHttp(400, 'Indica el departamento de origen y de destino.');
  if (deO === deD) throw new ErrorHttp(400, 'El origen y el destino deben ser departamentos distintos.');
  const [tO, tD] = await Promise.all([
    Terminal.findAll({ where: { id_departamento: deO }, attributes: ['id', 'nombre'], order: [['nombre', 'ASC']] }),
    Terminal.findAll({ where: { id_departamento: deD }, attributes: ['id', 'nombre'], order: [['nombre', 'ASC']] }),
  ]);
  const todos = await buscar({
    origenes: tO.map(t => t.id),
    destinos: tD.map(t => t.id),
    fecha: q.fecha,
    pasajeros: Math.max(Number(q.pasajeros) || 1, 1),
    maxTrasbordos: q.max_trasbordos !== undefined ? Math.min(Number(q.max_trasbordos), 3) : 2,
    ...(q.trasbordo_min !== undefined && { trasbordoMin: Number(q.trasbordo_min) }),
    orden: q.orden,
    limite: 200,
    servicios: ids(q.servicios),
  });
  const cuenta = (lista, campo) => lista.map(t => ({ id: t.id, nombre: t.nombre, resultados: todos.filter(r => r[campo] === t.id).length }));
  const emb = ids(q.embarque), lle = ids(q.llegada);
  const resultados = todos
    .filter(r => (!emb.length || emb.includes(r.id_terminal_origen)) && (!lle.length || lle.includes(r.id_terminal_destino)))
    .slice(0, Math.min(Number(q.limite) || 40, 100));
  res.json({
    total: resultados.length,
    resultados,
    embarques: cuenta(tO, 'id_terminal_origen'),
    llegadas: cuenta(tD, 'id_terminal_destino'),
  });
});

module.exports = router;
