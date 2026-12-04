const { ErrorHttp } = require('./errores');

// Correos transaccionales con la API de Brevo (POST https://api.brevo.com/v3/smtp/email).
//   BREVO_API_KEY       llave de API (Brevo > SMTP & API > API Keys)
//   BREVO_SENDER_EMAIL  remitente verificado en Brevo
//   BREVO_SENDER_NAME   nombre del remitente (por defecto "Reserbus")
// Sin BREVO_API_KEY:
//   - en local (fuera de Vercel y sin NODE_ENV=production) el correo se IMPRIME en la consola del server ("modo simulado");
//   - en producción responde 503 (no se puede fingir un envío).
const URL_BREVO = 'https://api.brevo.com/v3/smtp/email';
const { enProduccion, urlCliente } = require('./entorno');
const configurado = () => Boolean(process.env.BREVO_API_KEY && process.env.BREVO_SENDER_EMAIL);
// true = no se envía nada de verdad y los códigos pueden devolverse en la respuesta (solo desarrollo)
const modoSimulado = () => !configurado() && !enProduccion();

// adjuntos: [{ filename, content: Buffer }]
async function enviarCorreo({ para, nombre, asunto, texto, html, adjuntos = [], responderA }) {
  if (!configurado()) {
    if (enProduccion()) throw new ErrorHttp(503, 'El envío de correos no está configurado en el server (faltan BREVO_API_KEY y BREVO_SENDER_EMAIL).');
    console.log(`\n[correo simulado] Para: ${para}\n  Asunto: ${asunto}\n  ${String(texto).split('\n').join('\n  ')}\n  Adjuntos: ${adjuntos.map(a => a.filename).join(', ') || 'ninguno'}\n`);
    return { simulado: true };
  }
  const cuerpo = {
    sender: { email: process.env.BREVO_SENDER_EMAIL, name: process.env.BREVO_SENDER_NAME || 'Reserbus' },
    to: [{ email: para, ...(nombre && { name: String(nombre).slice(0, 70) }) }],
    subject: asunto,
    htmlContent: html,
    textContent: texto,
    ...(responderA && { replyTo: { email: responderA } }),
    ...(adjuntos.length && { attachment: adjuntos.map(a => ({ name: a.filename, content: Buffer.from(a.content).toString('base64') })) }),
  };
  let r;
  try {
    r = await fetch(URL_BREVO, {
      method: 'POST',
      headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(cuerpo),
    });
  } catch (e) {
    console.error('Brevo no responde:', e.message);
    throw new ErrorHttp(502, 'No se pudo enviar el correo. Intenta de nuevo en unos minutos.');
  }
  if (!r.ok) {
    const d = await r.json().catch(() => ({}));
    console.error('Error de Brevo:', r.status, d.code || '', d.message || '');
    throw new ErrorHttp(502, 'No se pudo enviar el correo. Intenta de nuevo en unos minutos.');
  }
  return { simulado: false };
}

// Para avisos que no deben tumbar la operación principal (confirmar, cancelar, deshabilitar...)
async function enviarSinFallar(opciones) {
  try { return await enviarCorreo(opciones); } catch (e) { console.error('Aviso por correo no enviado:', opciones.asunto, '-', e.message); return null; }
}

module.exports = { enviarCorreo, enviarSinFallar, modoSimulado, correoConfigurado: configurado, urlCliente };
