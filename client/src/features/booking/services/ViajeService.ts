import axios from 'axios';
import { errorDe } from '../../../lib/errores';
import { MapaAsientos, PasajeroForm, ViajeReserva } from '../utils/ReservaUtil';

export interface NuevoViaje {
  tramos_programados: number[];
  pasajeros: (PasajeroForm & { asientos: Record<string, string> })[];
}

// GET /api/tramos-programados/:id/asientos
export const mapaDeAsientos = async (idTramoProgramado: string | number) =>
  (await axios.get<MapaAsientos>(`/api/tramos-programados/${idTramoProgramado}/asientos`)).data;

// Asiento pedido que otra persona ya tomó (POST /api/viajes responde 409 con la lista)
export interface AsientoRechazado {
  pasajero: number;               // 1-based: P1, P2...
  pasajero_nombre: string;
  asiento: string;                // "12A"
  id_tramo_programado: number;
  empresa: string;
  placa: string;
  origen: string;
  destino: string;
  salida_estimada: string;
}
export class AsientosNoDisponibles extends Error {
  rechazados: AsientoRechazado[];
  constructor(mensaje: string, rechazados: AsientoRechazado[]) { super(mensaje); this.rechazados = rechazados; }
}

// POST /api/viajes  (crea la reserva PENDIENTE con hold de 10 min). El server vuelve a comprobar que los
// asientos sigan libres: si no, lanza AsientosNoDisponibles con cuáles, de qué bus y de qué tramo.
export const crearViaje = async (v: NuevoViaje) => {
  try {
    return (await axios.post<{ id: number }>('/api/viajes', v)).data;
  } catch (e) {
    const d = errorDe(e);
    if (d.status === 409 && d.codigo === 'ASIENTOS_NO_DISPONIBLES') {
      throw new AsientosNoDisponibles(d.mensaje, (d.datos?.rechazados ?? []) as AsientoRechazado[]);
    }
    throw e;
  }
};

// GET /api/viajes/:id
export const obtenerViaje = async (id: string | number) => (await axios.get<ViajeReserva>(`/api/viajes/${id}`)).data;

// GET /api/viajes/mios
export const misViajes = async () => (await axios.get<ViajeReserva[]>('/api/viajes/mios')).data;

// POST /api/viajes/:id/confirmar
export const confirmarViaje = async (id: string | number) => { await axios.post(`/api/viajes/${id}/confirmar`); };

// POST /api/viajes/:id/cancelar
export const cancelarViaje = async (id: string | number) => { await axios.post(`/api/viajes/${id}/cancelar`); };
