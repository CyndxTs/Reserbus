// Correos con la marca de Reserbus (índigo + naranja señal). HTML con estilos en línea, sin imágenes externas.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const marco = (contenido) => `<!doctype html><html><body style="margin:0;padding:24px;background:#f6f5ff;font-family:Arial,Helvetica,sans-serif;color:#1b1647">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e9e5ff">
<tr><td style="background:#4f2ff0;padding:22px 28px;color:#ffffff;font-size:22px;font-weight:bold;letter-spacing:-0.5px">reserbus</td></tr>
<tr><td style="padding:28px">${contenido}</td></tr>
<tr><td style="padding:16px 28px;background:#f6f5ff;color:#5d5890;font-size:12px">Proyecto académico PUCP. Si no pediste este correo, puedes ignorarlo.</td></tr>
</table></body></html>`;

// Correo con un código de 6 dígitos grande y fácil de copiar
function correoCodigo({ titulo, intro, codigo, vigenciaMin = 10 }) {
  const html = marco(`<h1 style="margin:0 0 12px;font-size:22px">${esc(titulo)}</h1>
<p style="margin:0 0 20px;font-size:15px;line-height:1.5;color:#5d5890">${esc(intro)}</p>
<div style="margin:0 0 20px;padding:18px;text-align:center;background:#e9e5ff;border-radius:14px;border:2px dashed #4f2ff0">
<span style="font-family:'Courier New',monospace;font-size:38px;font-weight:bold;letter-spacing:10px;color:#1b1647;user-select:all">${esc(codigo)}</span></div>
<p style="margin:0;font-size:13px;color:#5d5890">El código vence en ${vigenciaMin} minutos. No lo compartas con nadie.</p>`);
  const texto = `${titulo}\n\n${intro}\n\nTu código: ${codigo}\n\nVence en ${vigenciaMin} minutos. No lo compartas con nadie.`;
  return { html, texto };
}

function correoBoleto({ nombre, codigo, ruta }) {
  const html = marco(`<h1 style="margin:0 0 12px;font-size:22px">Tu boleto está listo</h1>
<p style="margin:0 0 16px;font-size:15px;line-height:1.5;color:#5d5890">Hola ${esc(nombre)}, adjuntamos el boleto de tu reserva <strong style="color:#1b1647">${esc(codigo)}</strong>.</p>
<p style="margin:0 0 16px;padding:14px;background:#ffe9df;border-radius:12px;font-size:15px;font-weight:bold">${esc(ruta)}</p>
<p style="margin:0;font-size:14px;line-height:1.5;color:#5d5890">Llévalo impreso o en tu celular y presenta tu documento de identidad al abordar. Te sugerimos llegar al terminal 30 minutos antes.</p>`);
  const texto = `Hola ${nombre}, adjuntamos el boleto de tu reserva ${codigo}.\n${ruta}\n\nLlévalo impreso o en tu celular y presenta tu documento de identidad al abordar. Llega al terminal 30 minutos antes.`;
  return { html, texto };
}

function correoContacto({ nombre, email, mensaje }) {
  const html = marco(`<h1 style="margin:0 0 12px;font-size:20px">Mensaje desde el formulario de contacto</h1>
<p style="margin:0 0 8px;font-size:14px"><strong>${esc(nombre)}</strong> (${esc(email)})</p>
<p style="margin:0;font-size:15px;line-height:1.6;white-space:pre-wrap">${esc(mensaje)}</p>`);
  return { html, texto: `${nombre} (${email}) escribió:\n\n${mensaje}` };
}

const boton = (url, texto) => `<p style="margin:0 0 20px"><a href="${esc(url)}" style="display:inline-block;padding:14px 24px;background:#ff5a1f;color:#1b1647;font-weight:bold;font-size:15px;text-decoration:none;border-radius:12px">${esc(texto)}</a></p>`;

// Invitación a una cuenta creada por el administrador o la empresa: el enlace lleva a crear la contraseña
function correoInvitacion({ nombre, rol, empresa, url, vigenciaHoras = 24 }) {
  const donde = empresa ? ` de ${empresa}` : '';
  const html = marco(`<h1 style="margin:0 0 12px;font-size:22px">Te damos acceso a Reserbus</h1>
<p style="margin:0 0 20px;font-size:15px;line-height:1.5;color:#5d5890">Hola ${esc(nombre)}, se creó tu cuenta de <strong style="color:#1b1647">${esc(rol)}${esc(donde)}</strong>. Crea tu contraseña para entrar.</p>
${boton(url, 'Crear mi contraseña')}
<p style="margin:0;font-size:13px;color:#5d5890">El enlace vence en ${vigenciaHoras} horas. Si vence, pide que te lo reenvíen.</p>`);
  return { html, texto: `Hola ${nombre}, se creó tu cuenta de ${rol}${donde} en Reserbus.\nCrea tu contraseña aquí: ${url}\nEl enlace vence en ${vigenciaHoras} horas.` };
}

function correoRecuperar({ url }) {
  const html = marco(`<h1 style="margin:0 0 12px;font-size:22px">Crea una nueva contraseña</h1>
<p style="margin:0 0 20px;font-size:15px;line-height:1.5;color:#5d5890">Pediste restablecer tu contraseña de Reserbus. Si entraste con Google, este enlace también te sirve para crear una.</p>
${boton(url, 'Crear nueva contraseña')}
<p style="margin:0;font-size:13px;color:#5d5890">El enlace vence en 1 hora. Si no lo pediste, ignora este correo: tu contraseña no cambia.</p>`);
  return { html, texto: `Crea tu nueva contraseña de Reserbus aquí: ${url}\nEl enlace vence en 1 hora. Si no lo pediste, ignora este correo.` };
}

function correoReservaConfirmada({ nombre, codigo, ruta, salida }) {
  const html = marco(`<h1 style="margin:0 0 12px;font-size:22px">Reserva confirmada</h1>
<p style="margin:0 0 16px;font-size:15px;line-height:1.5;color:#5d5890">Hola ${esc(nombre)}, tu reserva <strong style="color:#1b1647">${esc(codigo)}</strong> quedó confirmada. Adjuntamos tu boleto en PDF.</p>
<p style="margin:0 0 6px;padding:14px 14px 4px;background:#ffe9df;border-radius:12px 12px 0 0;font-size:15px;font-weight:bold">${esc(ruta)}</p>
<p style="margin:0 0 16px;padding:0 14px 14px;background:#ffe9df;border-radius:0 0 12px 12px;font-size:14px">Sale ${esc(salida)}</p>
<p style="margin:0;font-size:14px;line-height:1.5;color:#5d5890">Presenta tu documento de identidad al abordar y llega al terminal 30 minutos antes.</p>`);
  return { html, texto: `Hola ${nombre}, tu reserva ${codigo} quedó confirmada.\n${ruta}\nSale ${salida}\nAdjuntamos tu boleto en PDF. Presenta tu documento al abordar y llega 30 minutos antes.` };
}

function correoReservaCancelada({ nombre, codigo, ruta, motivo }) {
  const expirada = motivo === 'EXPIRADO';
  const titulo = expirada ? 'Tu reserva expiró' : 'Reserva cancelada';
  const intro = expirada
    ? `Hola ${nombre}, no confirmaste la reserva ${codigo} dentro de los 10 minutos, así que liberamos los asientos.`
    : `Hola ${nombre}, cancelamos tu reserva ${codigo} y liberamos sus asientos.`;
  const html = marco(`<h1 style="margin:0 0 12px;font-size:22px">${titulo}</h1>
<p style="margin:0 0 16px;font-size:15px;line-height:1.5;color:#5d5890">${esc(intro)}</p>
<p style="margin:0 0 16px;padding:14px;background:#f6f5ff;border-radius:12px;font-size:15px;font-weight:bold">${esc(ruta)}</p>
<p style="margin:0;font-size:14px;line-height:1.5;color:#5d5890">${expirada ? 'Si aún quieres viajar, búscalo de nuevo: puede que los asientos sigan libres.' : 'Si fue un error, puedes reservar de nuevo desde Reserbus.'}</p>`);
  return { html, texto: `${intro}\n${ruta}` };
}

function correoEstadoCuenta({ nombre, activo }) {
  const titulo = activo ? 'Reactivamos tu cuenta' : 'Tu cuenta fue deshabilitada';
  const intro = activo
    ? `Hola ${nombre}, tu cuenta de Reserbus está activa de nuevo. Ya puedes iniciar sesión.`
    : `Hola ${nombre}, un administrador deshabilitó tu cuenta de Reserbus. No podrás iniciar sesión mientras siga así.`;
  const html = marco(`<h1 style="margin:0 0 12px;font-size:22px">${titulo}</h1>
<p style="margin:0 0 16px;font-size:15px;line-height:1.5;color:#5d5890">${esc(intro)}</p>
<p style="margin:0;font-size:14px;color:#5d5890">${activo ? '' : 'Si crees que es un error, responde desde el formulario de contacto de Reserbus.'}</p>`);
  return { html, texto: intro };
}

module.exports = {
  correoCodigo, correoBoleto, correoContacto, correoInvitacion, correoRecuperar,
  correoReservaConfirmada, correoReservaCancelada, correoEstadoCuenta,
};
