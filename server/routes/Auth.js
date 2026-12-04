const express = require('express');
const router = express.Router();
const { Viajero } = require('../models');
const { verificarToken, requireAuth } = require('../middleware/auth');
const { resolverPerfil, nombresDesdeToken } = require('../services/perfiles');
const { cerrarSesion } = require('../services/sesiones');
const { emitir, validar, descartar, VIDA_MIN } = require('../services/verificacion');
const { enviarCorreo, modoSimulado } = require('../lib/correo');
const { correoCodigo } = require('../lib/plantillasCorreo');
const { consultar } = require('../lib/sql');
const { ErrorHttp, requerir } = require('../lib/errores');
const { validarDocumento } = require('../services/documentos');
const { perfilCompleto } = require('../services/perfiles');
const { crearUsuarioConPerfil, enviarRecuperacion } = require('../lib/supabase');

// Quién soy: el front lo llama después de login (correo o Google).
// 403 SIN_PERFIL: la cuenta existe en Supabase Auth pero NO se ha confirmado el correo (Google) ->
// el front lleva a /confirmar-correo. 403 DESHABILITADA: el administrador la deshabilitó.
router.get('/me', requireAuth, (req, res) => {
  res.json({
    rol: req.auth.rol, perfil: req.auth.perfil, sesion: req.auth.sesion,
    ...(req.auth.rol === 'VIAJERO' && { completo: perfilCompleto(req.auth.perfil) }),
  });
});

// Cerrar sesión: la sesión de trabajo queda cerrada en el server (el token deja de servir aunque no haya vencido).
router.post('/sesion/cerrar', verificarToken, async (req, res) => {
  await cerrarSesion(req.token);
  res.status(204).end();
});

const CORREO_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NOMBRE_RE = /^[\p{L}][\p{L}\s'.-]*$/u;
const limpiar = (s) => String(s ?? '').trim().replace(/\s+/g, ' ');

// Datos de un viajero nuevo: nombres, apellidos, documento y aceptación de términos (todo obligatorio)
function datosViajero(body = {}) {
  requerir(body, ['nombres', 'apellidos', 'tipo_documento', 'numero_documento']);
  const nombres = limpiar(body.nombres), apellidos = limpiar(body.apellidos);
  if (!NOMBRE_RE.test(nombres) || !NOMBRE_RE.test(apellidos)) throw new ErrorHttp(400, 'Nombres y apellidos solo pueden llevar letras.');
  if (nombres.length > 80 || apellidos.length > 80) throw new ErrorHttp(400, 'Nombres y apellidos: máximo 80 caracteres.');
  const doc = validarDocumento(body.tipo_documento, body.numero_documento);
  if (body.acepta_terminos !== true) throw new ErrorHttp(400, 'Debes aceptar los términos y condiciones.', { codigo: 'TERMINOS' });
  return { nombres, apellidos, ...doc, terminos_aceptados_en: new Date() };
}

// Envía un código de 6 dígitos por correo (Brevo)
async function enviarCodigo({ proposito, correo, datos, authId, titulo, intro }) {
  const r = await emitir({ proposito, correo, authId, datos });
  const { html, texto } = correoCodigo({ titulo, intro, codigo: r.codigo });
  try {
    const envio = await enviarCorreo({ para: correo, asunto: `${r.codigo} es tu código de Reserbus`, texto, html });
    return {
      ok: true, vence_en: r.vence_en, reenviar_en: r.reenviar_en, vigencia_min: VIDA_MIN,
      // Solo en local y sin Brevo: para poder probar sin correo real (nunca en producción)
      ...(envio.simulado && modoSimulado() && { codigo_dev: r.codigo }),
    };
  } catch (e) {
    await descartar(proposito, correo);
    throw e;
  }
}

async function correoLibre(correo) {
  const [existe] = await consultar('SELECT id FROM auth.users WHERE lower(email) = :correo LIMIT 1', { correo });
  return !existe;
}

// ---------------------------------------------------------------------------
// REGISTRO con correo y contraseña. La cuenta NO existe hasta confirmar el código.
//   1) POST /registro/solicitar  { correo_electronico, nombres, apellidos, tipo_documento, numero_documento,
//                                  acepta_terminos: true }  -> envía el código
//   2) POST /registro/confirmar  { correo_electronico, codigo, contrasenia } -> crea la cuenta (Auth + perfil)
// ---------------------------------------------------------------------------
router.post('/registro/solicitar', async (req, res) => {
  requerir(req.body, ['correo_electronico']);
  const correo = limpiar(req.body.correo_electronico).toLowerCase();
  if (!CORREO_RE.test(correo)) throw new ErrorHttp(400, 'El correo no es válido.');
  const datos = datosViajero(req.body);
  if (!(await correoLibre(correo))) throw new ErrorHttp(409, 'Ese correo ya está registrado. Inicia sesión.', { codigo: 'CORREO_REGISTRADO' });
  res.json(await enviarCodigo({
    proposito: 'REGISTRO', correo, datos,
    titulo: 'Confirma tu correo', intro: 'Usa este código para terminar de crear tu cuenta en Reserbus.',
  }));
});

router.post('/registro/confirmar', async (req, res) => {
  requerir(req.body, ['correo_electronico', 'codigo', 'contrasenia']);
  const correo = limpiar(req.body.correo_electronico).toLowerCase();
  if (String(req.body.contrasenia).length < 6) throw new ErrorHttp(400, 'La contraseña debe tener al menos 6 caracteres.');
  const { datos, consumir } = await validar({ proposito: 'REGISTRO', correo, codigo: req.body.codigo });
  await crearUsuarioConPerfil(
    { correo, contrasenia: req.body.contrasenia, metadata: { nombres: datos.nombres, apellidos: datos.apellidos } },
    (authId) => Viajero.create({
      auth_id: authId, nombres: datos.nombres, apellidos: datos.apellidos,
      tipo_documento: datos.tipo_documento ?? null, numero_documento: datos.numero_documento ?? null,
      terminos_aceptados_en: datos.terminos_aceptados_en ?? new Date(),
    })
  );
  await consumir();
  res.status(201).json({ ok: true });
});

// ---------------------------------------------------------------------------
// COMPLETAR PERFIL. Google ya verificó el correo, así que NO se pide código: quien entra con Google por
// primera vez llena nombres, apellidos, documento y acepta los términos, y con eso se crea su perfil.
// También sirve para un viajero al que le faltan datos (p. ej. apellidos vacíos de una cuenta antigua de Google):
// ahí solo se llenan los campos vacíos; nombres y apellidos ya guardados no cambian.
//   POST /completar-perfil { nombres, apellidos, tipo_documento, numero_documento, acepta_terminos: true }
// ---------------------------------------------------------------------------
router.get('/completar-perfil', verificarToken, async (req, res) => {
  const r = await resolverPerfil(req.token.id);
  const sugerido = nombresDesdeToken(req.token.metadata, req.token.email);
  if (!r) return res.json({ nuevo: true, correo: req.token.email, nombres: sugerido.nombres || '', apellidos: sugerido.apellidos || '', proveedor: req.token.proveedor });
  if (r.rol !== 'VIAJERO') return res.json({ nuevo: false, completo: true });
  const p = r.perfil;
  res.json({
    nuevo: false, completo: perfilCompleto(p), correo: req.token.email,
    nombres: p.nombres, apellidos: p.apellidos, tipo_documento: p.tipo_documento, numero_documento: p.numero_documento,
    terminos: !!p.terminos_aceptados_en,
  });
});

router.post('/completar-perfil', verificarToken, async (req, res) => {
  const existente = await resolverPerfil(req.token.id);
  if (!existente) {
    if (req.token.proveedor === 'email') throw new ErrorHttp(403, 'Confirma tu correo con el código para crear tu cuenta.', { codigo: 'SIN_PERFIL' });
    const d = datosViajero(req.body);
    const perfil = await Viajero.create({ auth_id: req.token.id, ...d });
    return res.status(201).json({ rol: 'VIAJERO', perfil, creado: true });
  }
  if (existente.rol !== 'VIAJERO') throw new ErrorHttp(400, 'Tu cuenta no necesita completar datos.');
  if (existente.habilitado === false) throw new ErrorHttp(403, 'Tu cuenta está deshabilitada.', { codigo: 'DESHABILITADA' });
  const p = existente.perfil;
  const d = datosViajero({
    nombres: p.nombres || req.body?.nombres, apellidos: p.apellidos || req.body?.apellidos,
    tipo_documento: p.tipo_documento || req.body?.tipo_documento, numero_documento: p.numero_documento || req.body?.numero_documento,
    acepta_terminos: p.terminos_aceptados_en ? true : req.body?.acepta_terminos,
  });
  await p.update({ ...d, terminos_aceptados_en: p.terminos_aceptados_en || d.terminos_aceptados_en });
  res.json({ rol: 'VIAJERO', perfil: p, creado: false });
});

// ---------------------------------------------------------------------------
// OLVIDÉ MI CONTRASEÑA: envía (por Brevo) un enlace a /crear-contrasena. Responde igual exista o no el correo.
// ---------------------------------------------------------------------------
const pedidos = new Map();
router.post('/recuperar', async (req, res) => {
  requerir(req.body, ['correo_electronico']);
  const correo = limpiar(req.body.correo_electronico).toLowerCase();
  if (!CORREO_RE.test(correo)) throw new ErrorHttp(400, 'El correo no es válido.');
  const ultimo = pedidos.get(correo) || 0;
  if (Date.now() - ultimo < 60000) throw new ErrorHttp(429, 'Espera un minuto para pedir otro enlace.', { codigo: 'ESPERA' });
  pedidos.set(correo, Date.now());
  const r = await enviarRecuperacion(correo);
  res.json({ ok: true, ...(r.enlace_dev && { enlace_dev: r.enlace_dev }) });
});

module.exports = router;
