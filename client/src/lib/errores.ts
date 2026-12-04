import axios from 'axios';

// Lee el error que devuelve el server: { error, codigo?, reintentar_en?, ... }
export interface ErrorApi {
  mensaje: string;
  codigo?: string;
  reintentarEn?: number;     // segundos (HTTP 429 al pedir otro código muy pronto)
  status?: number;
  datos?: Record<string, unknown>;
}

export function errorDe(e: unknown, porDefecto = 'Ocurrió un error. Intenta de nuevo.'): ErrorApi {
  if (axios.isAxiosError(e)) {
    const d = (e.response?.data ?? {}) as { error?: string; codigo?: string; reintentar_en?: number };
    return {
      mensaje: d.error || (e.response ? porDefecto : e.code === 'ECONNABORTED' ? 'El servidor tardó más de 30 s en responder.' : 'No se pudo conectar con el servidor.'),
      codigo: d.codigo, reintentarEn: d.reintentar_en, status: e.response?.status, datos: d as Record<string, unknown>,
    };
  }
  return { mensaje: porDefecto };
}
