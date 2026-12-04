import axios from 'axios';
import { errorDe } from '../../../lib/errores';
import { codigoReserva } from '../utils/ReservaUtil';

export type ResultadoBoleto = { ok: true; mensaje: string } | { ok: false; mensaje: string };

// Cuando se pide un blob, el cuerpo del error también llega como blob: se lee para mostrar el mensaje del server
async function mensajeDeBlob(e: unknown): Promise<string> {
  if (axios.isAxiosError(e) && e.response?.data instanceof Blob) {
    try { return JSON.parse(await e.response.data.text()).error ?? 'No se pudo generar el boleto.'; } catch { /* usa el genérico */ }
  }
  return errorDe(e, 'No se pudo generar el boleto.').mensaje;
}

// GET /api/viajes/:id/boleto.pdf -> baja el PDF (solo reservas confirmadas)
export async function descargarBoleto(idViaje: number): Promise<ResultadoBoleto> {
  try {
    const { data } = await axios.get<Blob>(`/api/viajes/${idViaje}/boleto.pdf`, { responseType: 'blob' });
    const url = URL.createObjectURL(data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `boleto-${codigoReserva(idViaje)}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return { ok: true, mensaje: 'Descargamos tu boleto en PDF.' };
  } catch (e) {
    return { ok: false, mensaje: await mensajeDeBlob(e) };
  }
}

// POST /api/viajes/:id/boleto/correo -> envía el PDF al correo de la cuenta
export async function enviarBoletoPorCorreo(idViaje: number): Promise<ResultadoBoleto> {
  try {
    const { data } = await axios.post<{ enviado_a: string }>(`/api/viajes/${idViaje}/boleto/correo`);
    return { ok: true, mensaje: `Te enviamos el boleto a ${data.enviado_a}.` };
  } catch (e) {
    return { ok: false, mensaje: errorDe(e, 'No se pudo enviar el correo.').mensaje };
  }
}
