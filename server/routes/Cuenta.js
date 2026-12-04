const express = require('express');
const router = express.Router();
const { Pais, Verificacion } = require('../models');
const { requireAuth, requireRol } = require('../middleware/auth');
const { ErrorHttp, requerir } = require('../lib/errores');
const { camposTelefono } = require('../lib/telefono');
const { consultar } = require('../lib/sql');
const { enviarCorreo, modoSimulado } = require('../lib/correo');
const { correoCodigo } = require('../lib/plantillasCorreo');
const { cambiarCorreoAuth } = require('../lib/supabase');
const { emitir, validar, descartar, VIDA_MIN } = require('../services/verificacion');

// "Mi cuenta" de cualquier rol que entra a la web (ADMIN, EMPRESA y VIAJERO)
router.use(requireAuth, requireRol('ADMIN', 'EMPRESA', 'VIAJERO'));

const conPais = async (perfil) => { await perfil.reload({ include: [{ model: Pais }] }); return perfil; };
const limpiar = (s) => String(s ?? '').trim().replace(/\s+/g, ' ');
const NOMBRE_RE = /^[\p{L}][\p{L}\s'.-]*$/u;
const CORREO_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Datos básicos: { nombres, apellidos }. (El viajero además tiene documento en PUT /api/viajeros/me)
router.put('/datos', async (req, res) => {
  const p = req.auth.perfil;
  const cambios = {};
  if (req.body?.nombres !== undefined) {
    const n = limpiar(req.body.nombres);
    if (!n || !NOMBRE_RE.test(n)) throw new ErrorHttp(400, 'Los nombres solo pueden llevar letras.');
    cambios.nombres = n;
  }
  if (req.body?.apellidos !== undefined) {
    const a = limpiar(req.body.apellidos);
    if (a && !NOMBRE_RE.test(a)) throw new ErrorHttp(400, 'Los apellidos solo pueden llevar letras.');
    if (!a && req.auth.rol !== 'VIAJERO') throw new ErrorHttp(400, 'Los apellidos son obligatorios.');
    cambios.apellidos = a || null;
  }
  await p.update(cambios);
  res.json(await conPais(p));
});

// Teléfono opcional, SIN código de país (sale de pais.codigo_telefono): { id_pais, telefono } | { telefono: null }
router.put('/telefono', async (req, res) => {
  const p = req.auth.perfil;
  if (req.body?.telefono !== null && req.body?.telefono !== '') requerir(req.body, ['id_pais', 'telefono']);
  await p.update(await camposTelefono(req.body ?? {}));
  res.json(await conPais(p));
});

// ---------------------------------------------------------------------------
// CAMBIO DE CORREO: se confirma con un código que llega al correo NUEVO.
//   POST /correo/solicitar  { correo_electronico }   POST /correo/confirmar  { codigo }
// Al confirmar, el client debe refrescar la sesión (el token lleva el correo anterior).
// ---------------------------------------------------------------------------
router.post('/correo/solicitar', async (req, res) => {
  requerir(req.body, ['correo_electronico']);
  const correo = limpiar(req.body.correo_electronico).toLowerCase();
  if (!CORREO_RE.test(correo)) throw new ErrorHttp(400, 'El correo no es válido.');
  if (correo === String(req.auth.email || '').toLowerCase()) throw new ErrorHttp(400, 'Ese ya es tu correo.');
  const [existe] = await consultar('SELECT id FROM auth.users WHERE lower(email) = :correo LIMIT 1', { correo });
  if (existe) throw new ErrorHttp(409, 'Ese correo ya está registrado en otra cuenta.');
  // Un solo cambio pendiente por cuenta
  await Verificacion.destroy({ where: { proposito: 'CAMBIO_CORREO', auth_id: req.auth.id } });
  const r = await emitir({ proposito: 'CAMBIO_CORREO', correo, authId: req.auth.id });
  const { html, texto } = correoCodigo({
    titulo: 'Confirma tu nuevo correo', intro: 'Usa este código para cambiar el correo de tu cuenta de Reserbus a esta dirección.', codigo: r.codigo,
  });
  try {
    const envio = await enviarCorreo({ para: correo, asunto: `${r.codigo} es tu código de Reserbus`, texto, html });
    res.json({
      ok: true, correo, vence_en: r.vence_en, reenviar_en: r.reenviar_en, vigencia_min: VIDA_MIN,
      ...(envio.simulado && modoSimulado() && { codigo_dev: r.codigo }),
    });
  } catch (e) {
    await descartar('CAMBIO_CORREO', correo);
    throw e;
  }
});

router.post('/correo/confirmar', async (req, res) => {
  const { correo, consumir } = await validar({ proposito: 'CAMBIO_CORREO', authId: req.auth.id, codigo: req.body?.codigo });
  await cambiarCorreoAuth(req.auth.id, correo);
  await consumir();
  res.json({ ok: true, correo });
});

module.exports = router;
