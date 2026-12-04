const express = require('express');
const router = express.Router();
const { requireAuth, requireRol } = require('../middleware/auth');
const { ErrorHttp } = require('../lib/errores');
const { perfilCompleto } = require('../services/perfiles');
const { expirarViajes } = require('../lib/sql');
const { enviarPdf } = require('../lib/pdfDocumento');
const { historial, boleto } = require('../services/exportaciones');
const { avisarCancelacion, enviarBoletoPorCorreo } = require('../services/notificaciones');
const { crearViaje, obtenerViaje, listarViajesDe, confirmarViaje, cancelarViaje } = require('../services/viajes');

// Viaje = RESERVA. Nace PENDIENTE (hold de 10 min), luego CONFIRMADO / CANCELADO / EXPIRADO.
router.use(requireAuth);

// Crear reserva (hold). Body:
// { tramos_programados: [id, ...],  // en orden; sale de /api/busqueda
//   pasajeros: [{ nombres, apellidos, tipo_documento, numero_documento, asientos: { "<id_tramo_programado>": "12A" } }] }
router.post('/', requireRol('VIAJERO'), async (req, res) => {
  if (!perfilCompleto(req.auth.perfil)) throw new ErrorHttp(403, 'Completa tus datos (apellidos y documento) antes de reservar.', { codigo: 'PERFIL_INCOMPLETO' });
  res.status(201).json(await crearViaje(req.auth.perfil.id, req.body));
});

router.get('/mios', requireRol('VIAJERO'), async (req, res) => {
  await expirarViajes();
  res.json(await listarViajesDe(req.auth.perfil.id));
});

// Historial en PDF: todas mis reservas
router.get('/mios/historial.pdf', requireRol('VIAJERO'), async (req, res) => {
  const r = await historial(req.auth.perfil, req.auth.email);
  enviarPdf(res, r.buffer, r.nombre);
});

router.get('/:id', requireRol('VIAJERO', 'ADMIN'), async (req, res) => {
  await expirarViajes();
  const viaje = await obtenerViaje(Number(req.params.id));
  if (!viaje || (req.auth.rol === 'VIAJERO' && viaje.id_viajero !== req.auth.perfil.id)) throw new ErrorHttp(404, 'Viaje no encontrado.');
  res.json(viaje);
});

// Boleto en PDF: solo reservas CONFIRMADAS (pagadas). Antes de confirmar no se exporta nada.
router.get('/:id/boleto.pdf', requireRol('VIAJERO'), async (req, res) => {
  const r = await boleto(req.auth.perfil, req.params.id);
  enviarPdf(res, r.buffer, r.nombre);
});

// Envía el boleto adjunto al correo de la cuenta
router.post('/:id/boleto/correo', requireRol('VIAJERO'), async (req, res) => {
  res.json(await enviarBoletoPorCorreo(req.auth.perfil, req.auth.email, req.params.id));
});

// Confirmar no envía correo: el viajero pide el boleto a su correo cuando quiera (POST /:id/boleto/correo)
router.post('/:id/confirmar', requireRol('VIAJERO'), async (req, res) => {
  const viaje = await confirmarViaje(Number(req.params.id), req.auth.perfil.id);
  res.json(viaje);
});

router.post('/:id/cancelar', requireRol('VIAJERO'), async (req, res) => {
  const viaje = await cancelarViaje(Number(req.params.id), req.auth.perfil.id);
  await avisarCancelacion(viaje.id, 'CANCELADO').catch(() => {});
  res.json(viaje);
});

module.exports = router;
