const express = require('express');
const router = express.Router();
const { paginacion, busqueda, sqlPagina, codigoRuta } = require('../lib/paginacion');
const { sequelize, Servicio, BusServicio } = require('../models');
const { Op } = require('sequelize');
const { requireAuth, requireRol } = require('../middleware/auth');
const { ErrorHttp, requerir } = require('../lib/errores');

// Servicios de bus. GENÉRICOS (id_empresa NULL): los crea el administrador, los usan todas las empresas y
// son los que el viajero filtra en la búsqueda. PROPIOS: cada empresa crea los suyos para ofrecerlos en sus buses.
const limpiar = (s) => String(s ?? '').trim().replace(/\s+/g, ' ');

// Público: los genéricos (filtros de la búsqueda)
router.get('/', async (req, res) => {
  const q = String(req.query.q || '').trim();
  res.json(await Servicio.findAll({ where: { id_empresa: null, ...(q && { nombre: { [Op.iLike]: `%${q}%` } }) }, order: [['nombre', 'ASC']], ...(paginacion(req) || {}) }));
});

// EMPRESA: genéricos + los propios (para asignarlos a sus buses)
router.get('/empresa', requireAuth, requireRol('EMPRESA'), async (req, res) => {
  res.json(await Servicio.findAll({
    where: {
      [Op.or]: [{ id_empresa: null }, { id_empresa: req.auth.id_empresa }],
      ...(req.query.q && { nombre: { [Op.iLike]: `%${String(req.query.q).trim()}%` } }),
      ...(req.query.origen === 'PROPIO' && { id_empresa: req.auth.id_empresa }),
      ...(req.query.origen === 'GENERICO' && { id_empresa: null }),
    },
    order: [['id_empresa', 'ASC NULLS FIRST'], ['nombre', 'ASC']],
    ...(paginacion(req) || {}),
  }));
});

// ADMIN crea genéricos; EMPRESA crea propios: { nombre }
router.post('/', requireAuth, requireRol('ADMIN', 'EMPRESA'), async (req, res) => {
  requerir(req.body, ['nombre']);
  const nombre = limpiar(req.body.nombre);
  if (nombre.length < 2 || nombre.length > 60) throw new ErrorHttp(400, 'El nombre debe tener entre 2 y 60 caracteres.');
  const id_empresa = req.auth.rol === 'EMPRESA' ? req.auth.id_empresa : null;
  const repetido = await Servicio.findOne({ where: { [Op.and]: [
    sequelize.where(sequelize.fn('lower', sequelize.col('nombre')), nombre.toLowerCase()),
    { [Op.or]: [{ id_empresa: null }, ...(id_empresa ? [{ id_empresa }] : [])] },
  ] } });
  if (repetido) throw new ErrorHttp(409, repetido.id_empresa ? 'Ya tienes un servicio con ese nombre.' : 'Ya existe un servicio genérico con ese nombre: úsalo en tus buses.');
  res.status(201).json(await Servicio.create({ nombre, id_empresa }));
});

async function servicioPropio(req) {
  const s = await Servicio.findByPk(req.params.id);
  const mio = s && (req.auth.rol === 'ADMIN' ? s.id_empresa === null : s.id_empresa === req.auth.id_empresa);
  if (!mio) throw new ErrorHttp(404, 'Servicio no encontrado.');
  return s;
}

router.put('/:id', requireAuth, requireRol('ADMIN', 'EMPRESA'), async (req, res) => {
  const s = await servicioPropio(req);
  requerir(req.body, ['nombre']);
  await s.update({ nombre: limpiar(req.body.nombre) });
  res.json(s);
});

// Borra el servicio y lo quita de los buses que lo tenían
router.delete('/:id', requireAuth, requireRol('ADMIN', 'EMPRESA'), async (req, res) => {
  const s = await servicioPropio(req);
  await sequelize.transaction(async (transaction) => {
    await BusServicio.destroy({ where: { id_servicio: s.id }, transaction });
    await s.destroy({ transaction });
  });
  res.status(204).end();
});

module.exports = router;
