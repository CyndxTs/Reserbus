const { consultar } = require('../lib/sql');
const { sqlPagina, codigoRuta } = require('../lib/paginacion');
const { ErrorHttp } = require('../lib/errores');

// Operación y ventas de una empresa.
// Una SALIDA es una corrida concreta: el bus de un plan recorriendo toda su ruta desde una hora de inicio.
// No tiene tabla propia: se arma agrupando sus tramos programados (mismo plan, mismo bus, mismo inicio).
//   inicio de un tramo = su salida - suma de las duraciones de los tramos anteriores de la ruta
// Clave de una salida en la API: "<id_plan>.<id_bus>.<inicio en segundos UNIX>".

const FECHA_RE = /^\d{4}-\d{2}-\d{2}$/;
const desfasePeru = async () => (await consultar(`SELECT desfase_utc_min AS d FROM reserbus.pais ORDER BY id LIMIT 1`))[0]?.d ?? -300;

// Día local (YYYY-MM-DD) -> [inicio, fin) en UTC
async function rangoLocal(desde, hasta = desde) {
  if (!FECHA_RE.test(desde || '') || !FECHA_RE.test(hasta || '')) throw new ErrorHttp(400, 'Las fechas deben ser YYYY-MM-DD.');
  if (hasta < desde) throw new ErrorHttp(400, 'La fecha final no puede ser anterior a la inicial.');
  const d = await desfasePeru();
  const ini = new Date(new Date(`${desde}T00:00:00Z`).getTime() - d * 60000);
  const fin = new Date(new Date(`${hasta}T00:00:00Z`).getTime() - d * 60000 + 86400000);
  if (fin - ini > 370 * 86400000) throw new ErrorHttp(400, 'El rango no puede pasar de un año.');
  return { ini, fin, desfase: d };
}

const clave = (r) => `${r.id_plan}.${r.id_bus}.${Math.round(new Date(r.inicio).getTime() / 1000)}`;
function parsearClave(c) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(c || ''));
  if (!m) throw new ErrorHttp(400, 'Salida inválida.');
  return { idPlan: Number(m[1]), idBus: Number(m[2]), inicio: new Date(Number(m[3]) * 1000) };
}

// CTE común: tramos programados de la empresa con su "inicio" de corrida
const TRAMOS_CON_INICIO = `
  WITH rt AS (
    SELECT id_ruta, id_tramo, posicion, duracion_min,
           COALESCE(SUM(duracion_min) OVER (PARTITION BY id_ruta ORDER BY posicion
                    ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0) AS previo
      FROM reserbus.ruta_has_tramo
  ), legs AS (
    SELECT tp.*, rt.posicion, tp.salida_estimada - rt.previo * INTERVAL '1 minute' AS inicio
      FROM reserbus.tramo_programado tp
      JOIN reserbus.plan p ON p.id = tp.id_plan AND p.id_empresa = :empresa
      JOIN rt ON rt.id_ruta = tp.id_ruta AND rt.id_tramo = tp.id_tramo
     WHERE tp.salida_estimada >= CAST(:ini AS timestamptz) - INTERVAL '1 day'
       AND tp.salida_estimada <  CAST(:fin AS timestamptz) + INTERVAL '1 day'
  )`;

// Salidas de un día local (o rango corto), con ocupación y estado operativo
async function listarSalidas({ idEmpresa, fecha, idRuta, q, estado, pagina }) {
  const { ini, fin } = await rangoLocal(fecha);
  const filas = await consultar(`${TRAMOS_CON_INICIO},
    corridas AS (
      SELECT id_plan, id_bus, id_ruta, inicio,
             min(salida_estimada) AS salida, max(llegada_estimada) AS llegada, count(*)::int AS tramos,
             bool_or(salida_real IS NOT NULL) AS iniciada, bool_and(llegada_real IS NOT NULL) AS terminada,
             array_agg(id ORDER BY posicion) AS ids
        FROM legs WHERE inicio >= :ini AND inicio < :fin
       GROUP BY id_plan, id_bus, id_ruta, inicio
    )
    SELECT c.*, r.nombre AS ruta, b.placa, tb.nombre AS tipo_bus, tb.total_asientos,
           -- origen y destino de la ruta (sin el prefijo "Terminal"/"Terminal Terrestre"); el recorrido completo va en el detalle
           (SELECT regexp_replace(te.nombre, '^Terminal( Terrestre)? ', '') FROM reserbus.ruta_has_tramo rt JOIN reserbus.tramo tr ON tr.id = rt.id_tramo
              JOIN reserbus.terminal te ON te.id = tr.id_terminal_origen
             WHERE rt.id_ruta = c.id_ruta ORDER BY rt.posicion LIMIT 1) AS origen,
           (SELECT regexp_replace(te.nombre, '^Terminal( Terrestre)? ', '') FROM reserbus.ruta_has_tramo rt JOIN reserbus.tramo tr ON tr.id = rt.id_tramo
              JOIN reserbus.terminal te ON te.id = tr.id_terminal_destino
             WHERE rt.id_ruta = c.id_ruta ORDER BY rt.posicion DESC LIMIT 1) AS destino,
           (SELECT max(n) FROM (SELECT count(*) AS n FROM reserbus.pasaje ps
                                  JOIN reserbus.viaje v ON v.id = ps.id_viaje
                                 WHERE ps.id_tramo_programado = ANY(c.ids) AND ps.vigente
                                 GROUP BY ps.id_tramo_programado) z)::int AS max_ocupados,
           (SELECT count(DISTINCT ps.id_pasajero) FROM reserbus.pasaje ps JOIN reserbus.viaje v ON v.id = ps.id_viaje
             WHERE ps.id_tramo_programado = ANY(c.ids) AND ps.vigente AND v.estado = 'CONFIRMADO')::int AS pasajeros,
           (SELECT COALESCE(sum(ps.precio), 0) FROM reserbus.pasaje ps JOIN reserbus.viaje v ON v.id = ps.id_viaje
             WHERE ps.id_tramo_programado = ANY(c.ids) AND ps.vigente AND v.estado = 'CONFIRMADO')::float8 AS ingresos,
           (SELECT string_agg(t.nombres || ' ' || t.apellidos, ', ' ORDER BY t.apellidos)
              FROM reserbus.plan_has_trabajador pt JOIN reserbus.trabajador t ON t.id = pt.id_trabajador
             WHERE pt.id_plan = c.id_plan) AS choferes
      FROM corridas c
      JOIN reserbus.ruta r ON r.id = c.id_ruta
      JOIN reserbus.bus b ON b.id = c.id_bus
      JOIN reserbus.tipo_bus tb ON tb.id = b.id_tipo_bus
     WHERE (CAST(:ruta AS int) IS NULL OR c.id_ruta = CAST(:ruta AS int))
       AND (CAST(:q AS text) IS NULL OR lower('rt-' || lpad(r.id::text, 3, '0') || ' ' || r.nombre || ' ' || b.placa) LIKE CAST(:q AS text))
       AND (CAST(:estado AS text) IS NULL
            OR (CAST(:estado AS text) = 'FINALIZADA' AND c.terminada)
            OR (CAST(:estado AS text) = 'EN_RUTA' AND c.iniciada AND NOT c.terminada)
            OR (CAST(:estado AS text) = 'PROGRAMADA' AND NOT c.iniciada AND c.salida >= now())
            OR (CAST(:estado AS text) = 'SIN_REGISTRO' AND NOT c.iniciada AND c.salida < now()))
     ORDER BY c.salida, r.nombre${sqlPagina(pagina)}`,
  { empresa: idEmpresa, ini, fin, ruta: idRuta || null, q: q ? `%${String(q).trim().toLowerCase()}%` : null, estado: estado || null });
  const ahora = Date.now();
  return filas.map(f => ({
    clave: clave(f), id_plan: f.id_plan, id_bus: f.id_bus, id_ruta: f.id_ruta, codigo_ruta: codigoRuta(f.id_ruta), ruta: f.ruta,
    origen: f.origen, destino: f.destino, placa: f.placa, tipo_bus: f.tipo_bus,
    salida: f.salida, llegada: f.llegada, tramos: f.tramos, choferes: f.choferes,
    asientos: f.total_asientos, ocupados: f.max_ocupados || 0, pasajeros: f.pasajeros, ingresos: f.ingresos,
    estado: f.terminada ? 'FINALIZADA' : f.iniciada ? 'EN_RUTA' : new Date(f.salida).getTime() < ahora ? 'SIN_REGISTRO' : 'PROGRAMADA',
  }));
}

// Detalle + manifiesto: tramos con sus tiempos y, por pasajero, el asiento de cada tramo
async function detalleSalida(idEmpresa, claveSalida) {
  const { idPlan, idBus, inicio } = parsearClave(claveSalida);
  const ini = new Date(inicio.getTime() - 60000), fin = new Date(inicio.getTime() + 60000);
  const tramos = await consultar(`${TRAMOS_CON_INICIO}
    SELECT l.id, l.posicion, l.salida_estimada, l.llegada_estimada, l.salida_real, l.llegada_real,
           tor.nombre AS origen, tde.nombre AS destino,
           (SELECT count(*)::int FROM reserbus.pasaje ps WHERE ps.id_tramo_programado = l.id AND ps.vigente) AS ocupados
      FROM legs l
      JOIN reserbus.tramo t ON t.id = l.id_tramo
      JOIN reserbus.terminal tor ON tor.id = t.id_terminal_origen
      JOIN reserbus.terminal tde ON tde.id = t.id_terminal_destino
     WHERE l.id_plan = :plan AND l.id_bus = :bus AND l.inicio >= :ini AND l.inicio < :fin
     ORDER BY l.posicion`, { empresa: idEmpresa, plan: idPlan, bus: idBus, ini, fin });
  if (!tramos.length) throw new ErrorHttp(404, 'Salida no encontrada.');
  const [cab] = await consultar(
    `SELECT r.id AS id_ruta, r.nombre AS ruta, b.placa, tb.nombre AS tipo_bus, tb.total_asientos, e.nombre AS empresa,
            (SELECT json_agg(json_build_object('id', t.id, 'nombre', t.nombres || ' ' || t.apellidos, 'telefono', t.telefono) ORDER BY t.apellidos)
               FROM reserbus.plan_has_trabajador pt JOIN reserbus.trabajador t ON t.id = pt.id_trabajador WHERE pt.id_plan = p.id) AS choferes
       FROM reserbus.plan p JOIN reserbus.ruta r ON r.id = p.id_ruta JOIN reserbus.empresa e ON e.id = p.id_empresa
       JOIN reserbus.bus b ON b.id = :bus JOIN reserbus.tipo_bus tb ON tb.id = b.id_tipo_bus
      WHERE p.id = :plan`, { plan: idPlan, bus: idBus });
  const ids = tramos.map(t => t.id);
  const pasajes = await consultar(
    `SELECT ps.id_tramo_programado, ps.codigo_asiento, ps.fila, ps.columna, ta.nombre AS tipo_asiento,
            pa.id AS id_pasajero, pa.nombres, pa.apellidos, pa.tipo_documento, pa.numero_documento,
            v.id AS id_viaje, v.estado
       FROM reserbus.pasaje ps
       JOIN reserbus.pasajero pa ON pa.id = ps.id_pasajero
       JOIN reserbus.viaje v ON v.id = ps.id_viaje
       JOIN reserbus.tipo_asiento ta ON ta.id = ps.id_tipo_asiento
      WHERE ps.id_tramo_programado IN (:ids) AND ps.vigente
      ORDER BY ps.fila, ps.columna`, { ids });
  // Un pasajero por fila del manifiesto: dónde sube, dónde baja y su asiento en cada tramo
  const porPasajero = new Map();
  for (const p of pasajes) {
    if (!porPasajero.has(p.id_pasajero)) {
      porPasajero.set(p.id_pasajero, {
        id_pasajero: p.id_pasajero, nombres: p.nombres, apellidos: p.apellidos, tipo_documento: p.tipo_documento,
        numero_documento: p.numero_documento, id_viaje: p.id_viaje, estado: p.estado, asientos: [],
      });
    }
    porPasajero.get(p.id_pasajero).asientos.push({ id_tramo_programado: Number(p.id_tramo_programado), codigo: p.codigo_asiento, tipo_asiento: p.tipo_asiento });
  }
  const pos = new Map(tramos.map((t, i) => [Number(t.id), i]));
  const manifiesto = [...porPasajero.values()].map(p => {
    const idx = p.asientos.map(a => pos.get(a.id_tramo_programado)).sort((a, b) => a - b);
    return { ...p, sube: tramos[idx[0]].origen, baja: tramos[idx[idx.length - 1]].destino };
  }).sort((a, b) => a.asientos[0].codigo.localeCompare(b.asientos[0].codigo, 'es', { numeric: true }));
  return { clave: claveSalida, ...cab, codigo_ruta: codigoRuta(cab.id_ruta), tramos, manifiesto };
}

// Ventas por fecha de SALIDA del tramo (solo reservas CONFIRMADAS) en un rango de días locales
async function resumenVentas({ idEmpresa, desde, hasta }) {
  const { ini, fin, desfase } = await rangoLocal(desde, hasta);
  const p = { empresa: idEmpresa, ini, fin, d: desfase };
  const base = `
      FROM reserbus.pasaje ps
      JOIN reserbus.viaje v ON v.id = ps.id_viaje AND v.estado = 'CONFIRMADO' AND ps.vigente
      JOIN reserbus.tramo_programado tp ON tp.id = ps.id_tramo_programado
      JOIN reserbus.plan pl ON pl.id = tp.id_plan AND pl.id_empresa = :empresa
     WHERE tp.salida_estimada >= :ini AND tp.salida_estimada < :fin`;
  const [kpi] = await consultar(`SELECT COALESCE(sum(ps.precio), 0)::float8 AS ingresos, count(*)::int AS boletos,
            count(DISTINCT v.id)::int AS reservas, count(DISTINCT ps.id_pasajero)::int AS pasajeros ${base}`, p);
  const [capacidad] = await consultar(
    `SELECT count(*)::int AS salidas_tramo, COALESCE(sum(tb.total_asientos), 0)::int AS asientos
       FROM reserbus.tramo_programado tp
       JOIN reserbus.plan pl ON pl.id = tp.id_plan AND pl.id_empresa = :empresa
       JOIN reserbus.bus b ON b.id = tp.id_bus JOIN reserbus.tipo_bus tb ON tb.id = b.id_tipo_bus
      WHERE tp.salida_estimada >= :ini AND tp.salida_estimada < :fin`, p);
  const [cancel] = await consultar(
    `SELECT count(DISTINCT v.id)::int AS n
       FROM reserbus.viaje v
       JOIN reserbus.viaje_has_tramo_programado vt ON vt.id_viaje = v.id
       JOIN reserbus.tramo_programado tp ON tp.id = vt.id_tramo_programado
       JOIN reserbus.plan pl ON pl.id = tp.id_plan AND pl.id_empresa = :empresa
      WHERE v.estado = 'CANCELADO' AND tp.salida_estimada >= :ini AND tp.salida_estimada < :fin`, p);
  const porDia = await consultar(
    `SELECT to_char((tp.salida_estimada AT TIME ZONE 'UTC') + :d * INTERVAL '1 minute', 'YYYY-MM-DD') AS fecha,
            sum(ps.precio)::float8 AS ingresos, count(*)::int AS boletos ${base}
      GROUP BY 1 ORDER BY 1`, p);
  const porRuta = await consultar(
    `SELECT r.id, r.nombre AS ruta, sum(ps.precio)::float8 AS ingresos, count(*)::int AS boletos, count(DISTINCT v.id)::int AS reservas
       ${base.replace('WHERE', 'JOIN reserbus.ruta r ON r.id = tp.id_ruta WHERE')}
      GROUP BY r.id, r.nombre ORDER BY ingresos DESC`, p);
  const porBus = await consultar(
    `SELECT b.id, b.placa, tb.nombre AS tipo_bus, sum(ps.precio)::float8 AS ingresos, count(*)::int AS boletos
       ${base.replace('WHERE', 'JOIN reserbus.bus b ON b.id = tp.id_bus JOIN reserbus.tipo_bus tb ON tb.id = b.id_tipo_bus WHERE')}
      GROUP BY b.id, b.placa, tb.nombre ORDER BY ingresos DESC`, p);
  return {
    desde, hasta,
    ingresos: kpi.ingresos, boletos: kpi.boletos, reservas: kpi.reservas, pasajeros: kpi.pasajeros,
    cancelaciones: cancel.n,
    ocupacion: capacidad.asientos ? kpi.boletos / capacidad.asientos : 0,
    tramos_operados: capacidad.salidas_tramo,
    por_dia: porDia, por_ruta: porRuta, por_bus: porBus,
  };
}

module.exports = { listarSalidas, detalleSalida, resumenVentas, rangoLocal };
