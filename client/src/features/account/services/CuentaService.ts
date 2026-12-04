import axios from 'axios';
import { supabase } from '../../../lib/supabase';
import { errorDe } from '../../../lib/errores';
import { EnvioCodigo } from '../../auth/services/AuthService';
import { TipoDocumentoCuenta } from '../../auth/ClientContext';

export type ResultadoServicio<T = object> = ({ ok: true } & T) | { ok: false; mensaje: string; reintentarEn?: number };
const fallo = (e: unknown, porDefecto: string) => { const d = errorDe(e, porDefecto); return { ok: false as const, mensaje: d.mensaje, reintentarEn: d.reintentarEn }; };

// PUT /api/cuenta/datos (cualquier rol): nombres y apellidos
export async function guardarDatos(d: { nombres: string; apellidos: string }): Promise<ResultadoServicio> {
  try { await axios.put('/api/cuenta/datos', d); return { ok: true }; } catch (e) { return fallo(e, 'No se pudo guardar.'); }
}

// PUT /api/viajeros/me (solo viajero): además el documento que se precarga como pasajero 1
export async function guardarPerfilViajero(d: { nombres: string; apellidos: string; tipo_documento: TipoDocumentoCuenta | ''; numero_documento: string }): Promise<ResultadoServicio> {
  try { await axios.put('/api/viajeros/me', d); return { ok: true }; } catch (e) { return fallo(e, 'No se pudo guardar.'); }
}

// PUT /api/cuenta/telefono: número SIN código de país (null = quitarlo)
export async function guardarTelefono(d: { id_pais: number; telefono: string } | null): Promise<ResultadoServicio> {
  try { await axios.put('/api/cuenta/telefono', d ?? { telefono: null }); return { ok: true }; } catch (e) { return fallo(e, 'No se pudo guardar el teléfono.'); }
}

// Cambio de correo: código de 6 dígitos al correo NUEVO
export async function pedirCambioCorreo(correo: string): Promise<ResultadoServicio<{ envio: EnvioCodigo }>> {
  try { const { data } = await axios.post<EnvioCodigo>('/api/cuenta/correo/solicitar', { correo_electronico: correo }); return { ok: true, envio: data }; }
  catch (e) { return fallo(e, 'No se pudo enviar el código.'); }
}
export async function confirmarCambioCorreo(codigo: string): Promise<ResultadoServicio<{ correo: string }>> {
  try { const { data } = await axios.post<{ correo: string }>('/api/cuenta/correo/confirmar', { codigo }); return { ok: true, correo: data.correo }; }
  catch (e) { return fallo(e, 'No se pudo confirmar el código.'); }
}

// DELETE /api/viajeros/me: cancela las reservas que aún no salieron, anonimiza el perfil y borra la cuenta de acceso
export async function eliminarCuenta(): Promise<ResultadoServicio> {
  try { await axios.delete('/api/viajeros/me'); await supabase.auth.signOut(); return { ok: true }; }
  catch (e) { return fallo(e, 'No se pudo eliminar la cuenta.'); }
}
