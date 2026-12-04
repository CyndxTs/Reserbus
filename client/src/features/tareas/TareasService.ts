import axios from 'axios';
import type { PasoTarea } from '../../lib/health';

export type EstadoTarea = 'EN_COLA' | 'EN_PROCESO' | 'COMPLETADA' | 'FALLIDA' | 'CANCELADA';
export type TipoTarea =
  | 'PDF_REPORTE' | 'PDF_MANIFIESTO' | 'PDF_VENTAS' | 'PDF_BOLETO' | 'PDF_HISTORIAL'
  | 'CORREO_BOLETO' | 'GENERAR_SALIDAS';

export interface Tarea {
  id: string;
  tipo: TipoTarea | 'HEALTH' | 'EDICION' | 'RECARGA';
  titulo: string;
  estado: EstadoTarea;
  pasos: PasoTarea[];
  progreso: number;
  resumen?: Record<string, unknown> | null;
  error?: string | null;
  archivo_nombre?: string | null;
  tiene_archivo?: boolean;
  descargada?: boolean;
  en_cola_antes?: number;
  creada_en?: string;
}

export const listarTareas = async () => (await axios.get<{ maximo: number; tareas: Tarea[] }>('/api/tareas')).data;
export const crearTarea = async (tipo: TipoTarea, parametros: Record<string, unknown> = {}) =>
  (await axios.post<Tarea>('/api/tareas', { tipo, parametros })).data;
export const quitarTarea = async (id: string) => { await axios.delete(`/api/tareas/${id}`); };
export const reintentarTarea = async (id: string) => (await axios.post<Tarea>(`/api/tareas/${id}/reintentar`)).data;

async function guardarBlob(data: Blob, nombre: string) {
  const href = URL.createObjectURL(data);
  const a = document.createElement('a');
  a.href = href;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 10000);
}
export async function descargarArchivo(t: Pick<Tarea, 'id' | 'archivo_nombre'>) {
  const { data } = await axios.get<Blob>(`/api/tareas/${t.id}/archivo`, { responseType: 'blob' });
  await guardarBlob(data, t.archivo_nombre || 'archivo');
}
