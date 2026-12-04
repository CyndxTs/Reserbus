const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { paginacion, busqueda, sqlPagina, codigoRuta } = require('../lib/paginacion');
const { sequelize, Plan, PlanBus, PlanTrabajador, Ruta, Horario, Bus, Trabajador } = require('../models');
const { requireAuth, requireRol } = require('../middleware/auth');
const { ErrorHttp, requerir, propio } = require('../lib/errores');
const { generarTramosProgramados } = require('../services/generacion');

// Planes de MI empresa: ruta + horario + buses + choferes.
// La BD garantiza que ruta, horario, buses y choferes sean de la misma empresa.
router.use(requireAuth, requireRol('EMPRESA'));

const completo = {
  include: [
    { model: Ruta }, { model: Horario },
    { model: Bus, as: 'buses', through: { attributes: [] } },
    { model: Trabajador, as: 'choferes', through: { attributes: [] } },
  ],
  order: [['id', 'ASC']],
};

// ?q=ruta (nombre o código RT-012) &estado=ACTIVO|PAUSADO &limite=30 &desde=0
router.get('/', async (req, res) => {
  const q = String(req.query.q || '').trim();
  let rutas = null;
  if (q) {
    const num = /^(rt-?)?\d+$/i.test(q) ? Number(q.replace(/\D/g, '')) : null;
    rutas = (await Ruta.findAll({ attributes: ['id'], where: { id_empresa: req.auth.id_empresa, [Op.or]: [{ nombre: { [Op.iLike]: `%${q}%` } }, ...(num ? [{ id: num }] : [])] } })).map((r) => r.id);
  }
  const where = {
    id_empresa: req.auth.id_empresa,
    ...(rutas && { id_ruta: rutas }),
    ...(req.query.estado && { activo: req.query.estado === 'ACTIVO' }),
  };
  const pg = paginacion(req);
  const planes = await Plan.findAll({ where, ...completo, ...(pg && { ...pg, subQuery: true }) });
  res.json(planes.map((p) => { const o = p.get({ plain: true }); if (o.Ruta) o.Ruta.codigo = codigoRuta(o.Ruta.id); return o; }));
});

router.get('/:id', async (req, res) => {
  res.json(await propio(Plan, req.params.id, req.auth.id_empresa, completo));
});

// { id_ruta, id_horario | hora_salida (UTC "HH:MM"), buses: [id_bus], choferes: [id_trabajador], generar_dias? }
// Con hora_salida se crea (o reutiliza) el horario de la ruta. generar_dias crea de una vez las salidas.
router.post('/', async (req, res) => {
  requerir(req.body, ['id_ruta']);
  const { id_ruta, buses = [], choferes = [], hora_salida, generar_dias } = req.body;
  let { id_horario } = req.body;
  const id_empresa = req.auth.id_empresa;
  await propio(Ruta, id_ruta, id_empresa);
  if (!id_horario) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora_salida || '')) throw new ErrorHttp(400, 'Indica la hora de salida (HH:MM).');
    [{ id: id_horario }] = await Horario.findOrCreate({ where: { id_ruta, hora_salida } });
  }
  if (!buses.length) throw new ErrorHttp(400, 'Asigna al menos un bus al plan.');
  const id = await sequelize.transaction(async (transaction) => {
    const plan = await Plan.create({ id_empresa, id_ruta, id_horario }, { transaction });
    await PlanBus.bulkCreate(buses.map(id_bus => ({ id_plan: plan.id, id_bus, id_empresa })), { transaction });
    await PlanTrabajador.bulkCreate(choferes.map(id_trabajador => ({ id_plan: plan.id, id_trabajador, id_empresa })), { transaction });
    return plan.id;
  });
  const generados = generar_dias ? await generarTramosProgramados({ idPlan: id, dias: Math.min(Math.max(Number(generar_dias), 1), 180) }) : null;
  res.status(201).json({ ...(await Plan.findByPk(id, completo)).toJSON(), generados });
});

// { activo: true|false }: solo los activos generan tramos programados
router.patch('/:id', async (req, res) => {
  const plan = await propio(Plan, req.params.id, req.auth.id_empresa);
  if (req.body.activo !== undefined) await plan.update({ activo: req.body.activo });
  res.json(plan);
});

router.post('/:id/buses', async (req, res) => {
  const plan = await propio(Plan, req.params.id, req.auth.id_empresa);
  requerir(req.body, ['id_bus']);
  await PlanBus.create({ id_plan: plan.id, id_bus: req.body.id_bus, id_empresa: plan.id_empresa });
  res.status(201).json(await Plan.findByPk(plan.id, completo));
});

// (falla con 409 si el bus ya tiene tramos programados en el plan)
router.delete('/:id/buses/:idBus', async (req, res) => {
  const plan = await propio(Plan, req.params.id, req.auth.id_empresa);
  await PlanBus.destroy({ where: { id_plan: plan.id, id_bus: req.params.idBus } });
  res.status(204).end();
});

router.post('/:id/choferes', async (req, res) => {
  const plan = await propio(Plan, req.params.id, req.auth.id_empresa);
  requerir(req.body, ['id_trabajador']);
  await PlanTrabajador.create({ id_plan: plan.id, id_trabajador: req.body.id_trabajador, id_empresa: plan.id_empresa });
  res.status(201).json(await Plan.findByPk(plan.id, completo));
});

router.delete('/:id/choferes/:idTrabajador', async (req, res) => {
  const plan = await propio(Plan, req.params.id, req.auth.id_empresa);
  await PlanTrabajador.destroy({ where: { id_plan: plan.id, id_trabajador: req.params.idTrabajador } });
  res.status(204).end();
});

// Genera los tramos programados del plan para los próximos { dias } (90 por defecto)
router.post('/:id/generar', async (req, res) => {
  const plan = await propio(Plan, req.params.id, req.auth.id_empresa);
  const dias = Math.min(Math.max(Number(req.body?.dias) || 90, 1), 180);
  res.json(await generarTramosProgramados({ idPlan: plan.id, dias }));
});

module.exports = router;
