// Arma los PDF que se exportan. Los usan las rutas GET (descarga directa) y las tareas en segundo plano.
// Cada función devuelve { buffer, nombre } y valida que el recurso sea de quien lo pide.
const { Empresa } = require('../models');
const { ErrorHttp } = require('../lib/errores');
const { consultar, expirarViajes } = require('../lib/sql');
const { listarUsuarios } = require('./usuarios');
const { listadoAdminPdf, datosListado, manifiestoPdf, ventasPdf, historialViajeroPdf } = require('./reportes');
const { detalleSalida, resumenVentas } = require('./operacion');
const { obtenerViaje, listarViajesDe } = require('./viajes');
const { generarBoletoPdf, codigoReserva } = require('./boleto');

const hoyLocal = () => new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);
const nombreDe = (p) => `${p.nombres} ${p.apellidos || ''}`.trim();
const TIPOS_REPORTE = ['empresas', 'usuarios', 'terminales'];

async function datosReporte(tipo, f = {}) {
  if (tipo === 'empresas') {
    return consultar(`SELECT e.id, e.nombre, e.activa,
        (SELECT count(*)::int FROM reserbus.bus b WHERE b.id_empresa = e.id AND b.activo) AS buses,
        (SELECT count(*)::int FROM reserbus.ruta r WHERE r.id_empresa = e.id) AS rutas,
        (SELECT count(*)::int FROM reserbus.plan p WHERE p.id_empresa = e.id AND p.activo) AS planes_activos,
        (SELECT count(*)::int FROM reserbus.trabajador t WHERE t.id_empresa = e.id AND t.tipo = 'ADMINISTRATIVO' AND t.activo) AS administrativos,
        (SELECT count(*)::int FROM reserbus.trabajador t WHERE t.id_empresa = e.id AND t.tipo = 'CHOFER' AND t.activo) AS choferes,
        (SELECT min(tp.salida_estimada) FROM reserbus.tramo_programado tp JOIN reserbus.plan p ON p.id = tp.id_plan
          WHERE p.id_empresa = e.id AND tp.salida_estimada > now()) AS proxima_salida
      FROM reserbus.empresa e ORDER BY e.nombre`);
  }
  if (tipo === 'usuarios') {
    const base = { tipo: f.tipo, estado: f.estado, q: f.q, idEmpresa: f.id_empresa };
    const primera = await listarUsuarios({ ...base, limite: 200, pagina: 1 });
    const datos = [...primera.usuarios];
    for (let p = 2; datos.length < primera.total; p++) datos.push(...(await listarUsuarios({ ...base, limite: 200, pagina: p })).usuarios);
    return datos;
  }
  if (tipo === 'terminales') return datosListado('terminales');
  if (tipo === 'tramos') {
    return consultar(`SELECT o.nombre AS origen, de.nombre AS destino, dpo.nombre AS departamento_origen, dpd.nombre AS departamento_destino,
        (SELECT count(*)::int FROM reserbus.ruta_has_tramo rt WHERE rt.id_tramo = tr.id) AS rutas
      FROM reserbus.tramo tr
      JOIN reserbus.terminal o ON o.id = tr.id_terminal_origen JOIN reserbus.terminal de ON de.id = tr.id_terminal_destino
      JOIN reserbus.departamento dpo ON dpo.id = o.id_departamento JOIN reserbus.departamento dpd ON dpd.id = de.id_departamento
      ORDER BY dpo.nombre, o.nombre, de.nombre`);
  }
  throw new ErrorHttp(404, 'Reporte no encontrado.');
}

// ADMIN
async function reporteAdmin(tipo, filtros = {}) {
  const datos = await datosReporte(tipo, filtros);
  return { buffer: await listadoAdminPdf(tipo, datos), nombre: `${tipo}-reserbus.pdf`, filas: datos.length };
}

// EMPRESA
async function manifiesto(idEmpresa, clave) {
  await expirarViajes();
  const s = await detalleSalida(idEmpresa, clave);
  const fecha = new Date(new Date(s.tramos[0].salida_estimada).getTime() - 5 * 3600000).toISOString().slice(0, 10);
  return { buffer: await manifiestoPdf(s), nombre: `manifiesto-${s.placa}-${fecha}.pdf`, salida: s };
}

function rangoVentas(q = {}) {
  const hasta = q.hasta || hoyLocal();
  const desde = q.desde || new Date(new Date(`${hasta}T00:00:00Z`).getTime() - 29 * 86400000).toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(desde) || !/^\d{4}-\d{2}-\d{2}$/.test(hasta) || desde > hasta) throw new ErrorHttp(400, 'Rango de fechas inválido.');
  return { desde, hasta };
}

async function ventas(idEmpresa, q) {
  const r = rangoVentas(q);
  const v = await resumenVentas({ idEmpresa, ...r });
  const empresa = await Empresa.findByPk(idEmpresa);
  if (!empresa) throw new ErrorHttp(404, 'Empresa no encontrada.');
  return { buffer: await ventasPdf(empresa.nombre, v), nombre: `ventas-${r.desde}-a-${r.hasta}.pdf`, resumen: v };
}

// VIAJERO
async function viajeDe(perfil, idViaje, { soloConfirmado = false } = {}) {
  await expirarViajes();
  const viaje = await obtenerViaje(Number(idViaje));
  if (!viaje || viaje.id_viajero !== perfil.id) throw new ErrorHttp(404, 'Viaje no encontrado.');
  if (soloConfirmado && viaje.estado !== 'CONFIRMADO') {
    throw new ErrorHttp(409, `El boleto solo está disponible para reservas confirmadas (esta está ${viaje.estado}).`, { estado: viaje.estado });
  }
  return viaje;
}

async function boleto(perfil, idViaje, { soloConfirmado = true } = {}) {
  const viaje = await viajeDe(perfil, idViaje, { soloConfirmado });
  const codigo = codigoReserva(viaje.id);
  const buffer = await generarBoletoPdf(viaje, { nombreViajero: nombreDe(perfil) });
  return { buffer, nombre: `${soloConfirmado ? 'boleto' : 'resumen'}-${codigo}.pdf`, viaje, codigo };
}

async function historial(perfil, correo) {
  await expirarViajes();
  const viajes = await listarViajesDe(perfil.id);
  return { buffer: await historialViajeroPdf(perfil, correo, viajes), nombre: 'historial-reserbus.pdf', total: viajes.length };
}

module.exports = { reporteAdmin, manifiesto, ventas, rangoVentas, boleto, historial, viajeDe, nombreDe, TIPOS_REPORTE, hoyLocal };
