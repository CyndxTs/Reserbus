const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const LOGO_PNG_BASE64 = require('./logoPdf');

// Documento PDF de reportes (manifiesto, ventas, listados, historial) con el mismo estilo del boleto:
// marco índigo, cabecera con el logo, tablas con encabezado que se repite en cada página y pie numerado.
//   const doc = await crearDocumento({ titulo, subtitulo, meta: [['Empresa', 'X'], ...], horizontal: false });
//   doc.kpis([{ etiqueta, valor }]); doc.seccion('Título'); doc.tabla({ columnas, filas }); doc.parrafo('...');
//   const buffer = await doc.finalizar();
// columnas: [{ titulo, ancho (proporción), alinear: 'left'|'right'|'center' }]; filas: arreglo de arreglos de texto.
const C = {
  marca: rgb(0.31, 0.184, 0.941),
  marcaOscura: rgb(0.184, 0.106, 0.659),
  suave: rgb(0.914, 0.898, 1),
  niebla: rgb(0.965, 0.961, 1),
  tinta: rgb(0.106, 0.086, 0.278),
  tintaSuave: rgb(0.365, 0.345, 0.565),
  senal: rgb(1, 0.353, 0.122),
  senalSuave: rgb(1, 0.914, 0.875),
  blanco: rgb(1, 1, 1),
};
const REEMPLAZOS = { '→': '>', '–': '-', '—': '-', '’': "'", '‘': "'", '“': '"', '”': '"', '…': '...', '•': '-', '·': '-' };
// Las fuentes estándar de PDF solo codifican Latin-1 (acentos y ñ sí): lo demás se reemplaza
const limpiar = (t) => String(t ?? '').replace(/[^\x20-\x7E\xA0-\xFF]/g, (c) => REEMPLAZOS[c] ?? '?').replace(/\xB7/g, '-');

async function crearDocumento({ titulo, subtitulo = '', meta = [], horizontal = false }) {
  const W = horizontal ? 841.89 : 595.28;
  const H = horizontal ? 595.28 : 841.89;
  const M = 34;
  const anchoUtil = W - 2 * M;
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${titulo} - Reserbus`);
  pdf.setAuthor('Reserbus');
  pdf.setCreator('Reserbus');
  const fuente = await pdf.embedFont(StandardFonts.Helvetica);
  const negrita = await pdf.embedFont(StandardFonts.HelveticaBold);
  const logo = await pdf.embedPng(Buffer.from(LOGO_PNG_BASE64, 'base64'));
  let page; let y;

  const Y = (top) => H - top;
  function ajustar(t, size, f, max) {
    let s = limpiar(t);
    if (!max || f.widthOfTextAtSize(s, size) <= max) return s;
    while (s.length > 1 && f.widthOfTextAtSize(`${s}...`, size) > max) s = s.slice(0, -1);
    return `${s}...`;
  }
  function texto(t, x, top, { size = 9, f = fuente, color = C.tinta, max, align = 'left' } = {}) {
    const s = ajustar(t, size, f, max);
    const w = f.widthOfTextAtSize(s, size);
    const px = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    page.drawText(s, { x: px, y: Y(top) - size * 0.8, size, font: f, color });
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

  function marco() {
    rect(18, 18, W - 36, H - 36, { borde: C.marca, grosor: 2.5, r: 22, color: C.blanco });
    rect(25, 25, W - 50, H - 50, { borde: C.suave, grosor: 1, r: 17 });
  }
  let alNuevaPagina = null;      // la tabla en curso repite su encabezado
  function paginaNueva(continuacion) {
    page = pdf.addPage([W, H]);
    marco();
    y = M + 4;
    if (continuacion) {
      rect(M - 4, y, anchoUtil + 8, 30, { color: C.marca, r: 10 });
      texto('reserbus', M + 8, y + 8, { size: 13, f: negrita, color: C.blanco });
      texto(`${titulo} (continuación)`, W - M - 8, y + 9, { size: 10, color: C.blanco, align: 'right', max: anchoUtil - 120 });
      y += 44;
      if (alNuevaPagina) alNuevaPagina();
    }
  }
  const limite = () => H - M - 22;
  const necesita = (alto) => { if (y + alto > limite()) paginaNueva(true); };

  // ---- cabecera de la primera página ----
  paginaNueva(false);
  rect(M - 4, y, anchoUtil + 8, 72, { color: C.marca, r: 16 });
  rect(M + 8, y + 12, 48, 48, { color: C.marcaOscura, r: 12 });
  page.drawImage(logo, { x: M + 12, y: Y(y + 12) - 44, width: 40, height: 40 });
  texto('reserbus', M + 66, y + 14, { size: 22, f: negrita, color: C.blanco });
  texto('Reporte', M + 66, y + 42, { size: 9.5, color: C.suave });
  texto(titulo, W - M - 8, y + 16, { size: 17, f: negrita, color: C.blanco, align: 'right', max: anchoUtil - 200 });
  if (subtitulo) texto(subtitulo, W - M - 8, y + 42, { size: 9.5, color: C.suave, align: 'right', max: anchoUtil - 200 });
  y += 86;
  if (meta.length) {
    const porFila = horizontal ? 4 : 3;
    const filasMeta = Math.ceil(meta.length / porFila);
    const colW = (anchoUtil + 8) / porFila;
    rect(M - 4, y, anchoUtil + 8, filasMeta * 34 + 8, { color: C.blanco, borde: C.suave, r: 12 });
    meta.forEach(([k, v], i) => {
      const fx = M - 4 + colW * (i % porFila) + 14, fy = y + 9 + Math.floor(i / porFila) * 34;
      texto(k, fx, fy, { size: 7.5, color: C.tintaSuave });
      texto(v, fx, fy + 12, { size: 10.5, f: negrita, max: colW - 24 });
    });
    y += filasMeta * 34 + 22;
  }

  const api = {
    // Fila de indicadores grandes
    kpis(lista) {
      const n = lista.length; const gap = 8;
      const w = (anchoUtil + 8 - gap * (n - 1)) / n;
      necesita(62);
      lista.forEach((k, i) => {
        const x = M - 4 + i * (w + gap);
        rect(x, y, w, 52, { color: i === 0 ? C.suave : C.niebla, r: 12 });
        texto(k.etiqueta, x + 12, y + 10, { size: 7.5, f: negrita, color: C.tintaSuave, max: w - 20 });
        texto(k.valor, x + 12, y + 25, { size: 15, f: negrita, max: w - 20 });
      });
      y += 66;
    },
    seccion(t) {
      necesita(46);
      y += 4;
      texto(t, M, y, { size: 12.5, f: negrita, color: C.marca });
      y += 22;
    },
    parrafo(t, { color = C.tintaSuave, size = 9 } = {}) {
      const lineas = envolver(t, size, fuente, anchoUtil);
      lineas.forEach((l) => { necesita(size + 5); texto(l, M, y, { size, color }); y += size + 4; });
      y += 6;
    },
    aviso(t) {
      const lineas = envolver(t, 9, negrita, anchoUtil - 28);
      const alto = 14 + lineas.length * 12;
      necesita(alto + 8);
      rect(M - 4, y, anchoUtil + 8, alto, { color: C.senalSuave, borde: C.senal, grosor: 1, r: 10 });
      lineas.forEach((l, i) => texto(l, M + 10, y + 8 + i * 12, { size: 9, f: negrita }));
      y += alto + 12;
    },
    tabla({ columnas, filas, vacio = 'Sin datos para mostrar.', total }) {
      const suma = columnas.reduce((s, c) => s + (c.ancho || 1), 0);
      const anchos = columnas.map(c => ((c.ancho || 1) / suma) * (anchoUtil + 8));
      const xs = anchos.reduce((acc, w, i) => [...acc, i ? acc[i - 1] + anchos[i - 1] : M - 4], []);
      const pad = 6; const altoFila = 18;
      const celda = (v, i, top, f, color) => {
        const c = columnas[i];
        const al = c.alinear || 'left';
        const x = al === 'right' ? xs[i] + anchos[i] - pad : al === 'center' ? xs[i] + anchos[i] / 2 : xs[i] + pad;
        texto(v, x, top, { size: 8, f, color, align: al, max: anchos[i] - pad * 2 });
      };
      const encabezado = () => {
        rect(M - 4, y, anchoUtil + 8, 20, { color: C.tinta, r: 6 });
        columnas.forEach((c, i) => celda(c.titulo, i, y + 6.5, negrita, C.blanco));
        y += 22;
      };
      necesita(48);
      encabezado();
      alNuevaPagina = encabezado;
      if (!filas.length) {
        texto(vacio, M + 4, y + 6, { size: 8.5, color: C.tintaSuave });
        y += 24;
      }
      filas.forEach((f, n) => {
        necesita(altoFila);
        if (n % 2 === 1) rect(M - 4, y - 1, anchoUtil + 8, altoFila, { color: C.niebla });
        f.forEach((v, i) => celda(v, i, y + 4.5, fuente, C.tinta));
        y += altoFila;
      });
      if (total) {
        necesita(altoFila + 4);
        rect(M - 4, y, anchoUtil + 8, altoFila + 2, { color: C.suave, r: 6 });
        total.forEach((v, i) => celda(v, i, y + 5.5, negrita, C.tinta));
        y += altoFila + 4;
      }
      alNuevaPagina = null;
      y += 12;
    },
    async finalizar() {
      const ahora = new Date(Date.now() - 5 * 3600000);
      const p = (n) => String(n).padStart(2, '0');
      const generado = `Generado el ${p(ahora.getUTCDate())}/${p(ahora.getUTCMonth() + 1)}/${ahora.getUTCFullYear()} ${p(ahora.getUTCHours())}:${p(ahora.getUTCMinutes())} (hora de Perú)`;
      pdf.getPages().forEach((pg, i, todas) => {
        page = pg;
        texto(`Reserbus  -  ${generado}`, M, H - 42, { size: 7.5, color: C.tintaSuave });
        texto(`${i + 1} / ${todas.length}`, W - M - 4, H - 42, { size: 7.5, color: C.tintaSuave, align: 'right' });
      });
      return Buffer.from(await pdf.save());
    },
  };
  return api;
}

const enviarPdf = (res, buffer, nombre) => res.set({
  'Content-Type': 'application/pdf',
  'Content-Disposition': `attachment; filename="${nombre}"`,
  'Cache-Control': 'no-store',
}).send(buffer);

module.exports = { crearDocumento, enviarPdf };
