const { Viajero } = require('../models');
const { correoDe } = require('../lib/sql');
const { enviarSinFallar } = require('../lib/correo');
const { correoReservaConfirmada, correoReservaCancelada, correoEstadoCuenta } = require('../lib/plantillasCorreo');

// Avisos automáticos por correo (Brevo). Nunca tumban la operación que los dispara: si el correo falla,
// se registra en la consola y la reserva/cuenta queda igual.
const codigoReserva = (id) => `RB-${String(id).padStart(6, '0')}`;
const rutaDe = (v) => `${v.tramos[0]?.origen} a ${v.tramos[v.tramos.length - 1]?.destino}`;
function salidaLocal(t) {
  const d = new Date(new Date(t.salida_estimada).getTime() + (t.desfase_origen ?? -300) * 60000);
  const p = (n) => String(n).padStart(2, '0');
  return `el ${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} a las ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

async function datosViaje(idViaje) {
  const { obtenerViaje } = require('./viajes');
  const viaje = await obtenerViaje(idViaje);
  if (!viaje) return null;
  const viajero = await Viajero.findByPk(viaje.id_viajero);
  const correo = await correoDe(viajero?.auth_id);
  if (!correo) return null;
  return { viaje, viajero, correo };
}

// Reserva confirmada: llega con el boleto PDF adjunto
async function avisarConfirmacion(idViaje) {
  const d = await datosViaje(idViaje);
  if (!d) return null;
  const { generarBoletoPdf } = require('./boleto');
  const pdf = await generarBoletoPdf(d.viaje, { nombreViajero: `${d.viajero.nombres} ${d.viajero.apellidos || ''}`.trim() });
  const codigo = codigoReserva(d.viaje.id);
  const { html, texto } = correoReservaConfirmada({ nombre: d.viajero.nombres, codigo, ruta: rutaDe(d.viaje), salida: salidaLocal(d.viaje.tramos[0]) });
  return enviarSinFallar({
    para: d.correo, nombre: d.viajero.nombres, asunto: `Reserva confirmada ${codigo}`, texto, html,
    adjuntos: [{ filename: `boleto-${codigo}.pdf`, content: pdf }],
  });
}

// motivo: CANCELADO (lo canceló el viajero) | EXPIRADO (venció el hold de 10 min)
async function avisarCancelacion(idViaje, motivo) {
  const d = await datosViaje(idViaje);
  if (!d) return null;
  const codigo = codigoReserva(d.viaje.id);
  const { html, texto } = correoReservaCancelada({ nombre: d.viajero.nombres, codigo, ruta: rutaDe(d.viaje), motivo });
  return enviarSinFallar({
    para: d.correo, nombre: d.viajero.nombres, asunto: motivo === 'EXPIRADO' ? `Tu reserva ${codigo} expiró` : `Reserva ${codigo} cancelada`, texto, html,
  });
}

async function avisarEstadoCuenta({ correo, nombre, activo }) {
  if (!correo) return null;
  const { html, texto } = correoEstadoCuenta({ nombre, activo });
  return enviarSinFallar({ para: correo, nombre, asunto: activo ? 'Tu cuenta de Reserbus está activa' : 'Tu cuenta de Reserbus fue deshabilitada', texto, html });
}

// Reenvío del boleto a pedido del viajero (sí falla si el correo no sale). ctx.paso es opcional (tareas).
async function enviarBoletoPorCorreo(perfil, correo, idViaje, ctx = null) {
  const { boleto } = require('./exportaciones');
  const { ErrorHttp } = require('../lib/errores');
  const { enviarCorreo } = require('../lib/correo');
  const { correoBoleto } = require('../lib/plantillasCorreo');
  if (!correo) throw new ErrorHttp(400, 'Tu cuenta no tiene correo.');
  ctx?.paso('pdf', 'EN_PROCESO');
  const b = await boleto(perfil, idViaje);
  ctx?.paso('pdf', 'OK', b.codigo);
  ctx?.paso('correo', 'EN_PROCESO', correo);
  const { html, texto } = correoBoleto({ nombre: perfil.nombres, codigo: b.codigo, ruta: rutaDe(b.viaje) });
  const r = await enviarCorreo({
    para: correo, nombre: perfil.nombres, asunto: `Tu boleto Reserbus ${b.codigo}`, texto, html,
    adjuntos: [{ filename: b.nombre, content: b.buffer }],
  });
  ctx?.paso('correo', 'OK', r.simulado ? `${correo} (simulado: sin Brevo)` : correo);
  return { ok: true, enviado_a: correo, simulado: r.simulado };
}

module.exports = { avisarConfirmacion, avisarCancelacion, avisarEstadoCuenta, enviarBoletoPorCorreo };
