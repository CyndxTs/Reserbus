const express = require('express');
const router = express.Router();
const { paginacion, busqueda, sqlPagina, codigoRuta } = require('../lib/paginacion');
const { sequelize, Empresa, Bus, TipoBus, Servicio } = require('../models');
const { requireAuth, requireRol } = require('../middleware/auth');
const { ErrorHttp, requerir } = require('../lib/errores');
const { consultar } = require('../lib/sql');
const { crearTrabajador, datosPersona } = require('../services/usuarios');

// Público: buses activos de una empresa
router.get('/:id/buses', async (req, res) => {
  res.json(await Bus.findAll({
    where: { id_empresa: req.params.id, activo: true },
    include: [{ model: TipoBus }, { model: Servicio, as: 'servicios', through: { attributes: [] } }],
  }));
});

// ---------------------------------------------------------------------------
// Módulo "Empresas" del administrador
// ---------------------------------------------------------------------------
router.use(requireAuth, requireRol('ADMIN'));

const RESUMEN = `
  SELECT e.id, e.nombre, e.activa,
         (SELECT count(*)::int FROM reserbus.bus b WHERE b.id_empresa = e.id AND b.activo) AS buses,
         (SELECT count(*)::int FROM reserbus.ruta r WHERE r.id_empresa = e.id) AS rutas,
         (SELECT count(*)::int FROM reserbus.plan p WHERE p.id_empresa = e.id AND p.activo) AS planes_activos,
         (SELECT count(*)::int FROM reserbus.trabajador t WHERE t.id_empresa = e.id AND t.tipo = 'ADMINISTRATIVO' AND t.activo) AS administrativos,
         (SELECT count(*)::int FROM reserbus.trabajador t WHERE t.id_empresa = e.id AND t.tipo = 'CHOFER' AND t.activo) AS choferes,
         (SELECT min(tp.salida_estimada) FROM reserbus.tramo_programado tp JOIN reserbus.plan p ON p.id = tp.id_plan
           WHERE p.id_empresa = e.id AND tp.salida_estimada > now()) AS proxima_salida
    FROM reserbus.empresa e`;

// ?q= &estado=ACTIVA|INACTIVA &limite=30 &desde=0
router.get('/', async (req, res) => {
  res.json(await consultar(
    `SELECT * FROM (${RESUMEN}) x
      WHERE (CAST(:q AS text) IS NULL OR lower(x.nombre) LIKE CAST(:q AS text))
        AND (CAST(:estado AS text) IS NULL OR x.activa = (CAST(:estado AS text) = 'ACTIVA'))
      ORDER BY x.nombre${sqlPagina(paginacion(req))}`,
    { q: busqueda(req.query.q), estado: req.query.estado || null }));
});

router.get('/:id', async (req, res) => {
  const [empresa] = await consultar(`${RESUMEN} WHERE e.id = :id`, { id: req.params.id });
  if (!empresa) throw new ErrorHttp(404, 'Empresa no encontrada.');
  empresa.administrativos_lista = await consultar(
    `SELECT t.id, t.nombres, t.apellidos, t.activo, u.email AS correo, u.last_sign_in_at AS ultimo_acceso
       FROM reserbus.trabajador t LEFT JOIN auth.users u ON u.id = t.auth_id
      WHERE t.id_empresa = :id AND t.tipo = 'ADMINISTRATIVO' ORDER BY t.apellidos`, { id: req.params.id });
  res.json(empresa);
});

// { nombre, administrativo: { correo_electronico, nombres, apellidos } }  -> empresa + su primer trabajador
// administrativo (le llega la invitación). Si la cuenta falla, la empresa no se crea.
router.post('/', async (req, res) => {
  requerir(req.body, ['nombre']);
  const nombre = String(req.body.nombre).trim().replace(/\s+/g, ' ');
  if (nombre.length < 2) throw new ErrorHttp(400, 'Escribe el nombre de la empresa.');
  const adm = req.body.administrativo;
  if (adm) datosPersona(adm);       // valida antes de crear nada
  const empresa = await Empresa.create({ nombre });
  let administrativo = null;
  if (adm) {
    try {
      administrativo = await crearTrabajador(empresa.id, { ...adm, tipo: 'ADMINISTRATIVO' });
    } catch (e) {
      await empresa.destroy();
      throw e;
    }
  }
  res.status(201).json({ empresa, administrativo });
});

// { nombre, activa }: desactivar deja sin acceso a sus trabajadores y oculta sus viajes en la búsqueda
router.patch('/:id', async (req, res) => {
  const empresa = await Empresa.findByPk(req.params.id);
  if (!empresa) throw new ErrorHttp(404, 'Empresa no encontrada.');
  const { nombre, activa } = req.body || {};
  await empresa.update({ ...(nombre !== undefined && { nombre: String(nombre).trim() }), ...(activa !== undefined && { activa: Boolean(activa) }) });
  res.json(empresa);
});

// Otro trabajador administrativo para la empresa (con invitación)
router.post('/:id/trabajadores', async (req, res) => {
  res.status(201).json(await crearTrabajador(Number(req.params.id), { ...req.body, tipo: 'ADMINISTRATIVO' }));
});

module.exports = router;
