import axios from 'axios';
import { errorDe } from '../../../lib/errores';

export interface MensajeContacto { nombre: string; email: string; mensaje: string }

// POST /api/contacto
export async function enviarMensaje(m: MensajeContacto): Promise<{ ok: boolean; mensaje: string }> {
  try {
    await axios.post('/api/contacto', m);
    return { ok: true, mensaje: '¡Mensaje enviado! Te responderemos por correo.' };
  } catch (e) {
    return { ok: false, mensaje: errorDe(e, 'No se pudo enviar el mensaje.').mensaje };
  }
}
