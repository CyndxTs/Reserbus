// Límite simple por IP y ruta en memoria (por instancia). Suficiente para frenar abusos de un proyecto académico.
module.exports = ({ ventanaMs = 60_000, maximo = 30 } = {}) => {
  const hits = new Map();
  return (req, res, next) => {
    if (req.method === 'GET' || req.method === 'OPTIONS') return next();
    const ahora = Date.now();
    const k = `${req.ip}|${req.baseUrl}${req.path}`;
    const h = hits.get(k);
    if (!h || ahora - h.desde > ventanaMs) hits.set(k, { desde: ahora, n: 1 });
    else if (++h.n > maximo) {
      res.set('Retry-After', String(Math.ceil((h.desde + ventanaMs - ahora) / 1000)));
      return res.status(429).json({ error: 'Demasiados intentos. Espera un minuto e inténtalo de nuevo.' });
    }
    if (hits.size > 5000) for (const [kk, v] of hits) if (ahora - v.desde > ventanaMs) hits.delete(kk);
    next();
  };
};
