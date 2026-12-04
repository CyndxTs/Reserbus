import axios from 'axios';
import { Itinerario, Orden, PuntoTerminal, Servicio } from '../utils/BuscarViajeUtil';

export interface ParametrosBusqueda {
  origen: string | number;     // id de departamento
  destino: string | number;    // id de departamento
  embarque?: number[];         // terminales de origen elegidos (vacío = todos)
  llegada?: number[];          // terminales de destino elegidos
  fecha: string;            // YYYY-MM-DD (día local del terminal de origen)
  pasajeros: number;
  orden?: Orden;
  servicios?: number[];     // ids de servicios: solo buses que los tengan todos
}

export interface RespuestaBusqueda { total: number; resultados: Itinerario[]; embarques: PuntoTerminal[]; llegadas: PuntoTerminal[] }

// GET /api/busqueda (de departamento a departamento; los terminales filtran los resultados)
export async function buscar(p: ParametrosBusqueda): Promise<RespuestaBusqueda> {
  const { data } = await axios.get<RespuestaBusqueda>('/api/busqueda', {
    params: {
      origen: p.origen, destino: p.destino, fecha: p.fecha, pasajeros: p.pasajeros, orden: p.orden,
      ...(p.servicios?.length && { servicios: p.servicios.join(',') }),
      ...(p.embarque?.length && { embarque: p.embarque.join(',') }),
      ...(p.llegada?.length && { llegada: p.llegada.join(',') }),
    },
  });
  return data;
}

// GET /api/servicios
export async function listarServicios(): Promise<Servicio[]> {
  const { data } = await axios.get<Servicio[]>('/api/servicios');
  return data;
}
