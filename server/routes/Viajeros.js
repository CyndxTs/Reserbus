const express = require('express');
const router = express.Router();
const { Viajero, Pais } = require('../models');
const { requireAuth, requireRol } = require('../middleware/auth');
const { ErrorHttp, requerir } = require('../lib/errores');
const { crearViajero } = require('../services/usuarios');
const { validarDocumento } = require('../services/documentos');
const { eliminarCuentaViajero } = require('../services/cuentas');

// El registro público (correo o Google) pasa por /api/auth: el perfil de "viajero" solo se crea cuando
// el usuario confirma el código que le llega al correo. No hay /signup ni /signin aquí.

router.get('/me', requireAuth, requireRol('VIAJERO'), (req, res) => res.json(req.auth.perfil));

// { nombres, apellidos, tipo_documento, numero_documento }. El documento (los dos campos juntos) se
// precarga como "pasajero 1" al reservar. El teléfono tiene su propio flujo (/api/cuenta/telefono).
router.put('/me', requireAuth, requireRol('VIAJERO'), async (req, res) => {
  const { nombres, apellidos, tipo_documento, numero_documento } = req.body || {};
  const cambios = {};
  const p = req.auth.perfil;
  const norm = (v) => String(v ?? '').trim().replace(/\s+/g, ' ');
  if (nombres !== undefined) {
    if (!String(nombres).trim()) throw new ErrorHttp(400, 'Los nombres no pueden estar vacíos.');
    cambios.nombres = String(nombres).trim().replace(/\s+/g, ' ');
  }
  if (apellidos !== undefined) cambios.apellidos = String(apellidos ?? '').trim().replace(/\s+/g, ' ') || null;
  if (tipo_documento !== undefined || numero_documento !== undefined) {
    const vacio = (v) => v === undefined || v === null || v === '';
    if (vacio(tipo_documento) && vacio(numero_documento)) {
      cambios.tipo_documento = null; cambios.numero_documento = null;
    } else {
      const d = validarDocumento(tipo_documento, numero_documento);
      cambios.tipo_documento = d.tipo_documento; cambios.numero_documento = d.numero_documento;
    }
  }
  await req.auth.perfil.update(cambios);
  await req.auth.perfil.reload({ include: [{ model: Pais }] });
  res.json(req.auth.perfil);
});

// Eliminar mi cuenta: cancela las reservas que aún no salieron, anonimiza el perfil y borra la cuenta de
// Supabase Auth. El historial de viajes pasados se conserva sin datos de la cuenta.
router.delete('/me', requireAuth, requireRol('VIAJERO'), async (req, res) => {
  await eliminarCuentaViajero(req.auth.perfil, req.auth.id);
  res.json({ ok: true });
});

router.get('/', requireAuth, requireRol('ADMIN'), async (req, res) => {
  res.json(await Viajero.findAll({ where: { eliminado_en: null }, order: [['id', 'ASC']] }));
});

// ADMIN: crear viajero { correo_electronico, nombres, apellidos, id_pais?, telefono? } (le llega una invitación)
router.post('/', requireAuth, requireRol('ADMIN'), async (req, res) => {
  res.status(201).json(await crearViajero(req.body || {}));
});

module.exports = router;
