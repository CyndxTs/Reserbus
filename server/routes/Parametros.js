const express = require('express');
const router = express.Router();
const { requireAuth, requireRol } = require('../middleware/auth');
const { ErrorHttp } = require('../lib/errores');
const { consultar } = require('../lib/sql');
const { DEFINICION, PORCLAVE, leerParametros, olvidarParametros, normalizar } = require('../lib/parametros');

// Montado en /api/parametros. Parámetros de la plataforma.
//   GET              (público) -> { clave: valor, ... }
//   GET /definicion  (ADMIN)   -> [{ seccion, clave, titulo, descripcion, tipo, min, max, paso, unidad, defecto, valor }]
//   PUT              (ADMIN)   { clave: valor, ... } -> valores
router.get('/', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(await leerParametros());
});

router.get('/definicion', requireAuth, requireRol('ADMIN'), async (req, res) => {
  const v = await leerParametros();
  res.json(DEFINICION.map((d) => ({ ...d, valor: v[d.clave] })));
});

router.put('/', requireAuth, requireRol('ADMIN'), async (req, res) => {
  const cambios = Object.entries(req.body || {}).filter(([k]) => k in PORCLAVE);
  if (!cambios.length) throw new ErrorHttp(400, 'No hay parámetros que cambiar.');
  for (const [clave, valor] of cambios) {
    const d = PORCLAVE[clave];
    const v = normalizar(d, valor);
    if (v === null) throw new ErrorHttp(400, d.tipo === 'si_no' ? `«${d.titulo}» debe ser sí o no.` : `«${d.titulo}» debe estar entre ${d.min} y ${d.max}.`);
    await consultar(
      `INSERT INTO reserbus.parametro (clave, valor, actualizado_en) VALUES (:clave, CAST(:valor AS jsonb), now())
       ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor, actualizado_en = now() RETURNING clave`,
      { clave, valor: JSON.stringify(v) });
  }
  olvidarParametros();
  res.json(await leerParametros());
});

module.exports = router;
