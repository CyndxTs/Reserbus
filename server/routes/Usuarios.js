const express = require('express');
const router = express.Router();
const { requireAuth, requireRol } = require('../middleware/auth');
const { ErrorHttp } = require('../lib/errores');
const {
  listarUsuarios, editarUsuario, reenviarInvitacion, crearAdministrador, crearTrabajador, crearViajero,
} = require('../services/usuarios');

// Módulo "Usuarios" del administrador. "Eliminar" = deshabilitar (se conserva el historial y se puede reactivar).
router.use(requireAuth, requireRol('ADMIN'));

// ?tipo=ADMINISTRADOR|TRABAJADOR|VIAJERO &q= &estado=activos|deshabilitados &id_empresa= &pagina= &limite=
router.get('/', async (req, res) => {
  const { tipo, q, estado, id_empresa, limite, desde } = req.query;
  const lim = Math.min(Math.max(Number(limite) || 30, 1), 100);
  const pagina = req.query.pagina || Math.floor((Number(desde) || 0) / lim) + 1;
  res.json(await listarUsuarios({ tipo, q, estado, idEmpresa: id_empresa, pagina, limite: lim }));
});

// { tipo: ADMINISTRADOR | TRABAJADOR | VIAJERO, correo_electronico, nombres, apellidos, id_empresa?, tipo_trabajador?, id_pais?, telefono? }
// Las cuentas reciben un correo de invitación para crear su contraseña.
router.post('/', async (req, res) => {
  const b = req.body || {};
  let r;
  if (b.tipo === 'ADMINISTRADOR') r = await crearAdministrador(b);
  else if (b.tipo === 'VIAJERO') r = await crearViajero(b);
  else if (b.tipo === 'TRABAJADOR') {
    if (!b.id_empresa) throw new ErrorHttp(400, 'Elige la empresa del trabajador.');
    r = await crearTrabajador(Number(b.id_empresa), { ...b, tipo: b.tipo_trabajador || 'ADMINISTRATIVO' });
  } else throw new ErrorHttp(400, 'tipo debe ser ADMINISTRADOR, TRABAJADOR o VIAJERO.');
  res.status(201).json(r);
});

// { activo, nombres, apellidos, id_pais, telefono }
router.patch('/:tipo/:id', async (req, res) => {
  res.json(await editarUsuario(req.params.tipo, Number(req.params.id), req.body || {}, { authIdQuienEdita: req.auth.id }));
});

router.post('/:tipo/:id/invitacion', async (req, res) => {
  res.json({ ok: true, ...(await reenviarInvitacion(req.params.tipo, Number(req.params.id))) });
});

module.exports = router;
