import axios from 'axios';
import { useCarga } from './useCarga';

// Parámetros públicos de la plataforma (los cambia el administrador en /admin/parametros)
export interface ParametrosPublicos {
  hold_minutos: number; max_pasajeros: number; cancelar_horas_antes: number; cierre_venta_min: number;
  trasbordo_min_min: number; trasbordo_max_horas: number; plan_dias_venta: number; health_check: boolean; tareas_paralelo: number;
}
export const PARAMETROS_DEFECTO: ParametrosPublicos = {
  hold_minutos: 10, max_pasajeros: 5, cancelar_horas_antes: 8, cierre_venta_min: 30,
  trasbordo_min_min: 30, trasbordo_max_horas: 3, plan_dias_venta: 60, health_check: true, tareas_paralelo: 5,
};
export const leerParametrosPublicos = async () => ({ ...PARAMETROS_DEFECTO, ...(await axios.get<Partial<ParametrosPublicos>>('/api/parametros')).data });

// Se piden una vez y quedan en caché; mientras llegan se usan los valores por defecto
export function useParametros(): ParametrosPublicos {
  const { datos } = useCarga(leerParametrosPublicos, [], 'parametros-publicos');
  return datos ?? PARAMETROS_DEFECTO;
}
