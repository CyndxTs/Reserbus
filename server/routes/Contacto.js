const express = require('express');
const router = express.Router();
const { ErrorHttp, requerir } = require('../lib/errores');
const { enviarCorreo } = require('../lib/correo');
const { correoContacto } = require('../lib/plantillasCorreo');

// Formulario "Contacto" del inicio (público). Llega al correo remitente de Brevo (BREVO_SENDER_EMAIL; o a CONTACTO_DESTINO si se define) con el
// correo de la persona como "responder a". Límite sencillo por IP: 5 mensajes por hora.
const CORREO_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const envios = new Map();
function limitar(ip) {
  const ahora = Date.now();
  const recientes = (envios.get(ip) || []).filter(t => ahora - t < 3600000);
  if (recientes.length >= 5) throw new ErrorHttp(429, 'Enviaste varios mensajes seguidos. Intenta de nuevo en un rato.');
  envios.set(ip, [...recientes, ahora]);
}

router.post('/', async (req, res) => {
  requerir(req.body, ['nombre', 'email', 'mensaje']);
  const nombre = String(req.body.nombre).trim();
  const email = String(req.body.email).trim().toLowerCase();
  const mensaje = String(req.body.mensaje).trim();
  if (nombre.length > 80) throw new ErrorHttp(400, 'El nombre es muy largo.');
  if (!CORREO_RE.test(email)) throw new ErrorHttp(400, 'El correo no es válido.');
  if (mensaje.length < 10 || mensaje.length > 2000) throw new ErrorHttp(400, 'El mensaje debe tener entre 10 y 2000 caracteres.');
  limitar((req.headers['x-forwarded-for'] || req.ip || '').toString().split(',')[0].trim());
  const { html, texto } = correoContacto({ nombre, email, mensaje });
  await enviarCorreo({
    para: process.env.CONTACTO_DESTINO || process.env.BREVO_SENDER_EMAIL || 'contacto@reserbus.local',
    nombre: process.env.BREVO_SENDER_NAME || 'Reserbus',
    asunto: `Contacto Reserbus: ${nombre}`, texto, html, responderA: email,
  });
  res.json({ ok: true });
});

module.exports = router;
