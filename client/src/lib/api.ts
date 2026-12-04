import axios from 'axios';
import { supabase } from './supabase';

// En desarrollo se deja vacío: las rutas "/api/..." pasan por el proxy de Vite hacia el server.
// En producción (Vercel) apunta a la URL del server desplegado.
export const API_URL = (import.meta.env.VITE_API_URL as string | undefined) || '';

let configurado = false;

// Agrega "Authorization: Bearer <token>" a toda petición axios hacia NUESTRO server:
//  - rutas relativas ("/api/...")  -> mismo origen / proxy
//  - URLs absolutas que empiecen con API_URL
// Nunca se envía el token a otros dominios.
export function setupAxiosAuth() {
  if (configurado) return;
  configurado = true;

  if (API_URL) axios.defaults.baseURL = API_URL;
  // Cada pedido espera a lo mucho 30 s (las tareas reintentan solas hasta 3 veces)
  axios.defaults.timeout = 30000;

  axios.interceptors.request.use(async (config) => {
    const url = config.url || '';
    // Ninguna llamada sale hasta que termina el health check del arranque
    if (!url.includes('/api/health')) {
      const { listo } = await import('./health');
      await listo;
    }
    const esAbsoluta = /^https?:\/\//i.test(url);
    const haciaNuestraApi = !esAbsoluta || (!!API_URL && url.startsWith(API_URL));

    if (haciaNuestraApi && !config.headers.has('Authorization')) {
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        config.headers.set('Authorization', `Bearer ${data.session.access_token}`);
      }
    }
    return config;
  });

  // Sesión de trabajo vencida (8 h) o cerrada: lo maneja ClientContext (pantalla "vuelve a iniciar sesión")
  axios.interceptors.response.use(undefined, (error) => {
    const d = error?.response?.data;
    if (error?.response?.status === 401 && d && typeof d === 'object' && d.codigo === 'SESION_EXPIRADA') {
      window.dispatchEvent(new CustomEvent(EVENTO_SESION_EXPIRADA, { detail: d.error }));
    }
    return Promise.reject(error);
  });
}

export const EVENTO_SESION_EXPIRADA = 'reserbus:sesion-expirada';
