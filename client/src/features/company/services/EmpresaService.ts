import axios from 'axios';
import { Invitacion, Lote, params } from '../../admin/services/AdminService';

// ---- Flota ----
export interface Servicio { id: number; id_empresa: number | null; nombre: string; generico?: boolean }
export interface TipoAsiento { id: number; id_empresa: number; nombre: string; tarifa_extra: string | number }
export interface Rango { id_tipo_bus: number; fila_desde: number; fila_hasta: number; id_tipo_asiento: number; TipoAsiento?: TipoAsiento }
export interface TipoBus { id: number; id_empresa: number; nombre: string; filas: number; asientos_por_fila: number; total_asientos: number; rangos: Rango[] }
export interface Bus { id: number; id_empresa: number; id_tipo_bus: number; placa: string; activo: boolean; TipoBus?: TipoBus; servicios: Servicio[] }

export const listarBuses = async (p?: Partial<Lote> & { q?: string; estado?: string; id_tipo_bus?: number | '' }) => (await axios.get<Bus[]>('/api/buses', { params: params({ ...p }) })).data;
export const crearBus = async (d: { placa: string; id_tipo_bus: number; servicios: number[] }) => (await axios.post<Bus>('/api/buses', d)).data;
export const editarBus = async (id: number, d: Partial<{ placa: string; id_tipo_bus: number; activo: boolean; servicios: number[] }>) => (await axios.put<Bus>(`/api/buses/${id}`, d)).data;
export const listarTiposBus = async (p?: Lote) => (await axios.get<TipoBus[]>('/api/tipos-de-bus', { params: params({ ...p }) })).data;
export const crearTipoBus = async (d: { nombre: string; filas: number; asientos_por_fila: number; rangos: { fila_desde: number; fila_hasta: number; id_tipo_asiento: number }[] }) =>
  (await axios.post<TipoBus>('/api/tipos-de-bus', d)).data;
export const editarRangos = async (id: number, rangos: { fila_desde: number; fila_hasta: number; id_tipo_asiento: number }[]) =>
  (await axios.put<TipoBus>(`/api/tipos-de-bus/${id}/rangos`, { rangos })).data;
export const listarTiposAsiento = async (p?: Lote) => (await axios.get<TipoAsiento[]>('/api/tipos-de-asiento', { params: params({ ...p }) })).data;
export const crearTipoAsiento = async (d: { nombre: string; tarifa_extra: number }) => (await axios.post<TipoAsiento>('/api/tipos-de-asiento', d)).data;
export const editarTipoAsiento = async (id: number, d: { nombre?: string; tarifa_extra?: number }) => (await axios.put<TipoAsiento>(`/api/tipos-de-asiento/${id}`, d)).data;
export const listarServiciosEmpresa = async (p?: Partial<Lote> & { q?: string; origen?: '' | 'PROPIO' | 'GENERICO' }) => (await axios.get<Servicio[]>('/api/servicios/empresa', { params: params({ ...p }) })).data;
export const crearServicioPropio = async (nombre: string) => (await axios.post<Servicio>('/api/servicios', { nombre })).data;
export const editarServicioPropio = async (id: number, nombre: string) => (await axios.put<Servicio>(`/api/servicios/${id}`, { nombre })).data;
export const borrarServicioPropio = async (id: number) => { await axios.delete(`/api/servicios/${id}`); };

// ---- Rutas, horarios y tarifas ----
export interface TerminalRef { id: number; nombre: string; direccion?: string }
export interface RutaTramo { id_ruta: number; id_tramo: number; posicion: number; duracion_min: number; Tramo: { id: number; id_terminal_origen: number; id_terminal_destino: number; origen: TerminalRef; destino: TerminalRef } }
export interface Horario { id: number; id_ruta: number; hora_salida: string }
export interface Ruta { id: number; id_empresa: number; nombre: string; codigo: string; tramos: RutaTramo[]; horarios: Horario[] }
export interface Tarifa { id_tipo_bus: number; tipo_bus: string; id_tramo: number; origen: string; destino: string; monto_base: number }

export const listarRutas = async (p?: Partial<Lote> & { q?: string }) => (await axios.get<Ruta[]>('/api/rutas', { params: params({ ...p }) })).data;
export interface TarifaNueva { posicion: number; id_tipo_bus: number; monto_base: number }
export const crearRuta = async (d: { nombre: string; paradas: { id_terminal: number; duracion_min?: number }[]; con_vuelta: boolean; nombre_vuelta?: string; tarifas?: TarifaNueva[] }) =>
  (await axios.post<Ruta[]>('/api/rutas', d)).data;
export const renombrarRuta = async (id: number, nombre: string) => (await axios.put<Ruta>(`/api/rutas/${id}`, { nombre })).data;
export const borrarRuta = async (id: number) => { await axios.delete(`/api/rutas/${id}`); };
export const agregarHorario = async (idRuta: number, horaUtc: string) => (await axios.post<Horario>(`/api/rutas/${idRuta}/horarios`, { hora_salida: horaUtc })).data;
export const borrarHorario = async (idRuta: number, idHorario: number) => { await axios.delete(`/api/rutas/${idRuta}/horarios/${idHorario}`); };
export const listarTarifas = async () => (await axios.get<Tarifa[]>('/api/tarifas')).data;
export const guardarTarifa = async (d: { id_tipo_bus: number; id_tramo: number; monto_base: number }) => (await axios.put('/api/tarifas', d)).data;

// ---- Planes ----
export interface Trabajador { id: number; tipo: 'CHOFER' | 'ADMINISTRATIVO'; nombres: string; apellidos: string; activo: boolean; id_pais: number | null; telefono: string | null; codigo_telefono?: string | null; correo: string | null; tiene_cuenta: boolean; ultimo_acceso: string | null; planes: number }
export interface Plan { id: number; id_empresa: number; id_ruta: number; id_horario: number; activo: boolean; Ruta: { id: number; nombre: string; codigo?: string }; Horario: Horario; buses: Bus[]; choferes: Trabajador[] }
export const listarPlanes = async (p?: Partial<Lote> & { q?: string; estado?: string }) => (await axios.get<Plan[]>('/api/planes', { params: params({ ...p }) })).data;
export const crearPlan = async (d: { id_ruta: number; hora_salida: string; buses: number[]; choferes: number[]; generar_dias?: number }) =>
  (await axios.post<Plan & { generados: { creados: number } | null }>('/api/planes', d)).data;
export const activarPlan = async (id: number, activo: boolean) => (await axios.patch(`/api/planes/${id}`, { activo })).data;
export const agregarBusPlan = async (id: number, idBus: number) => (await axios.post<Plan>(`/api/planes/${id}/buses`, { id_bus: idBus })).data;
export const quitarBusPlan = async (id: number, idBus: number) => { await axios.delete(`/api/planes/${id}/buses/${idBus}`); };
export const agregarChoferPlan = async (id: number, idTrab: number) => (await axios.post<Plan>(`/api/planes/${id}/choferes`, { id_trabajador: idTrab })).data;
export const quitarChoferPlan = async (id: number, idTrab: number) => { await axios.delete(`/api/planes/${id}/choferes/${idTrab}`); };
export const generarSalidas = async (id: number, dias: number) => (await axios.post<{ creados: number; desde: string; hasta: string }>(`/api/planes/${id}/generar`, { dias })).data;

// ---- Personal ----
export const listarPersonal = async (p?: Partial<Lote> & { tipo?: '' | 'CHOFER' | 'ADMINISTRATIVO'; q?: string; estado?: string }) => (await axios.get<Trabajador[]>('/api/trabajadores', { params: params({ ...p }) })).data;
export const crearPersonal = async (d: Record<string, unknown>) => (await axios.post<{ perfil: Trabajador; invitacion: Invitacion | null }>('/api/trabajadores', d)).data;
export const editarPersonal = async (id: number, d: Record<string, unknown>) => (await axios.patch(`/api/trabajadores/${id}`, d)).data;
export const reinvitarPersonal = async (id: number) => (await axios.post<Invitacion>(`/api/trabajadores/${id}/invitacion`)).data;

// ---- Operación y ventas ----
export type EstadoSalida = 'PROGRAMADA' | 'EN_RUTA' | 'FINALIZADA' | 'SIN_REGISTRO';
export interface Salida {
  clave: string; id_plan: number; id_bus: number; id_ruta: number; ruta: string; codigo_ruta: string; origen: string; destino: string; placa: string; tipo_bus: string;
  salida: string; llegada: string; tramos: number; choferes: string | null; asientos: number; ocupados: number; pasajeros: number; ingresos: number; estado: EstadoSalida;
}
export interface TramoSalida { id: number; posicion: number; salida_estimada: string; llegada_estimada: string; salida_real: string | null; llegada_real: string | null; origen: string; destino: string; ocupados: number }
export interface Pasajero { id_pasajero: number; nombres: string; apellidos: string; tipo_documento: string; numero_documento: string; id_viaje: number; estado: string; sube: string; baja: string; asientos: { id_tramo_programado: number; codigo: string; tipo_asiento: string }[] }
export interface DetalleSalida { clave: string; ruta: string; codigo_ruta?: string; placa: string; tipo_bus: string; total_asientos: number; empresa: string; choferes: { id: number; nombre: string; telefono: string | null }[] | null; tramos: TramoSalida[]; manifiesto: Pasajero[] }
export const listarSalidas = async (p: Partial<Lote> & { fecha: string; id_ruta?: number | ''; q?: string; estado?: string }) => (await axios.get<Salida[]>('/api/empresa/salidas', { params: params({ ...p }) })).data;
export const obtenerSalida = async (clave: string) => (await axios.get<DetalleSalida>(`/api/empresa/salidas/${clave}`)).data;
export const registrarTiempo = async (idTramo: number, campo: 'salida_real' | 'llegada_real', valor: string | null) =>
  (await axios.patch(`/api/tramos-programados/${idTramo}/tiempos`, { [campo]: valor })).data;

export interface Ventas {
  desde: string; hasta: string; ingresos: number; boletos: number; reservas: number; pasajeros: number; cancelaciones: number; ocupacion: number; tramos_operados: number;
  por_dia: { fecha: string; ingresos: number; boletos: number }[];
  por_ruta: { id: number; ruta: string; ingresos: number; boletos: number; reservas: number }[];
  por_bus: { id: number; placa: string; tipo_bus: string; ingresos: number; boletos: number }[];
}
export const obtenerVentas = async (desde: string, hasta: string) => (await axios.get<Ventas>('/api/empresa/ventas', { params: { desde, hasta } })).data;
