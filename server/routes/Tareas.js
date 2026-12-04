const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { crearTarea, listarTareas, tareaDe, archivoDe, ocultarTarea, reintentarTarea } = require('../services/tareas');
const { leerParametros } = require('../lib/parametros');

// Montado en /api/tareas. Cada usuario solo ve y descarga SUS tareas (auth_id del token + id de la tarea).
router.use(requireAuth);

// Tareas visibles del usuario (en cola, en proceso y terminadas sin cerrar en las últimas 24 h)
router.get('/', async (req, res) => {
  res.json({ maximo: (await leerParametros()).tareas_paralelo, tareas: await listarTareas(req.auth.id) });
});

// { tipo, parametros } -> 201 tarea EN_COLA (empieza sola si hay cupo)
router.post('/', async (req, res) => {
  const { tipo, parametros } = req.body || {};
  res.status(201).json(await crearTarea(req.auth, tipo, parametros));
});

router.get('/:id', async (req, res) => {
  res.json(await tareaDe(req.auth.id, req.params.id));
});

// Reintento manual de una tarea fallida
router.post('/:id/reintentar', async (req, res) => {
  res.json(await reintentarTarea(req.auth.id, req.params.id));
});

// Archivo resultante (PDF)
router.get('/:id/archivo', async (req, res) => {
  const t = await archivoDe(req.auth.id, req.params.id);
  res.set({
    'Content-Type': t.archivo_tipo || 'application/octet-stream',
    'Content-Disposition': `attachment; filename="${t.archivo_nombre}"`,
    'Cache-Control': 'no-store',
  }).send(t.archivo);
});

// Quitar del panel (o cancelar si aún está en cola)
router.delete('/:id', async (req, res) => {
  await ocultarTarea(req.auth.id, req.params.id);
  res.status(204).end();
});

module.exports = router;
