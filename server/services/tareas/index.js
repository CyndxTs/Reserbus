// Tareas en segundo plano (tabla reserbus.tarea): exportaciones PDF, boleto por correo y generación de salidas.
//
// - Se identifican por usuario (auth_id) + id de la tarea.
// - Máximo N tareas EN_PROCESO por usuario (parámetro tareas_paralelo); las demás esperan EN_COLA en orden de llegada.
// - Cada tarea tiene 3 intentos automáticos de hasta 30 s cada uno; si los tres fallan queda FALLIDA y se
//   puede reintentar a mano (POST /api/tareas/:id/reintentar).
// - Al terminar una tarea se toma la siguiente de la cola de ese usuario, así que la cola avanza aunque la
//   persona cierre sesión o la pestaña. En Vercel el trabajo sigue después de responder gracias a waitUntil.
// - Si una instancia muere a mitad de una tarea, queda EN_PROCESO "colgada": al listar se reencola
//   (hasta 2 intentos) y se marca FALLIDA después.
const { sequelize } = require('../../models');
const { QueryTypes } = require('sequelize');
const { ErrorHttp } = require('../../lib/errores');
const { resolverPerfil } = require('../perfiles');
const { correoDe } = require('../../lib/sql');
const exp = require('../exportaciones');
const { enviarBoletoPorCorreo } = require('../notificaciones');
const { generarTramosProgramados } = require('../generacion');
const { Plan } = require('../../models');
const { leerParametros } = require('../../lib/parametros');

const INTENTOS = 3;
const TIMEOUT_MS = 30000;
const COLGADA_MIN = 3;          // más que 3 intentos de 30 s: la instancia murió
const VIDA_HORAS = 24;

const q = (sql, replacements = {}, type = QueryTypes.SELECT) => sequelize.query(sql, { replacements, type });

// Sigue ejecutando después de responder (Vercel) o simplemente en segundo plano (Node local).
let waitUntil = null;
try { ({ waitUntil } = require('@vercel/functions')); } catch { /* local sin el paquete */ }
function enSegundoPlano(promesa) {
  const p = promesa.catch((e) => console.error('[tareas]', e));
  if (waitUntil && process.env.VERCEL) waitUntil(p);
  return p;
}

const PDF = { tipo: 'application/pdf' };
const pasosPdf = (que) => [
  { id: 'datos', texto: `Reunir ${que}` },
  { id: 'pdf', texto: 'Armar el PDF' },
  { id: 'listo', texto: 'Dejarlo listo para descargar' },
];

// ---------------------------------------------------------------------------------------------
// Catálogo de tareas: rol permitido, título, pasos y ejecución.
// ejecutar(parametros, auth, ctx) -> { archivo?: { nombre, tipo, buffer }, resumen? }
// ---------------------------------------------------------------------------------------------
const NOMBRES_REPORTE = { empresas: 'empresas', usuarios: 'usuarios', terminales: 'terminales' };

const TIPOS = {
  PDF_REPORTE: {
    rol: 'ADMIN',
    preparar: (p) => {
      if (!exp.TIPOS_REPORTE.includes(p.tipo)) throw new ErrorHttp(400, 'Reporte no válido.');
      return { titulo: `PDF de ${NOMBRES_REPORTE[p.tipo]}`, pasos: pasosPdf(`el listado de ${NOMBRES_REPORTE[p.tipo]}`) };
    },
    async ejecutar(p, auth, ctx) {
      ctx.paso('datos', 'EN_PROCESO');
      const r = await exp.reporteAdmin(p.tipo, p.filtros || {});
      ctx.paso('datos', 'OK', `${r.filas} registros`);
      ctx.paso('pdf', 'OK');
      return { archivo: { nombre: r.nombre, ...PDF, buffer: r.buffer } };
    },
  },
  PDF_MANIFIESTO: {
    rol: 'EMPRESA',
    preparar: (p) => {
      if (!/^\d+\.\d+\.\d+$/.test(String(p.clave || ''))) throw new ErrorHttp(400, 'Salida no válida.');
      return { titulo: p.etiqueta ? `Manifiesto ${p.etiqueta}` : 'Manifiesto de pasajeros', pasos: pasosPdf('los pasajeros de la salida') };
    },
    async ejecutar(p, auth, ctx) {
      ctx.paso('datos', 'EN_PROCESO');
      const r = await exp.manifiesto(auth.id_empresa, p.clave);
      ctx.paso('datos', 'OK', `${r.salida.pasajeros?.length ?? 0} pasajeros · ${r.salida.placa}`);
      ctx.paso('pdf', 'OK');
      return { archivo: { nombre: r.nombre, ...PDF, buffer: r.buffer } };
    },
  },
  PDF_VENTAS: {
    rol: 'EMPRESA',
    preparar: (p) => {
      const r = exp.rangoVentas(p);
      return { titulo: `Reporte de ventas ${r.desde} a ${r.hasta}`, pasos: pasosPdf('las ventas del rango') };
    },
    async ejecutar(p, auth, ctx) {
      ctx.paso('datos', 'EN_PROCESO');
      const r = await exp.ventas(auth.id_empresa, p);
      ctx.paso('datos', 'OK', `${r.resumen.boletos} boletos`);
      ctx.paso('pdf', 'OK');
      return { archivo: { nombre: r.nombre, ...PDF, buffer: r.buffer } };
    },
  },
  PDF_BOLETO: {
    rol: 'VIAJERO',
    preparar: (p) => ({ titulo: `Boleto RB-${String(p.id_viaje).padStart(6, '0')}`, pasos: pasosPdf('los datos de la reserva') }),
    async ejecutar(p, auth, ctx) {
      ctx.paso('datos', 'EN_PROCESO');
      const r = await exp.boleto(auth.perfil, p.id_viaje);
      ctx.paso('datos', 'OK', `${r.viaje.pasajeros?.length ?? ''} pasajeros`.trim());
      ctx.paso('pdf', 'OK');
      return { archivo: { nombre: r.nombre, ...PDF, buffer: r.buffer } };
    },
  },
  PDF_HISTORIAL: {
    rol: 'VIAJERO',
    preparar: () => ({ titulo: 'Historial de viajes', pasos: pasosPdf('tus reservas') }),
    async ejecutar(p, auth, ctx) {
      ctx.paso('datos', 'EN_PROCESO');
      const r = await exp.historial(auth.perfil, auth.email);
      ctx.paso('datos', 'OK', `${r.total} reservas`);
      ctx.paso('pdf', 'OK');
      return { archivo: { nombre: r.nombre, ...PDF, buffer: r.buffer } };
    },
  },
  CORREO_BOLETO: {
    rol: 'VIAJERO',
    preparar: (p) => ({
      titulo: `Enviar boleto RB-${String(p.id_viaje).padStart(6, '0')} al correo`,
      pasos: [{ id: 'pdf', texto: 'Generar el boleto' }, { id: 'correo', texto: 'Enviarlo a tu correo' }],
    }),
    async ejecutar(p, auth, ctx) {
      const r = await enviarBoletoPorCorreo(auth.perfil, auth.email, p.id_viaje, ctx);
      return { resumen: r };
    },
  },
  GENERAR_SALIDAS: {
    rol: 'EMPRESA',
    preparar: (p) => {
      const dias = Math.min(Math.max(Number(p.dias) || 60, 1), 180);
      return {
        titulo: `Generar ${dias} días de salidas${p.etiqueta ? ` · ${p.etiqueta}` : ''}`,
        parametros: { ...p, dias },
        pasos: [{ id: 'plan', texto: 'Revisar el plan' }, { id: 'generar', texto: `Crear las salidas de ${dias} días` }],
      };
    },
    async ejecutar(p, auth, ctx) {
      ctx.paso('plan', 'EN_PROCESO');
      const plan = await Plan.findOne({ where: { id: p.id_plan, id_empresa: auth.id_empresa } });
      if (!plan) throw new Error('Plan no encontrado.');
      if (!plan.activo) throw new Error('El plan está pausado: actívalo antes de generar salidas.');
      ctx.paso('plan', 'OK');
      ctx.paso('generar', 'EN_PROCESO');
      const r = await generarTramosProgramados({ idPlan: plan.id, dias: p.dias });
      ctx.paso('generar', 'OK', `${r.creados} tramos nuevos (${r.desde} a ${r.hasta})`);
      return { resumen: r };
    },
  },
};

// ---------------------------------------------------------------------------------------------
// API del servicio
// ---------------------------------------------------------------------------------------------
const COLUMNAS = `id, tipo, titulo, estado, pasos, progreso, resumen, error, archivo_nombre, (archivo IS NOT NULL OR descargada) AS tiene_archivo,
  descargada, creada_en, iniciada_en, terminada_en`;

async function crearTarea(auth, tipo, parametros = {}) {
  const def = TIPOS[tipo];
  if (!def) throw new ErrorHttp(400, 'Tipo de tarea desconocido.');
  if (def.rol !== auth.rol) throw new ErrorHttp(403, 'No tienes permisos para esta tarea.');
  const prep = def.preparar(parametros || {});
  const params = prep.parametros || parametros || {};
  const pasos = prep.pasos.map((p) => ({ ...p, estado: 'PENDIENTE' }));
  const [t] = await q(
    `INSERT INTO reserbus.tarea (auth_id, rol, id_empresa, tipo, titulo, parametros, pasos)
     VALUES (CAST(:auth AS uuid), :rol, :emp, :tipo, :titulo, CAST(:params AS jsonb), CAST(:pasos AS jsonb))
     RETURNING ${COLUMNAS}`,
    { auth: auth.id, rol: auth.rol, emp: auth.id_empresa ?? null, tipo, titulo: prep.titulo.slice(0, 160), params: JSON.stringify(params), pasos: JSON.stringify(pasos) }
  );
  enSegundoPlano(bombear(auth.id));
  return t;
}

async function listarTareas(authId) {
  await q(`DELETE FROM reserbus.tarea WHERE creada_en < now() - make_interval(hours => :h)`, { h: VIDA_HORAS }, QueryTypes.DELETE);
  const filas = await q(
    `SELECT ${COLUMNAS},
            (SELECT count(*)::int FROM reserbus.tarea c WHERE c.auth_id = t.auth_id AND c.estado = 'EN_COLA' AND c.creada_en < t.creada_en) AS en_cola_antes
       FROM reserbus.tarea t
      WHERE auth_id = CAST(:auth AS uuid) AND NOT vista
      ORDER BY creada_en`, { auth: authId });
  // Bombea si hay cola o tareas colgadas (por ejemplo, la instancia anterior murió)
  if (filas.some((f) => f.estado === 'EN_COLA' || f.estado === 'EN_PROCESO')) enSegundoPlano(bombear(authId));
  return filas;
}

async function tareaDe(authId, id) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) throw new ErrorHttp(404, 'Tarea no encontrada.');
  const [t] = await q(`SELECT ${COLUMNAS} FROM reserbus.tarea WHERE id = CAST(:id AS uuid) AND auth_id = CAST(:auth AS uuid)`, { id, auth: authId });
  if (!t) throw new ErrorHttp(404, 'Tarea no encontrada.');
  return t;
}

// Entrega el archivo UNA vez y lo borra del server en el mismo paso (solo queda guardado hasta que se descarga)
async function archivoDe(authId, id) {
  await tareaDe(authId, id);
  const [t] = await q(
    `WITH previo AS (
       SELECT id, archivo, archivo_nombre, archivo_tipo FROM reserbus.tarea
        WHERE id = CAST(:id AS uuid) AND auth_id = CAST(:auth AS uuid) AND archivo IS NOT NULL FOR UPDATE)
     UPDATE reserbus.tarea t SET descargada = TRUE, archivo = NULL
       FROM previo WHERE t.id = previo.id
     RETURNING previo.archivo, previo.archivo_nombre, previo.archivo_tipo`, { id, auth: authId });
  if (!t) throw new ErrorHttp(410, 'Este archivo ya se descargó y se borró del servidor. Vuelve a generarlo si lo necesitas.', { codigo: 'ARCHIVO_DESCARGADO' });
  return t;
}

async function ocultarTarea(authId, id) {
  const t = await tareaDe(authId, id);
  if (t.estado === 'EN_COLA') {
    await q(`UPDATE reserbus.tarea SET estado = 'CANCELADA', vista = TRUE, terminada_en = now() WHERE id = CAST(:id AS uuid)`, { id }, QueryTypes.UPDATE);
  } else if (t.estado === 'EN_PROCESO') {
    throw new ErrorHttp(409, 'La tarea está en proceso: espera a que termine.');
  } else {
    await q(`UPDATE reserbus.tarea SET vista = TRUE WHERE id = CAST(:id AS uuid)`, { id }, QueryTypes.UPDATE);
  }
}

// Toma hasta MAX_PARALELO tareas del usuario y las ejecuta; cada una al terminar vuelve a bombear.
async function bombear(authId) {
  const tomadas = await sequelize.transaction(async (transaction) => {
    const opt = (type = QueryTypes.SELECT) => ({ type, transaction });
    await sequelize.query(`SELECT pg_advisory_xact_lock(hashtext(:auth))`, { replacements: { auth: authId }, ...opt() });
    // colgadas (la instancia murió a mitad): quedan fallidas para reintentarlas a mano
    await sequelize.query(
      `UPDATE reserbus.tarea SET
         estado = CASE WHEN intentos >= 1 THEN 'FALLIDA' ELSE 'EN_COLA' END,
         error  = CASE WHEN intentos >= 1 THEN 'La tarea se interrumpió. Vuelve a intentarlo.' ELSE error END,
         terminada_en = CASE WHEN intentos >= 1 THEN now() ELSE NULL END
       WHERE auth_id = CAST(:auth AS uuid) AND estado = 'EN_PROCESO' AND iniciada_en < now() - make_interval(mins => :min)`,
      { replacements: { auth: authId, min: COLGADA_MIN }, ...opt(QueryTypes.UPDATE) });
    const [{ n }] = await sequelize.query(`SELECT count(*)::int AS n FROM reserbus.tarea WHERE auth_id = CAST(:auth AS uuid) AND estado = 'EN_PROCESO'`,
      { replacements: { auth: authId }, ...opt() });
    const { tareas_paralelo: maximo } = await leerParametros();
    const libres = maximo - n;
    if (libres <= 0) return [];
    return sequelize.query(
      `UPDATE reserbus.tarea SET estado = 'EN_PROCESO', iniciada_en = now(), intentos = intentos + 1, progreso = 5
        WHERE id IN (SELECT id FROM reserbus.tarea WHERE auth_id = CAST(:auth AS uuid) AND estado = 'EN_COLA'
                      ORDER BY creada_en LIMIT :libres FOR UPDATE SKIP LOCKED)
        RETURNING id, auth_id::text AS auth_id, rol, id_empresa, tipo, parametros, pasos`,
      { replacements: { auth: authId, libres }, ...opt() });
  });
  await Promise.all(tomadas.map(async (t) => {
    await ejecutar(t);
    await bombear(authId);
  }));
}

async function ejecutar(t) {
  const pasos = t.pasos;
  let guardando = Promise.resolve();
  const guardar = (extra = {}) => {
    const sets = ['pasos = CAST(:pasos AS jsonb)'];
    if (extra.progreso !== undefined) sets.push('progreso = GREATEST(progreso, :progreso)');
    guardando = guardando.then(() => q(`UPDATE reserbus.tarea SET ${sets.join(', ')} WHERE id = CAST(:id AS uuid)`,
      { id: t.id, pasos: JSON.stringify(pasos), progreso: extra.progreso ?? 0 }, QueryTypes.UPDATE)).catch(() => {});
    return guardando;
  };
  const avance = () => Math.round((pasos.filter((p) => p.estado === 'OK' || p.estado === 'ERROR').length / pasos.length) * 90) + 5;
  const ctx = {
    paso(id, estado, detalle) {
      const p = pasos.find((x) => x.id === id);
      if (!p) return guardando;
      p.estado = estado;
      if (detalle !== undefined) p.detalle = detalle;
      return guardar({ progreso: avance() });
    },
    progreso(n, detalle) {
      const actual = pasos.find((x) => x.estado === 'EN_PROCESO');
      if (actual && detalle) actual.detalle = detalle;
      return guardar({ progreso: n });
    },
  };
  const intento = async () => {
    const r = await resolverPerfil(t.auth_id);
    if (!r) throw new Error('La cuenta ya no existe.');
    const auth = { id: t.auth_id, rol: r.rol, perfil: r.perfil, id_empresa: r.id_empresa, email: await correoDe(t.auth_id) };
    if (auth.rol !== t.rol || (t.id_empresa && auth.id_empresa !== t.id_empresa)) throw Object.assign(new Error('Tu cuenta ya no tiene permisos para esta tarea.'), { definitivo: true });
    let reloj;
    const limite = new Promise((_, rej) => { reloj = setTimeout(() => rej(new Error('El servidor tardó más de 30 s en responder.')), TIMEOUT_MS); });
    try { return await Promise.race([TIPOS[t.tipo].ejecutar(t.parametros, auth, ctx), limite]); } finally { clearTimeout(reloj); }
  };
  let ultimoError;
  for (let n = 1; n <= INTENTOS; n++) {
    try {
      if (n > 1) {
        pasos.forEach((p) => { p.estado = 'PENDIENTE'; delete p.detalle; });
        pasos[0].detalle = `Intento ${n} de ${INTENTOS}`;
        await guardar({ progreso: 5 });
      }
      const res = await intento();
      pasos.forEach((p) => { if (p.estado === 'PENDIENTE' || p.estado === 'EN_PROCESO') p.estado = 'OK'; });
      await guardando;
      await q(
        `UPDATE reserbus.tarea SET estado = 'COMPLETADA', progreso = 100, terminada_en = now(), pasos = CAST(:pasos AS jsonb),
           resumen = CAST(:resumen AS jsonb), archivo = :archivo, archivo_nombre = :nombre, archivo_tipo = :tipo, error = NULL
         WHERE id = CAST(:id AS uuid)`,
        {
          id: t.id, pasos: JSON.stringify(pasos), resumen: res?.resumen ? JSON.stringify(res.resumen) : null,
          archivo: res?.archivo?.buffer ?? null, nombre: res?.archivo?.nombre ?? null, tipo: res?.archivo?.tipo ?? null,
        }, QueryTypes.UPDATE);
      return;
    } catch (e) {
      ultimoError = e;
      // Un error de datos o permisos (4xx) no se arregla reintentando
      if (e.definitivo || (e.status && e.status < 500)) break;
    }
  }
  const e = ultimoError;
  const actual = pasos.find((p) => p.estado === 'EN_PROCESO') || pasos.find((p) => p.estado === 'PENDIENTE');
  if (actual) { actual.estado = 'ERROR'; actual.detalle = e.message; }
  pasos.forEach((p) => { if (p.estado === 'PENDIENTE') p.estado = 'OMITIDO'; });
  await guardando;
  await q(`UPDATE reserbus.tarea SET estado = 'FALLIDA', terminada_en = now(), error = :error, pasos = CAST(:pasos AS jsonb)
            WHERE id = CAST(:id AS uuid)`,
    { id: t.id, error: e.message || 'Error inesperado.', pasos: JSON.stringify(pasos) }, QueryTypes.UPDATE);
}

// Reintento manual de una tarea fallida: vuelve a la cola desde cero
async function reintentarTarea(authId, id) {
  const t = await tareaDe(authId, id);
  if (t.estado !== 'FALLIDA') throw new ErrorHttp(409, 'Solo se pueden reintentar las tareas fallidas.');
  const pasos = t.pasos.map((p) => ({ id: p.id, texto: p.texto, estado: 'PENDIENTE' }));
  await q(`UPDATE reserbus.tarea SET estado = 'EN_COLA', error = NULL, progreso = 0, intentos = 0, iniciada_en = NULL, terminada_en = NULL,
             pasos = CAST(:pasos AS jsonb), creada_en = now() WHERE id = CAST(:id AS uuid)`,
    { id, pasos: JSON.stringify(pasos) }, QueryTypes.UPDATE);
  enSegundoPlano(bombear(authId));
  return tareaDe(authId, id);
}

module.exports = { crearTarea, listarTareas, tareaDe, archivoDe, ocultarTarea, reintentarTarea, bombear, TIPOS, enSegundoPlano };
