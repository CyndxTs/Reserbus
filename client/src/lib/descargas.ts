import axios from 'axios';
import { errorDe } from './errores';

// Descarga un PDF del server (con el token) y lo guarda con su nombre. Devuelve un mensaje de error o null.
export async function descargarPdf(url: string, nombre: string, params?: Record<string, unknown>): Promise<string | null> {
  try {
    const { data } = await axios.get<Blob>(url, { responseType: 'blob', params });
    const href = URL.createObjectURL(data);
    const a = document.createElement('a');
    a.href = href;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 10000);
    return null;
  } catch (e) {
    if (axios.isAxiosError(e) && e.response?.data instanceof Blob) {
      try { return JSON.parse(await e.response.data.text()).error ?? 'No se pudo generar el PDF.'; } catch { /* genérico */ }
    }
    return errorDe(e, 'No se pudo generar el PDF.').mensaje;
  }
}
