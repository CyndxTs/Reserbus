const express = require('express');
const router = express.Router();
const { paginacion } = require('../lib/paginacion');
const { requireAuth, requireRol } = require('../middleware/auth');
const { enviarPdf } = require('../lib/pdfDocumento');
const { listarSalidas, detalleSalida, resumenVentas } = require('../services/operacion');
const { manifiesto, ventas, rangoVentas, hoyLocal } = require('../services/exportaciones');
const { expirarViajes } = require('../lib/sql');

// Montado en /api/empresa. Operación y ventas de MI empresa (trabajador ADMINISTRATIVO).
router.use(requireAuth, requireRol('EMPRESA'));

// Salidas de un día local: ?fecha=YYYY-MM-DD (hoy por defecto) &id_ruta= &q=
router.get('/salidas', async (req, res) => {
  await expirarViajes();
  res.json(await listarSalidas({
    idEmpresa: req.auth.id_empresa, fecha: req.query.fecha || hoyLocal(), idRuta: req.query.id_ruta, q: req.query.q,
    estado: req.query.estado, pagina: paginacion(req),
  }));
});

// Detalle y manifiesto de una salida (clave "<id_plan>.<id_bus>.<inicio>")
router.get('/salidas/:clave', async (req, res) => {
  await expirarViajes();
  res.json(await detalleSalida(req.auth.id_empresa, req.params.clave));
});

router.get('/salidas/:clave/manifiesto.pdf', async (req, res) => {
  const r = await manifiesto(req.auth.id_empresa, req.params.clave);
  enviarPdf(res, r.buffer, r.nombre);
});

// Ventas: ?desde=YYYY-MM-DD &hasta=YYYY-MM-DD (últimos 30 días por defecto)
router.get('/ventas', async (req, res) => {
  res.json(await resumenVentas({ idEmpresa: req.auth.id_empresa, ...rangoVentas(req.query) }));
});
router.get('/ventas.pdf', async (req, res) => {
  const r = await ventas(req.auth.id_empresa, req.query);
  enviarPdf(res, r.buffer, r.nombre);
});

module.exports = router;
