const { crearDocumento } = require('../lib/pdfDocumento');
const { consultar } = require('../lib/sql');

// PDFs de reportes: manifiesto de una salida, ventas de la empresa, listados del administrador
// e historial del viajero. Las horas se muestran en hora de Perú.
const soles = (n) => `S/ ${Number(n || 0).toFixed(2)}`;
const pct = (n) => `${((n || 0) * 100).toFixed((n || 0) < 0.1 ? 1 : 0)}%`;
const p2 = (n) => String(n).padStart(2, '0');
function local(fecha, desfase = -300) {
  if (!fecha) return '-';
  const d = new Date(new Date(fecha).getTime() + desfase * 60000);
  return `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`;
}
const hora = (f) => local(f).slice(11);
const fechaCorta = (iso) => { const [y, m, d] = String(iso).split('-'); return `${d}/${m}/${y}`; };
const codigoReserva = (id) => `RB-${String(id).padStart(6, '0')}`;

async function manifiestoPdf(s) {
  const doc = await crearDocumento({
    titulo: 'Manifiesto de pasajeros',
    subtitulo: `${s.ruta}`,
    horizontal: true,
    meta: [
      ['Empresa', s.empresa], ['Bus', `${s.placa} - ${s.tipo_bus}`], ['Salida', local(s.tramos[0].salida_estimada)],
      ['Llegada', local(s.tramos[s.tramos.length - 1].llegada_estimada)],
      ['Choferes', (s.choferes || []).map(c => c.nombre).join(', ') || 'Sin asignar'],
      ['Pasajeros', String(s.manifiesto.length)], ['Asientos', String(s.total_asientos)],
    ],
  });
  doc.seccion('Recorrido');
  doc.tabla({
    columnas: [{ titulo: '#', ancho: 0.4, alinear: 'center' }, { titulo: 'Origen', ancho: 3 }, { titulo: 'Destino', ancho: 3 },
      { titulo: 'Salida', ancho: 1.6 }, { titulo: 'Llegada', ancho: 1.6 }, { titulo: 'Salida real', ancho: 1.6 }, { titulo: 'Llegada real', ancho: 1.6 },
      { titulo: 'Ocupados', ancho: 1, alinear: 'right' }],
    filas: s.tramos.map((t, i) => [String(i + 1), t.origen, t.destino, local(t.salida_estimada), local(t.llegada_estimada),
      t.salida_real ? local(t.salida_real) : '-', t.llegada_real ? local(t.llegada_real) : '-', `${t.ocupados}/${s.total_asientos}`]),
  });
  doc.seccion('Pasajeros');
  const varios = s.tramos.length > 1;
  doc.tabla({
    columnas: [
      { titulo: 'Asiento', ancho: varios ? 1.5 : 0.9 }, { titulo: 'Pasajero', ancho: 3.2 }, { titulo: 'Documento', ancho: 1.6 },
      { titulo: 'Sube en', ancho: 2.4 }, { titulo: 'Baja en', ancho: 2.4 }, { titulo: 'Reserva', ancho: 1.2 }, { titulo: 'Estado', ancho: 1.2 },
    ],
    filas: s.manifiesto.map(p => [
      [...new Set(p.asientos.map(a => a.codigo))].join(', '), `${p.apellidos}, ${p.nombres}`, `${p.tipo_documento} ${p.numero_documento}`,
      p.sube, p.baja, codigoReserva(p.id_viaje), p.estado === 'CONFIRMADO' ? 'Confirmado' : 'Pendiente',
    ]),
    vacio: 'Todavía no hay pasajeros en esta salida.',
  });
  if (s.manifiesto.some(p => p.estado !== 'CONFIRMADO')) {
    doc.aviso('Los pasajeros "Pendiente" tienen el asiento retenido 10 minutos: si no confirman, el asiento se libera.');
  }
  doc.parrafo('Verifica el documento de identidad de cada pasajero al abordar. El asiento puede cambiar entre tramos si el pasajero reservó así.');
  return doc.finalizar();
}

async function ventasPdf(empresa, v) {
  const doc = await crearDocumento({
    titulo: 'Reporte de ventas',
    subtitulo: `${empresa} - ${fechaCorta(v.desde)} al ${fechaCorta(v.hasta)}`,
    meta: [['Empresa', empresa], ['Desde', fechaCorta(v.desde)], ['Hasta', fechaCorta(v.hasta)]],
  });
  doc.kpis([
    { etiqueta: 'INGRESOS', valor: soles(v.ingresos) }, { etiqueta: 'BOLETOS', valor: String(v.boletos) },
    { etiqueta: 'RESERVAS', valor: String(v.reservas) }, { etiqueta: 'OCUPACIÓN', valor: pct(v.ocupacion) },
  ]);
  doc.parrafo(`Se cuentan solo reservas confirmadas, por fecha de salida del tramo. ${v.cancelaciones} reserva(s) cancelada(s) en el periodo. ${v.tramos_operados} tramos programados en el rango.`);
  doc.seccion('Por ruta');
  doc.tabla({
    columnas: [{ titulo: 'Ruta', ancho: 5 }, { titulo: 'Reservas', ancho: 1, alinear: 'right' }, { titulo: 'Boletos', ancho: 1, alinear: 'right' }, { titulo: 'Ingresos', ancho: 1.4, alinear: 'right' }],
    filas: v.por_ruta.map(r => [r.ruta, String(r.reservas), String(r.boletos), soles(r.ingresos)]),
    total: v.por_ruta.length ? ['Total', String(v.reservas), String(v.boletos), soles(v.ingresos)] : null,
    vacio: 'Sin ventas confirmadas en este rango.',
  });
  doc.seccion('Por bus');
  doc.tabla({
    columnas: [{ titulo: 'Placa', ancho: 1.2 }, { titulo: 'Tipo de bus', ancho: 2.5 }, { titulo: 'Boletos', ancho: 1, alinear: 'right' }, { titulo: 'Ingresos', ancho: 1.3, alinear: 'right' }],
    filas: v.por_bus.map(b => [b.placa, b.tipo_bus, String(b.boletos), soles(b.ingresos)]),
    vacio: 'Sin ventas confirmadas en este rango.',
  });
  doc.seccion('Por día de salida');
  doc.tabla({
    columnas: [{ titulo: 'Fecha', ancho: 2 }, { titulo: 'Boletos', ancho: 1, alinear: 'right' }, { titulo: 'Ingresos', ancho: 1.3, alinear: 'right' }],
    filas: v.por_dia.map(d => [fechaCorta(d.fecha), String(d.boletos), soles(d.ingresos)]),
    vacio: 'Sin ventas confirmadas en este rango.',
  });
  return doc.finalizar();
}

// Listados del administrador: empresas | usuarios | terminales | tramos
async function listadoAdminPdf(tipo, datos) {
  if (tipo === 'empresas') {
    const doc = await crearDocumento({ titulo: 'Empresas', subtitulo: `${datos.length} empresas registradas`, horizontal: true });
    doc.tabla({
      columnas: [{ titulo: 'Empresa', ancho: 3 }, { titulo: 'Estado', ancho: 1.1 }, { titulo: 'Buses', ancho: 0.9, alinear: 'right' },
        { titulo: 'Rutas', ancho: 0.9, alinear: 'right' }, { titulo: 'Planes activos', ancho: 1.3, alinear: 'right' },
        { titulo: 'Administrativos', ancho: 1.4, alinear: 'right' }, { titulo: 'Choferes', ancho: 1, alinear: 'right' }, { titulo: 'Próxima salida', ancho: 1.8 }],
      filas: datos.map(e => [e.nombre, e.activa ? 'Activa' : 'Desactivada', String(e.buses), String(e.rutas), String(e.planes_activos),
        String(e.administrativos), String(e.choferes), e.proxima_salida ? local(e.proxima_salida) : '-']),
    });
    return doc.finalizar();
  }
  if (tipo === 'usuarios') {
    const doc = await crearDocumento({ titulo: 'Usuarios', subtitulo: `${datos.length} usuarios`, horizontal: true });
    const rol = (u) => u.tipo === 'ADMINISTRADOR' ? 'Administrador' : u.tipo === 'VIAJERO' ? 'Viajero' : u.subtipo === 'CHOFER' ? 'Chofer' : 'Administrativo';
    doc.tabla({
      columnas: [{ titulo: 'Nombre', ancho: 3 }, { titulo: 'Rol', ancho: 1.3 }, { titulo: 'Empresa', ancho: 2 }, { titulo: 'Correo', ancho: 3.2 },
        { titulo: 'Teléfono', ancho: 1.4 }, { titulo: 'Estado', ancho: 1.2 }],
      filas: datos.map(u => [`${u.apellidos || ''}, ${u.nombres}`.replace(/^, /, ''), rol(u), u.empresa || '-', u.correo || '-',
        u.telefono ? `+${u.codigo_telefono} ${u.telefono}` : '-', u.activo ? 'Activo' : 'Deshabilitado']),
    });
    return doc.finalizar();
  }
  if (tipo === 'terminales') {
    const doc = await crearDocumento({ titulo: 'Terminales', subtitulo: `${datos.length} terminales`, horizontal: true });
    doc.tabla({
      columnas: [{ titulo: 'Departamento', ancho: 1.6 }, { titulo: 'Terminal', ancho: 3 }, { titulo: 'Dirección', ancho: 5 }, { titulo: 'Tramos', ancho: 0.8, alinear: 'right' }],
      filas: datos.map(t => [t.departamento, t.nombre, t.direccion, String(t.tramos)]),
    });
    return doc.finalizar();
  }
  const doc = await crearDocumento({ titulo: 'Tramos', subtitulo: `${datos.length} tramos`, horizontal: true });
  doc.tabla({
    columnas: [{ titulo: 'Origen', ancho: 3 }, { titulo: 'Departamento', ancho: 1.5 }, { titulo: 'Destino', ancho: 3 }, { titulo: 'Departamento', ancho: 1.5 }, { titulo: 'Rutas', ancho: 0.8, alinear: 'right' }],
    filas: datos.map(t => [t.origen, t.departamento_origen, t.destino, t.departamento_destino, String(t.rutas)]),
  });
  return doc.finalizar();
}

async function datosListado(tipo) {
  if (tipo === 'terminales') {
    return consultar(`SELECT t.nombre, t.direccion, d.nombre AS departamento,
             (SELECT count(*)::int FROM reserbus.tramo tr WHERE tr.id_terminal_origen = t.id OR tr.id_terminal_destino = t.id) AS tramos
        FROM reserbus.terminal t JOIN reserbus.departamento d ON d.id = t.id_departamento ORDER BY d.nombre, t.nombre`);
  }
  return null;
}

async function historialViajeroPdf(viajero, correo, viajes) {
  const doc = await crearDocumento({
    titulo: 'Historial de viajes',
    subtitulo: `${viajero.nombres} ${viajero.apellidos || ''}`.trim(),
    meta: [['Viajero', `${viajero.nombres} ${viajero.apellidos || ''}`.trim()], ['Correo', correo || '-'], ['Reservas', String(viajes.length)]],
  });
  const confirmadas = viajes.filter(v => v.estado === 'CONFIRMADO');
  doc.kpis([
    { etiqueta: 'RESERVAS', valor: String(viajes.length) },
    { etiqueta: 'CONFIRMADAS', valor: String(confirmadas.length) },
    { etiqueta: 'PASAJEROS', valor: String(confirmadas.reduce((s, v) => s + v.pasajeros.length, 0)) },
    { etiqueta: 'TOTAL PAGADO', valor: soles(confirmadas.reduce((s, v) => s + v.total, 0)) },
  ]);
  doc.tabla({
    columnas: [{ titulo: 'Código', ancho: 1.2 }, { titulo: 'Salida', ancho: 1.6 }, { titulo: 'Recorrido', ancho: 4.2 }, { titulo: 'Empresa', ancho: 2 },
      { titulo: 'Pasaj.', ancho: 0.7, alinear: 'right' }, { titulo: 'Estado', ancho: 1.3 }, { titulo: 'Total', ancho: 1.2, alinear: 'right' }],
    filas: viajes.map(v => [
      codigoReserva(v.id), v.tramos[0] ? local(v.tramos[0].salida_estimada) : '-',
      `${v.tramos[0]?.origen || ''} a ${v.tramos[v.tramos.length - 1]?.destino || ''}`,
      [...new Set(v.tramos.map(t => t.empresa))].join(' + '), String(v.pasajeros.length),
      { PENDIENTE: 'Pendiente', CONFIRMADO: 'Confirmada', CANCELADO: 'Cancelada', EXPIRADO: 'Expirada' }[v.estado], soles(v.total),
    ]),
    vacio: 'Aún no tienes reservas.',
  });
  return doc.finalizar();
}

module.exports = { manifiestoPdf, ventasPdf, listadoAdminPdf, datosListado, historialViajeroPdf, hora };
