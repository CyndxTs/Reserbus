const express = require('express');
const router = express.Router();
const { sequelize } = require('../models');

// Público: GET /api/health. Responder ya prueba que el servidor está arriba; luego se prueba la base de datos
// (en el plan gratuito de Supabase puede estar pausada o tardar en despertar).
//   200 { servidor: 'ok', base_de_datos: 'ok', latencia_bd_ms }
//   503 { servidor: 'ok', base_de_datos: 'caida', error }
router.get('/', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (req.query.solo === 'servidor') return res.json({ servidor: 'ok', hora: new Date().toISOString() });
  const t0 = Date.now();
  try {
    await Promise.race([
      sequelize.query('SELECT 1'),
      new Promise((_, rej) => setTimeout(() => rej(new Error('La base de datos no respondió en 8 s.')), 8000)),
    ]);
    res.json({ servidor: 'ok', base_de_datos: 'ok', latencia_bd_ms: Date.now() - t0, hora: new Date().toISOString() });
  } catch (e) {
    res.status(503).json({ servidor: 'ok', base_de_datos: 'caida', error: e.message || 'Sin conexión con la base de datos.' });
  }
});

module.exports = router;
