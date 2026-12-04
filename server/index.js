// IMPORTS
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const db = require('./models');
const { manejadorErrores, noEncontrado } = require('./lib/errores');
const app = express();
// MIDDLEWARE
const { enProduccion, conPeticion } = require('./lib/entorno');
const EN_PRODUCCION = enProduccion();   // NODE_ENV=production o desplegado en Vercel
const ORIGENES = (process.env.CLIENT_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
// En local se permite el client de Vite sin tener que tocar el .env
if (!EN_PRODUCCION) ORIGENES.push('http://localhost:3000', 'http://127.0.0.1:3000');

app.disable('x-powered-by');
app.use(conPeticion);                          // recuerda el Origin para los enlaces de los correos
app.use(express.json({ limit: '2mb' }));      // 2 MB: alcanza para las importaciones CSV
app.use(cors({ origin: ORIGENES }));
// Cabeceras de seguridad básicas (la API solo devuelve JSON, PDF y CSV)
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'same-site',
    ...(EN_PRODUCCION && { 'Strict-Transport-Security': 'max-age=15552000; includeSubDomains' }),
  });
  next();
});
// Límite de intentos para login asistido, códigos, recuperación y contacto
app.use(['/api/auth', '/api/contacto', '/api/cuenta/correo'], require('./middleware/limite')({ ventanaMs: 60_000, maximo: 30 }));

// Bloquea peticiones que no vengan de tu client (ej: escribir la URL en el navegador).
// Solo en producción: en local puedes usar Postman, reserbus.http o `npm run prueba`.
if (EN_PRODUCCION) {
  app.use((req, res, next) => {
    if (req.method === 'OPTIONS') return next();   // preflight de CORS
    const origin = req.headers.origin;
    const referer = req.headers.referer || '';
    const ok = ORIGENES.includes(origin) || ORIGENES.some(o => referer.startsWith(o));
    if (!ok) return res.status(403).json({ error: 'Forbidden' });
    next();
  });
}
// ENDPOINTS
app.use(['/api/health', '/api/salud'], require('./routes/Health'));   // público: servidor + base de datos
app.use('/api/auth', require('./routes/Auth'));
app.use('/api/administradores', require('./routes/Administradores'));
app.use('/api/empresas', require('./routes/Empresas'));
app.use('/api/trabajadores', require('./routes/Trabajadores'));
app.use('/api/viajeros', require('./routes/Viajeros'));
app.use('/api/cuenta', require('./routes/Cuenta'));              // Mi cuenta: datos, teléfono y cambio de correo
app.use('/api/usuarios', require('./routes/Usuarios'));          // ADMIN: todos los usuarios
app.use('/api/reportes', require('./routes/Reportes'));          // ADMIN: listados en PDF
app.use('/api/empresa', require('./routes/Operacion'));          // EMPRESA: salidas, manifiesto y ventas
app.use('/api/contacto', require('./routes/Contacto'));
app.use('/api', require('./routes/Ubicaciones'));            // /paises /departamentos /terminales /tramos
app.use('/api/servicios', require('./routes/Servicios'));
app.use('/api/tipos-de-bus', require('./routes/TiposDeBus'));
app.use('/api/tipos-de-asiento', require('./routes/TiposDeAsiento'));
app.use('/api/tarifas', require('./routes/Tarifas'));
app.use('/api/buses', require('./routes/Buses'));
app.use('/api/rutas', require('./routes/Rutas'));
app.use('/api/planes', require('./routes/Planes'));
app.use('/api/tramos-programados', require('./routes/TramosProgramados'));
app.use('/api/busqueda', require('./routes/Busqueda'));
app.use('/api/viajes', require('./routes/Viajes'));
app.use('/api/tareas', require('./routes/Tareas'));             // tareas en segundo plano del usuario
app.use('/api/parametros', require('./routes/Parametros'));     // parámetros de la plataforma (health check)
app.use(noEncontrado);
app.use(manejadorErrores);
// SERVER
module.exports = app;
if (require.main === module) {
  db.sequelize.authenticate().then(() => {
    app.listen(process.env.PORT || 3001, () =>
      console.log('Servidor corriendo y conectado a Supabase'));
  });
}