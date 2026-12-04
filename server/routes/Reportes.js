const express = require('express');
const router = express.Router();
const { requireAuth, requireRol } = require('../middleware/auth');
const { enviarPdf } = require('../lib/pdfDocumento');
const { reporteAdmin } = require('../services/exportaciones');

// Montado en /api/reportes. Listados del administrador en PDF (descarga directa; el client usa las tareas):
//   /empresas.pdf  /usuarios.pdf (?tipo= &estado= &q= &id_empresa=)  /terminales.pdf
router.use(requireAuth, requireRol('ADMIN'));

router.get('/:tipo.pdf', async (req, res) => {
  const r = await reporteAdmin(req.params.tipo, req.query);
  enviarPdf(res, r.buffer, r.nombre);
});

module.exports = router;
