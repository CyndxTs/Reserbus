const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const LOGO_PNG_BASE64 = require('../lib/logoPdf');

// Boleto en PDF (A4): marco, cabecera con el logo, "imagen del viaje" (ruta con un bus dibujado),
// recorrido, pasajeros y asientos, total con código de barras y mensajes importantes.
// Todo se dibuja con vectores: no depende de fuentes ni de imágenes externas (sirve en Vercel).
const A4 = { w: 595.28, h: 841.89 };
const M = 34;                                    // margen interior del marco
const C = {
  marca: rgb(0.31, 0.184, 0.941),                // #4f2ff0
  marcaOscura: rgb(0.184, 0.106, 0.659),         // #2f1ba8
  suave: rgb(0.914, 0.898, 1),                   // #e9e5ff
  niebla: rgb(0.965, 0.961, 1),                  // #f6f5ff
  tinta: rgb(0.106, 0.086, 0.278),               // #1b1647
  tintaSuave: rgb(0.365, 0.345, 0.565),          // #5d5890
  senal: rgb(1, 0.353, 0.122),                   // #ff5a1f
  senalSuave: rgb(1, 0.914, 0.875),              // #ffe9df
  verde: rgb(0.02, 0.37, 0.27),
  verdeSuave: rgb(0.82, 0.98, 0.9),
  blanco: rgb(1, 1, 1),
};
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const codigoReserva = (id) => `RB-${String(id).padStart(6, '0')}`;
const soles = (n) => `S/ ${Number(n).toFixed(2)}`;

// Hora local del terminal = UTC + desfase del país
function local(fecha, desfaseMin) {
  const d = new Date(new Date(fecha).getTime() + (desfaseMin || 0) * 60000);
  const p = (n) => String(n).padStart(2, '0');
  return {
    hora: `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`,
    dia: `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]} ${d.getUTCFullYear()}`,
    corto: `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`,
  };
}

// Las fuentes estándar de PDF solo codifican Latin-1 (acentos y ñ sí): lo demás se reemplaza
const REEMPLAZOS = { '→': '>', '–': '-', '—': '-', '’': "'", '‘': "'", '“': '"', '”': '"', '…': '...', '•': '-', '·': '-' };
const limpiar = (t) => String(t ?? '').replace(/[^\x20-\x7E\xA0-\xFF]/g, (c) => REEMPLAZOS[c] ?? '?').replace(/\xB7/g, '-');

async function generarBoletoPdf(viaje, { nombreViajero } = {}) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${viaje.estado === 'CONFIRMADO' ? 'Boleto' : 'Resumen de reserva'} Reserbus ${codigoReserva(viaje.id)}`);
  pdf.setAuthor('Reserbus');
  pdf.setCreator('Reserbus');
  const fuente = await pdf.embedFont(StandardFonts.Helvetica);
  const negrita = await pdf.embedFont(StandardFonts.HelveticaBold);
  const logo = await pdf.embedPng(Buffer.from(LOGO_PNG_BASE64, 'base64'));

  let page;
  let y;                                         // distancia desde el borde SUPERIOR de la página

  // ---- primitivas (coordenadas "desde arriba") ----
  const Y = (top) => A4.h - top;
  const ancho = (t, size, f = fuente) => f.widthOfTextAtSize(limpiar(t), size);
  function ajustar(t, size, f, max) {
    let s = limpiar(t);
    if (!max || f.widthOfTextAtSize(s, size) <= max) return s;
    while (s.length > 1 && f.widthOfTextAtSize(`${s}...`, size) > max) s = s.slice(0, -1);
    return `${s}...`;
  }
  function texto(t, x, top, { size = 10, f = fuente, color = C.tinta, max, align = 'left' } = {}) {
    const s = ajustar(t, size, f, max);
    const w = f.widthOfTextAtSize(s, size);
    const px = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    page.drawText(s, { x: px, y: Y(top) - size * 0.8, size, font: f, color });
    return w;
  }
  function envolver(t, size, f, max) {
    const palabras = limpiar(t).split(/\s+/);
    const lineas = []; let actual = '';
    for (const p of palabras) {
      const prueba = actual ? `${actual} ${p}` : p;
      if (f.widthOfTextAtSize(prueba, size) <= max || !actual) actual = prueba; else { lineas.push(actual); actual = p; }
    }
    if (actual) lineas.push(actual);
    return lineas;
  }
  function rect(x, top, w, h, { color, borde, grosor = 1, r = 0 } = {}) {
    if (!r) { page.drawRectangle({ x, y: Y(top) - h, width: w, height: h, color, borderColor: borde, borderWidth: borde ? grosor : 0 }); return; }
    const d = `M ${r} 0 H ${w - r} Q ${w} 0 ${w} ${r} V ${h - r} Q ${w} ${h} ${w - r} ${h} H ${r} Q 0 ${h} 0 ${h - r} V ${r} Q 0 0 ${r} 0 Z`;
    page.drawSvgPath(d, { x, y: Y(top), color, borderColor: borde, borderWidth: borde ? grosor : 0 });
  }
  const circulo = (cx, top, r, color, borde, grosor = 1) =>
    page.drawCircle({ x: cx, y: Y(top), size: r, color, borderColor: borde, borderWidth: borde ? grosor : 0 });
  const linea = (x1, t1, x2, t2, color = C.suave, grosor = 1, dash) =>
    page.drawLine({ start: { x: x1, y: Y(t1) }, end: { x: x2, y: Y(t2) }, color, thickness: grosor, ...(dash && { dashArray: dash }) });

  function marco() {
    rect(18, 18, A4.w - 36, A4.h - 36, { borde: C.marca, grosor: 2.5, r: 22, color: C.blanco });
    rect(25, 25, A4.w - 50, A4.h - 50, { borde: C.suave, grosor: 1, r: 17 });
  }
  function paginaNueva(continuacion) {
    page = pdf.addPage([A4.w, A4.h]);
    marco();
    y = M + 4;
    if (continuacion) {
      rect(M - 4, y, A4.w - 2 * M + 8, 30, { color: C.marca, r: 10 });
      texto('reserbus', M + 8, y + 8, { size: 13, f: negrita, color: C.blanco });
      texto(`Boleto ${codigoReserva(viaje.id)} (continuación)`, A4.w - M - 8, y + 9, { size: 10, color: C.blanco, align: 'right' });
      y += 44;
    }
  }
  const necesita = (alto) => { if (y + alto > A4.h - M - 8) paginaNueva(true); };

  // ---- bus dibujado (de lado, mira a la derecha) ----
  function bus(x, top, escala = 1) {
    const s = escala;
    const cuerpoH = 24 * s;
    rect(x, top, 62 * s, cuerpoH, { color: C.blanco, borde: C.marca, grosor: 1.2, r: 7 * s });
    rect(x, top + cuerpoH - 8 * s, 62 * s, 8 * s, { color: C.marca, r: 3 * s });
    linea(x + 3 * s, top + cuerpoH - 9 * s, x + 59 * s, top + cuerpoH - 9 * s, C.senal, 1.4);
    for (let i = 0; i < 5; i++) rect(x + (5 + i * 9) * s, top + 5 * s, 7 * s, 7 * s, { color: C.tinta, r: 1.5 * s });
    rect(x + 52 * s, top + 4 * s, 7 * s, 9 * s, { color: C.tinta, r: 1.5 * s });
    rect(x + 60 * s, top + cuerpoH - 14 * s, 3 * s, 4 * s, { color: C.senal });
    for (const cx of [14, 48]) { circulo(x + cx * s, top + cuerpoH, 5 * s, C.tinta); circulo(x + cx * s, top + cuerpoH, 2 * s, C.marca); }
  }

  // ======================= PÁGINA 1 =======================
  paginaNueva(false);
  const anchoUtil = A4.w - 2 * M;

  // Cabecera con logo
  rect(M - 4, y, anchoUtil + 8, 78, { color: C.marca, r: 16 });
  rect(M + 8, y + 15, 48, 48, { color: C.marcaOscura, r: 12 });
  page.drawImage(logo, { x: M + 12, y: Y(y + 15) - 44, width: 40, height: 40 });
  texto('reserbus', M + 66, y + 20, { size: 26, f: negrita, color: C.blanco });
  texto('Tu asiento, tu ruta, sin colas', M + 66, y + 50, { size: 10, color: C.suave });
  const esBoleto = viaje.estado === 'CONFIRMADO';
  texto(esBoleto ? 'BOLETO DE VIAJE' : 'RESUMEN DE RESERVA', A4.w - M - 8, y + 18, { size: 9, f: negrita, color: C.suave, align: 'right' });
  texto(codigoReserva(viaje.id), A4.w - M - 8, y + 33, { size: 20, f: negrita, color: C.blanco, align: 'right' });
  rect(A4.w - M - 8 - 62, y + 58, 62, 14, { color: C.senal, r: 7 });
  texto(viaje.estado, A4.w - M - 8 - 31, y + 61, { size: 8, f: negrita, color: C.tinta, align: 'center' });
  y += 94;

  // Una reserva sin confirmar (o cancelada/expirada) es solo un resumen: no sirve para abordar
  if (!esBoleto) {
    const aviso = viaje.estado === 'PENDIENTE'
      ? 'Resumen de una reserva PENDIENTE: no es válido para abordar hasta que la confirmes.'
      : `Esta reserva está ${viaje.estado}: no es válida para abordar.`;
    rect(M - 4, y, anchoUtil + 8, 28, { color: C.senalSuave, borde: C.senal, grosor: 1.2, r: 10 });
    texto(aviso, A4.w / 2, y + 9, { size: 9.5, f: negrita, align: 'center', max: anchoUtil - 20 });
    y += 40;
  }

  // "Imagen del viaje": ruta con puntos y un bus
  const tramos = viaje.tramos;
  const primero = tramos[0], ultimo = tramos[tramos.length - 1];
  const paradas = [{ nombre: primero.origen, t: local(primero.salida_estimada, primero.desfase_origen) }];
  tramos.forEach((t, i) => {
    const sig = tramos[i + 1];
    const cambia = sig && (sig.placa !== t.placa || sig.empresa !== t.empresa);
    if (!sig || cambia) paradas.push({ nombre: t.destino, t: local(t.llegada_estimada, t.desfase_destino), trasbordo: !!sig });
  });
  const altoImg = 150;
  rect(M - 4, y, anchoUtil + 8, altoImg, { color: C.niebla, borde: C.suave, grosor: 1, r: 16 });
  const x0 = M + 28, x1 = A4.w - M - 28;
  const yLinea = y + 82;
  texto(primero.origen, M + 14, y + 14, { size: 17, f: negrita, max: anchoUtil / 2 - 40 });
  texto(ultimo.destino, A4.w - M - 14, y + 14, { size: 17, f: negrita, max: anchoUtil / 2 - 40, align: 'right' });
  texto(`${paradas[0].t.dia}  ${paradas[0].t.hora}`, M + 14, y + 36, { size: 10, color: C.tintaSuave });
  const llegada = local(ultimo.llegada_estimada, ultimo.desfase_destino);
  texto(`${llegada.dia}  ${llegada.hora}`, A4.w - M - 14, y + 36, { size: 10, color: C.tintaSuave, align: 'right' });
  linea(x0, yLinea, x1, yLinea, C.marca, 3);
  const posX = (i) => x0 + ((x1 - x0) * i) / Math.max(paradas.length - 1, 1);
  paradas.forEach((p, i) => {
    const px = posX(i);
    const extremo = i === 0 || i === paradas.length - 1;
    circulo(px, yLinea, extremo ? 7 : 6, extremo ? (i === 0 ? C.blanco : C.marca) : C.senal, extremo ? C.marca : C.blanco, extremo ? 3 : 2);
    const lado = i === 0 ? 'left' : i === paradas.length - 1 ? 'right' : 'center';
    const tx = lado === 'left' ? px - 6 : lado === 'right' ? px + 6 : px;
    texto(p.nombre, tx, yLinea + 14, { size: 8.5, f: negrita, max: 150, align: lado });
    texto(`${p.t.corto} ${p.t.hora}`, tx, yLinea + 26, { size: 8, color: C.tintaSuave, align: lado });
    if (p.trasbordo) texto('trasbordo', tx, yLinea + 37, { size: 7.5, f: negrita, color: C.senal, align: lado });
  });
  bus(x0 + (x1 - x0) * 0.3 - 31, yLinea - 32, 1);   // entre puntos: no tapa fechas ni trasbordos
  const duracion = Math.round((new Date(ultimo.llegada_estimada) - new Date(primero.salida_estimada)) / 60000);
  texto(`${Math.floor(duracion / 60)} h ${duracion % 60} min de viaje`, A4.w / 2, y + altoImg - 18, { size: 9, f: negrita, color: C.tintaSuave, align: 'center' });
  y += altoImg + 14;

  // Datos de la reserva
  const emitido = local(viaje.creado_en, primero.desfase_origen);
  rect(M - 4, y, anchoUtil + 8, 44, { color: C.blanco, borde: C.suave, grosor: 1, r: 12 });
  const colW = (anchoUtil + 8) / 3;
  [['Titular', nombreViajero || '-'], ['Reserva emitida', `${emitido.corto}, ${emitido.hora}`], ['Total de la reserva', soles(viaje.total)]].forEach(([k, v], i) => {
    texto(k, M - 4 + colW * i + 14, y + 9, { size: 8, color: C.tintaSuave });
    texto(v, M - 4 + colW * i + 14, y + 22, { size: 11, f: negrita, max: colW - 24 });
  });
  y += 56;

  // Recorrido
  texto('Recorrido', M, y, { size: 13, f: negrita, color: C.marca });
  y += 24;
  tramos.forEach((t, i) => {
    necesita(76);
    const sig = tramos[i + 1];
    const sale = local(t.salida_estimada, t.desfase_origen), llega = local(t.llegada_estimada, t.desfase_destino);
    texto(sale.hora, M + 4, y, { size: 12, f: negrita });
    texto(sale.corto, M + 4, y + 15, { size: 8, color: C.tintaSuave });
    circulo(M + 80, y + 7, 5, C.blanco, C.marca, 2.5);
    linea(M + 80, y + 13, M + 80, y + 46, C.suave, 2);
    texto(t.origen, M + 96, y, { size: 11, f: negrita, max: anchoUtil - 110 });
    texto(`${t.empresa}  -  Bus ${t.placa}`, M + 96, y + 15, { size: 9, color: C.tintaSuave, max: anchoUtil - 110 });
    texto(llega.hora, M + 4, y + 40, { size: 12, f: negrita });
    texto(llega.corto, M + 4, y + 55, { size: 8, color: C.tintaSuave });
    circulo(M + 80, y + 47, 5, C.marca, C.marca, 2.5);
    texto(t.destino, M + 96, y + 40, { size: 11, f: negrita, max: anchoUtil - 110 });
    y += 70;
    if (sig && (sig.placa !== t.placa || sig.empresa !== t.empresa)) {
      const espera = Math.round((new Date(sig.salida_estimada) - new Date(t.llegada_estimada)) / 60000);
      necesita(30);
      rect(M + 96, y - 8, 330, 22, { color: C.senalSuave, r: 11 });
      texto(`Trasbordo en ${t.destino}${espera > 0 ? `: espera de ${espera} min` : ''}`, M + 108, y - 3, { size: 9, f: negrita, color: C.tinta, max: 305 });
      y += 26;
    }
  });
  y += 10;

  // Pasajeros y asientos
  necesita(60);
  texto('Pasajeros y asientos', M, y, { size: 13, f: negrita, color: C.marca });
  y += 22;
  viaje.pasajeros.forEach((p, ip) => {
    const filas = p.asientos.length;
    const alto = 42 + filas * 17;
    necesita(alto + 10);
    rect(M - 4, y, anchoUtil + 8, alto, { color: C.blanco, borde: C.suave, grosor: 1, r: 12 });
    rect(M + 6, y + 10, 26, 26, { color: C.marca, r: 8 });
    texto(`P${ip + 1}`, M + 19, y + 17, { size: 10, f: negrita, color: C.blanco, align: 'center' });
    texto(`${p.nombres} ${p.apellidos}`, M + 42, y + 11, { size: 11.5, f: negrita, max: anchoUtil - 60 });
    texto(`${p.tipo_documento} ${p.numero_documento}`, M + 42, y + 26, { size: 9, color: C.tintaSuave });
    p.asientos.forEach((a, k) => {
      const t = tramos.find((x) => x.id_tramo_programado === a.id_tramo_programado);
      const fila = y + 42 + k * 17;
      rect(M + 6, fila - 2, 36, 15, { color: C.senal, r: 5 });
      texto(a.codigo_asiento, M + 24, fila + 1, { size: 9, f: negrita, color: C.tinta, align: 'center' });
      texto(`${t ? `${t.origen} a ${t.destino}` : ''}  -  ${a.tipo_asiento}`, M + 52, fila + 1, { size: 9, max: anchoUtil - 150 });
      texto(soles(a.precio), A4.w - M - 12, fila + 1, { size: 9, f: negrita, align: 'right' });
    });
    y += alto + 8;
  });

  // Total + código de barras
  necesita(96);
  rect(M - 4, y, anchoUtil + 8, 74, { color: C.suave, r: 14 });
  texto('TOTAL', M + 12, y + 14, { size: 9, f: negrita, color: C.tintaSuave });
  texto(soles(viaje.total), M + 12, y + 30, { size: 24, f: negrita });
  let bx = A4.w - M - 12 - 190;
  for (let i = 0; i < 46; i++) {
    const w = 1 + Math.floor((((viaje.id + 7) * 9301 + i * 49297) % 233280) / 233280 * 3);
    page.drawRectangle({ x: bx, y: Y(y + 56), width: w, height: 40, color: C.tinta });
    bx += w + 2;
  }
  texto(codigoReserva(viaje.id), A4.w - M - 12 - 95, y + 60, { size: 8, f: negrita, color: C.tintaSuave, align: 'center' });
  y += 86;

  // Mensajes importantes
  const mensajes = [
    'Presenta al abordar el documento de identidad que figura en este boleto (el mismo que registraste).',
    'Llega al terminal al menos 30 minutos antes de la hora de salida.',
    'Los horarios son estimados y están en la hora local de cada terminal. Pueden variar por tráfico o clima.',
    'Cada pasajero viaja en el asiento que tiene asignado en cada tramo. El equipaje depende de la política de cada empresa.',
    'Si hay trasbordo, la salida del siguiente bus no espera: confirma el terminal y el horario del siguiente tramo.',
    'Puedes cancelar la reserva completa desde "Mis viajes" antes de la salida.',
  ];
  const lineasMsg = mensajes.map((m) => envolver(m, 8.5, fuente, anchoUtil - 50));
  const altoMsg = 38 + lineasMsg.reduce((s, l) => s + l.length * 11.5 + 4, 0);
  necesita(altoMsg + 10);
  rect(M - 4, y, anchoUtil + 8, altoMsg, { color: C.senalSuave, r: 14 });
  rect(M - 4, y + 12, 5, altoMsg - 24, { color: C.senal });
  texto('Mensajes importantes', M + 14, y + 14, { size: 11.5, f: negrita });
  let ym = y + 34;
  lineasMsg.forEach((ls) => {
    circulo(M + 20, ym + 5, 2, C.senal);
    ls.forEach((l, k) => texto(l, M + 32, ym + k * 11.5, { size: 8.5 }));
    ym += ls.length * 11.5 + 4;
  });
  y += altoMsg + 14;

  // Pie en todas las páginas
  pdf.getPages().forEach((pg, i, todas) => {
    page = pg;
    texto('Reserbus  -  Proyecto académico PUCP. Datos de prueba, sin pasarela de pago.', A4.w / 2, A4.h - 42, { size: 8, color: C.tintaSuave, align: 'center' });
    if (todas.length > 1) texto(`${i + 1} / ${todas.length}`, A4.w - M - 4, A4.h - 42, { size: 8, color: C.tintaSuave, align: 'right' });
  });

  return Buffer.from(await pdf.save());
}

module.exports = { generarBoletoPdf, codigoReserva };
