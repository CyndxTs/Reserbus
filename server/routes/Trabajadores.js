const express = require('express');
const router = express.Router();
const { paginacion, busqueda, sqlPagina, codigoRuta } = require('../lib/paginacion');
const { requireAuth, requireRol } = require('../middleware/auth');
const { ErrorHttp } = require('../lib/errores');
const { consultar } = require('../lib/sql');
const { crearTrabajador, editarUsuario, reenviarInvitacion } = require('../services/usuarios');
const { Trabajador } = require('../models');

// Personal de MI empresa (trabajador ADMINISTRATIVO): choferes (sin cuenta) y otros administrativos (con invitación)
router.use(requireAuth, requireRol('EMPRESA'));

const propio = async (req) => {
  const t = await Trabajador.findOne({ where: { id: req.params.id, id_empresa: req.auth.id_empresa } });
  if (!t) throw new ErrorHttp(404, 'Trabajador no encontrado.');
  return t;
};

// ?tipo=CHOFER|ADMINISTRATIVO &q=
router.get('/', async (req, res) => {
  res.json(await consultar(
    `SELECT t.id, t.tipo, t.nombres, t.apellidos, t.activo, t.id_pais, t.telefono, p.codigo_telefono,
            COALESCE(u.email, t.correo_electronico) AS correo, (t.auth_id IS NOT NULL) AS tiene_cuenta,
            u.last_sign_in_at AS ultimo_acceso,
            (SELECT count(*)::int FROM reserbus.plan_has_trabajador pt JOIN reserbus.plan pl ON pl.id = pt.id_plan
              WHERE pt.id_trabajador = t.id AND pl.activo) AS planes
       FROM reserbus.trabajador t
       LEFT JOIN auth.users u ON u.id = t.auth_id
       LEFT JOIN reserbus.pais p ON p.id = t.id_pais
      WHERE t.id_empresa = :empresa
        AND (CAST(:tipo AS text) IS NULL OR t.tipo::text = CAST(:tipo AS text))
        AND (CAST(:q AS text) IS NULL OR lower(t.nombres || ' ' || t.apellidos || ' ' || COALESCE(u.email, t.correo_electronico, '')) LIKE CAST(:q AS text))
        AND (CAST(:estado AS text) IS NULL OR t.activo = (CAST(:estado AS text) = 'ACTIVO'))
      ORDER BY t.tipo DESC, t.apellidos, t.nombres${sqlPagina(paginacion(req))}`,
    { empresa: req.auth.id_empresa, tipo: req.query.tipo || null, q: busqueda(req.query.q), estado: req.query.estado || null }
  ));
});

// { tipo: 'CHOFER' | 'ADMINISTRATIVO', nombres, apellidos, correo_electronico (obligatorio para administrativo), id_pais?, telefono? }
router.post('/', async (req, res) => {
  res.status(201).json(await crearTrabajador(req.auth.id_empresa, req.body || {}));
});

// { activo, nombres, apellidos, id_pais, telefono, correo_electronico (solo chofer) }
router.patch('/:id', async (req, res) => {
  const t = await propio(req);
  const body = req.body || {};
  if (body.correo_electronico !== undefined) {
    if (t.tipo !== 'CHOFER') throw new ErrorHttp(400, 'El correo de un administrativo lo cambia él mismo desde Mi cuenta.');
    const c = String(body.correo_electronico || '').trim().toLowerCase();
    if (c && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c)) throw new ErrorHttp(400, 'El correo no es válido.');
    await t.update({ correo_electronico: c || null });
  }
  res.json(await editarUsuario('TRABAJADOR', t.id, body, { authIdQuienEdita: req.auth.id }));
});

router.post('/:id/invitacion', async (req, res) => {
  const t = await propio(req);
  res.json({ ok: true, ...(await reenviarInvitacion('TRABAJADOR', t.id)) });
});

module.exports = router;
