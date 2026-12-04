const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { paginacion, busqueda, sqlPagina, codigoRuta } = require('../lib/paginacion');
const { sequelize, Ruta, RutaTramo, Horario, Tramo, Terminal, Plan, Tarifa, TipoBus } = require('../models');
const { consultar } = require('../lib/sql');
const { requireAuth, requireRol } = require('../middleware/auth');
const { ErrorHttp, requerir, propio } = require('../lib/errores');

// Rutas de MI empresa: secuencia ordenada de tramos (con duración) + horarios de salida (UTC)
router.use(requireAuth, requireRol('EMPRESA'));

const completa = {
  include: [
    { model: RutaTramo, as: 'tramos', separate: true, order: [['posicion', 'ASC']],
      include: [{ model: Tramo, include: [{ model: Terminal, as: 'origen' }, { model: Terminal, as: 'destino' }] }] },
    { model: Horario, as: 'horarios', separate: true },
  ],
  order: [['id', 'ASC']],
};
const conCodigo = (r) => (r ? { ...r.get({ plain: true }), codigo: codigoRuta(r.id) } : r);

// ?q=nombre o código (RT-012) &limite=30 &desde=0
router.get('/', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const num = /^(rt-?)?\d+$/i.test(q) ? Number(q.replace(/\D/g, '')) : null;
  const where = {
    id_empresa: req.auth.id_empresa,
    ...(q && { [Op.or]: [{ nombre: { [Op.iLike]: `%${q}%` } }, ...(num ? [{ id: num }] : [])] }),
  };
  const rutas = await Ruta.findAll({ where, ...completa, ...(paginacion(req) || {}) });
  res.json(rutas.map(conCodigo));
});

router.get('/:id', async (req, res) => {
  res.json(conCodigo(await propio(Ruta, req.params.id, req.auth.id_empresa, completa)));
});

// Convierte paradas (terminales en orden + minutos hasta la siguiente) en tramos, creándolos si no existen
async function tramosDesdeParadas(paradas, transaction) {
  if (!Array.isArray(paradas) || paradas.length < 2) throw new ErrorHttp(400, 'La ruta necesita al menos dos paradas.');
  const ids = paradas.map(p => Number(p.id_terminal));
  if (new Set(ids).size !== ids.length) throw new ErrorHttp(400, 'Un terminal no puede repetirse en la misma ruta.');
  const tramos = [];
  for (let i = 0; i < paradas.length - 1; i++) {
    const d = Number(paradas[i].duracion_min);
    if (!Number.isInteger(d) || d <= 0) throw new ErrorHttp(400, `Parada ${i + 1}: indica los minutos hasta la siguiente parada.`);
    const [t] = await Tramo.findOrCreate({ where: { id_terminal_origen: ids[i], id_terminal_destino: ids[i + 1] }, transaction });
    tramos.push({ id_tramo: t.id, duracion_min: d });
  }
  return tramos;
}

async function validarTramos(tramos, transaction) {
  if (!Array.isArray(tramos) || !tramos.length) throw new ErrorHttp(400, 'La ruta necesita al menos un tramo.');
  const filas = await Tramo.findAll({ where: { id: tramos.map(t => t.id_tramo) }, transaction });
  const porId = new Map(filas.map(t => [t.id, t]));
  tramos.forEach((t, i) => {
    const tr = porId.get(t.id_tramo);
    if (!tr) throw new ErrorHttp(404, `El tramo ${t.id_tramo} no existe.`);
    if (!Number.isInteger(t.duracion_min) || t.duracion_min <= 0) throw new ErrorHttp(400, `Tramo ${i + 1}: duracion_min debe ser un entero positivo.`);
    if (i > 0 && porId.get(tramos[i - 1].id_tramo).id_terminal_destino !== tr.id_terminal_origen) {
      throw new ErrorHttp(400, `El destino del tramo ${i} no es el origen del tramo ${i + 1}.`);   // la BD no lo valida
    }
  });
  if (new Set(tramos.map(t => t.id_tramo)).size !== tramos.length) throw new ErrorHttp(400, 'Un tramo no puede repetirse en la misma ruta.');
  const total = tramos.reduce((s, t) => s + t.duracion_min, 0);
  if (total >= 24 * 60) throw new ErrorHttp(400, 'Una ruta no puede durar 24 horas o más (el bus la repite cada día).');
}

// Crear ruta. Dos formas:
//   { nombre, tramos: [{ id_tramo, duracion_min }, ...] }   (el orden del arreglo es la posición)
//   { nombre, paradas: [{ id_terminal, duracion_min }, ..., { id_terminal }], con_vuelta?, nombre_vuelta? }
//     (duracion_min = minutos hasta la siguiente parada; con_vuelta crea también la ruta inversa)
router.post('/', async (req, res) => {
  requerir(req.body, ['nombre']);
  const { nombre, paradas, con_vuelta, nombre_vuelta } = req.body;
  // Tarifas opcionales al crear: [{ posicion (1 = primer tramo), id_tipo_bus, monto_base }]. Con vuelta, el tramo
  // inverso recibe el mismo precio.
  const tarifas = Array.isArray(req.body.tarifas) ? req.body.tarifas : [];
  const tiposPropios = new Set((await TipoBus.findAll({ attributes: ['id'], where: { id_empresa: req.auth.id_empresa } })).map((t) => t.id));
  for (const t of tarifas) {
    if (!tiposPropios.has(Number(t.id_tipo_bus))) throw new ErrorHttp(400, 'Una tarifa usa un tipo de bus que no es de tu empresa.');
    const m = Number(t.monto_base);
    if (!Number.isFinite(m) || m <= 0 || m > 5000) throw new ErrorHttp(400, 'Cada tarifa debe ser un monto mayor que 0.');
  }
  const ids = await sequelize.transaction(async (transaction) => {
    const ponerTarifas = async (tramos, invertido) => {
      for (const t of tarifas) {
        const i = Number(t.posicion) - 1;
        const tramo = tramos[invertido ? tramos.length - 1 - i : i];
        if (!tramo) throw new ErrorHttp(400, 'Una tarifa apunta a un tramo que la ruta no tiene.');
        await Tarifa.upsert({ id_tipo_bus: Number(t.id_tipo_bus), id_tramo: tramo.id_tramo, monto_base: Number(t.monto_base).toFixed(2) }, { transaction });
      }
    };
    const crear = async (nom, tramos) => {
      await validarTramos(tramos, transaction);
      const ruta = await Ruta.create({ id_empresa: req.auth.id_empresa, nombre: String(nom).trim() }, { transaction });
      await RutaTramo.bulkCreate(tramos.map((t, i) => ({
        id_ruta: ruta.id, id_tramo: t.id_tramo, posicion: i + 1, duracion_min: t.duracion_min,
      })), { transaction });
      return ruta.id;
    };
    if (!paradas) return [await crear(nombre, req.body.tramos)];
    const ida = await tramosDesdeParadas(paradas, transaction);
    const creadas = [await crear(nombre, ida)];
    await ponerTarifas(ida, false);
    if (con_vuelta) {
      const inv = [...paradas].reverse().map((p, i, arr) => ({ id_terminal: p.id_terminal, duracion_min: arr[i + 1] ? paradas[paradas.length - 2 - i].duracion_min : undefined }));
      const vuelta = await tramosDesdeParadas(inv, transaction);
      creadas.push(await crear(nombre_vuelta || `${nombre} (vuelta)`, vuelta));
      await ponerTarifas(vuelta, true);
    }
    return creadas;
  });
  const rutas = (await Ruta.findAll({ where: { id: ids }, ...completa })).map(conCodigo);
  res.status(201).json(paradas ? rutas : rutas[0]);
});

// Renombrar: { nombre }
router.put('/:id', async (req, res) => {
  const ruta = await propio(Ruta, req.params.id, req.auth.id_empresa);
  requerir(req.body, ['nombre']);
  await ruta.update({ nombre: String(req.body.nombre).trim() });
  res.json(await Ruta.findByPk(ruta.id, completa));
});

// Solo si ningún plan la usa (los planes guardan el historial de salidas y reservas)
router.delete('/:id', async (req, res) => {
  const ruta = await propio(Ruta, req.params.id, req.auth.id_empresa);
  if (await Plan.count({ where: { id_ruta: ruta.id } })) throw new ErrorHttp(409, 'La ruta tiene planes: desactívalos en vez de borrar la ruta.');
  await sequelize.transaction(async (transaction) => {
    await Horario.destroy({ where: { id_ruta: ruta.id }, transaction });
    await RutaTramo.destroy({ where: { id_ruta: ruta.id }, transaction });
    await ruta.destroy({ transaction });
  });
  res.status(204).end();
});

// Hora de salida del primer tramo, en UTC: { hora_salida: "23:00" }
router.post('/:id/horarios', async (req, res) => {
  const ruta = await propio(Ruta, req.params.id, req.auth.id_empresa);
  requerir(req.body, ['hora_salida']);
  if (!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(req.body.hora_salida)) throw new ErrorHttp(400, 'hora_salida debe ser HH:MM (UTC).');
  const [h] = await Horario.findOrCreate({ where: { id_ruta: ruta.id, hora_salida: req.body.hora_salida } });
  res.status(201).json(h);
});

router.delete('/:id/horarios/:idHorario', async (req, res) => {
  const ruta = await propio(Ruta, req.params.id, req.auth.id_empresa);
  if (await Plan.count({ where: { id_horario: req.params.idHorario } })) throw new ErrorHttp(409, 'Ese horario tiene un plan: desactiva el plan en vez de borrar el horario.');
  await Horario.destroy({ where: { id: req.params.idHorario, id_ruta: ruta.id } });
  res.status(204).end();
});

module.exports = router;
