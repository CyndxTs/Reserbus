import { useCarga } from '../../lib/useCarga';
import { listarBuses, listarPersonal, listarRutas, listarServiciosEmpresa, listarTiposAsiento, listarTiposBus } from './services/EmpresaService';

// Listas para selectores de formularios. Quedan en caché y se refrescan al editar lo que muestran.
export const useBusesSel = () => useCarga(() => listarBuses({ desde: 0, limite: 100, estado: 'ACTIVO' }), [], 'empresa-buses-sel');
export const useChoferesSel = () => useCarga(() => listarPersonal({ desde: 0, limite: 100, tipo: 'CHOFER', estado: 'ACTIVO' }), [], 'empresa-choferes-sel');
export const useRutasSel = () => useCarga(() => listarRutas({ desde: 0, limite: 100 }), [], 'empresa-rutas-sel');
export const useTiposSel = () => useCarga(() => listarTiposBus({ desde: 0, limite: 100 }), [], 'empresa-tipos-sel');
export const useAsientosSel = () => useCarga(() => listarTiposAsiento({ desde: 0, limite: 100 }), [], 'empresa-asientos-sel');
export const useServiciosSel = () => useCarga(() => listarServiciosEmpresa({ desde: 0, limite: 100 }), [], 'empresa-servicios-sel');
