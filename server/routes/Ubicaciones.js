const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { paginacion, busqueda, sqlPagina, codigoRuta } = require('../lib/paginacion');
const { Pais, Departamento, Terminal } = require('../models');
const { requireAuth, requireRol } = require('../middleware/auth');
const { ErrorHttp, requerir } = require('../lib/errores');
const { consultar } = require('../lib/sql');

// Montado en /api: /paises, /departamentos, /terminales, /tramos. Lecturas públicas.
// País -> departamento -> terminal. La dirección exacta (calle, distrito, provincia) es texto del terminal.
// Países, departamentos y terminales los gestiona el ADMIN; los tramos (globales, compartidos entre
// empresas para poder hacer conexiones) los pueden crear el ADMIN y las empresas.

const limpiar = (s) => String(s ?? '').trim().replace(/\s+/g, ' ');

router.get('/paises', async (req, res) => {
  const q = String(req.query.q || '').trim();
  res.json(await Pais.findAll({ where: q ? { nombre: { [Op.iLike]: `%${q}%` } } : {}, order: [['nombre', 'ASC']], ...(paginacion(req) || {}) }));
});
router.post('/paises', requireAuth, requireRol('ADMIN'), async (req, res) => {
  requerir(req.body, ['nombre', 'desfase_utc_min', 'codigo_telefono']);   // codigo_telefono sin "+" (Perú = 51)
  res.status(201).json(await Pais.create({ nombre: limpiar(req.body.nombre), desfase_utc_min: req.body.desfase_utc_min, codigo_telefono: String(req.body.codigo_telefono).replace(/\D/g, '') }));
});
router.put('/paises/:id', requireAuth, requireRol('ADMIN'), async (req, res) => {
  const p = await Pais.findByPk(req.params.id);
  if (!p) throw new ErrorHttp(404, 'País no encontrado.');
  const { nombre, desfase_utc_min, codigo_telefono } = req.body || {};
  await p.update({
    ...(nombre !== undefined && { nombre: limpiar(nombre) }),
    ...(desfase_utc_min !== undefined && { desfase_utc_min }),
    ...(codigo_telefono !== undefined && { codigo_telefono: String(codigo_telefono).replace(/\D/g, '') }),
  });
  res.json(p);
});

// Departamentos con su número de terminales (para el buscador y el catálogo)
router.get('/departamentos', async (req, res) => {
  res.json(await consultar(
    `SELECT d.id, d.id_pais, d.nombre, count(t.id)::int AS terminales
       FROM reserbus.departamento d LEFT JOIN reserbus.terminal t ON t.id_departamento = d.id
      WHERE (CAST(:pais AS int) IS NULL OR d.id_pais = CAST(:pais AS int))
      GROUP BY d.id ORDER BY d.nombre`, { pais: req.query.id_pais || null }));
});
router.post('/departamentos', requireAuth, requireRol('ADMIN'), async (req, res) => {
  requerir(req.body, ['id_pais', 'nombre']);
  res.status(201).json(await Departamento.create({ id_pais: req.body.id_pais, nombre: limpiar(req.body.nombre) }));
});
router.put('/departamentos/:id', requireAuth, requireRol('ADMIN'), async (req, res) => {
  const d = await Departamento.findByPk(req.params.id);
  if (!d) throw new ErrorHttp(404, 'Departamento no encontrado.');
  if (req.body?.nombre !== undefined) await d.update({ nombre: limpiar(req.body.nombre) });
  res.json(d);
});

// ?id_departamento= para "terminales de Arequipa"
router.get('/terminales', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const where = {
    ...(req.query.id_departamento && { id_departamento: req.query.id_departamento }),
    ...(q && { [Op.or]: [{ nombre: { [Op.iLike]: `%${q}%` } }, { direccion: { [Op.iLike]: `%${q}%` } }] }),
  };
  res.json(await Terminal.findAll({ where, include: [{ model: Departamento }], order: [['nombre', 'ASC']], ...(paginacion(req) || {}) }));
});
router.post('/terminales', requireAuth, requireRol('ADMIN'), async (req, res) => {
  requerir(req.body, ['id_departamento', 'nombre', 'direccion']);
  const t = await Terminal.create({ id_departamento: req.body.id_departamento, nombre: limpiar(req.body.nombre), direccion: limpiar(req.body.direccion) });
  res.status(201).json(await Terminal.findByPk(t.id, { include: [{ model: Departamento }] }));
});
router.put('/terminales/:id', requireAuth, requireRol('ADMIN'), async (req, res) => {
  const t = await Terminal.findByPk(req.params.id);
  if (!t) throw new ErrorHttp(404, 'Terminal no encontrado.');
  const { nombre, direccion, id_departamento } = req.body || {};
  await t.update({
    ...(nombre !== undefined && { nombre: limpiar(nombre) }),
    ...(direccion !== undefined && { direccion: limpiar(direccion) }),
    ...(id_departamento !== undefined && { id_departamento }),
  });
  res.json(await Terminal.findByPk(t.id, { include: [{ model: Departamento }] }));
});

// ?id_terminal_origen= ; ?q= busca por nombre de terminal. Incluye cuántas rutas usan cada tramo.
router.get('/tramos', async (req, res) => {
  res.json(await consultar(
    `SELECT tr.id, tr.id_terminal_origen, tr.id_terminal_destino,
            o.nombre AS origen, de.nombre AS destino, dpo.nombre AS departamento_origen, dpd.nombre AS departamento_destino,
            (SELECT count(*)::int FROM reserbus.ruta_has_tramo rt WHERE rt.id_tramo = tr.id) AS rutas
       FROM reserbus.tramo tr
       JOIN reserbus.terminal o ON o.id = tr.id_terminal_origen
       JOIN reserbus.terminal de ON de.id = tr.id_terminal_destino
       JOIN reserbus.departamento dpo ON dpo.id = o.id_departamento
       JOIN reserbus.departamento dpd ON dpd.id = de.id_departamento
      WHERE (CAST(:origen AS int) IS NULL OR tr.id_terminal_origen = CAST(:origen AS int))
        AND (CAST(:q AS text) IS NULL OR lower(o.nombre || ' ' || de.nombre || ' ' || dpo.nombre || ' ' || dpd.nombre) LIKE CAST(:q AS text))
      ORDER BY o.nombre, de.nombre`,
    { origen: req.query.id_terminal_origen || null, q: req.query.q ? `%${String(req.query.q).toLowerCase()}%` : null }));
});
// Los tramos NO se crean a mano: salen solos de las paradas de las rutas que arma cada empresa (POST /api/rutas).

module.exports = router;
