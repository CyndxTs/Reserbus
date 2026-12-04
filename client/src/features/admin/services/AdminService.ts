import axios from 'axios';

export interface Invitacion { simulado?: boolean; enlace_dev?: string; error?: string }

// ---- Empresas ----
export interface EmpresaResumen {
  id: number; nombre: string; activa: boolean; buses: number; rutas: number; planes_activos: number;
  administrativos: number; choferes: number; proxima_salida: string | null;
  administrativos_lista?: { id: number; nombres: string; apellidos: string; activo: boolean; correo: string | null; ultimo_acceso: string | null }[];
}
// Paginación de las tablas: { desde, limite } + filtros (los vacíos no se envían)
export type Lote = { desde: number; limite: number };
export const params = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined && v !== null));
export const listarEmpresas = async (p?: Lote & { q?: string; estado?: string }) => (await axios.get<EmpresaResumen[]>('/api/empresas', { params: params({ ...p }) })).data;
export const obtenerEmpresa = async (id: number) => (await axios.get<EmpresaResumen>(`/api/empresas/${id}`)).data;
export const crearEmpresa = async (d: { nombre: string; administrativo?: { correo_electronico: string; nombres: string; apellidos: string } }) =>
  (await axios.post<{ empresa: EmpresaResumen; administrativo: { invitacion: Invitacion } | null }>('/api/empresas', d)).data;
export const editarEmpresa = async (id: number, d: { nombre?: string; activa?: boolean }) => (await axios.patch(`/api/empresas/${id}`, d)).data;
export const invitarAdministrativo = async (idEmpresa: number, d: { correo_electronico: string; nombres: string; apellidos: string }) =>
  (await axios.post<{ invitacion: Invitacion }>(`/api/empresas/${idEmpresa}/trabajadores`, d)).data;

// ---- Usuarios ----
export type TipoUsuario = 'ADMINISTRADOR' | 'TRABAJADOR' | 'VIAJERO';
export interface Usuario {
  tipo: TipoUsuario; id: number; subtipo: 'CHOFER' | 'ADMINISTRATIVO' | null; nombres: string; apellidos: string | null;
  correo: string | null; activo: boolean; id_empresa: number | null; empresa: string | null; id_pais: number | null;
  telefono: string | null; codigo_telefono: string | null; tiene_cuenta: boolean; ultimo_acceso: string | null;
}
export interface FiltroUsuarios { tipo?: TipoUsuario | ''; q?: string; estado?: '' | 'activos' | 'deshabilitados'; id_empresa?: number | '' }
export const listarUsuarios = async (f: FiltroUsuarios & Lote) =>
  (await axios.get<{ usuarios: Usuario[] }>('/api/usuarios', { params: params({ ...f }) })).data.usuarios;
export const crearUsuario = async (d: Record<string, unknown>) => (await axios.post<{ perfil: unknown; invitacion: Invitacion | null }>('/api/usuarios', d)).data;
export const editarUsuario = async (tipo: TipoUsuario, id: number, d: Record<string, unknown>) => (await axios.patch(`/api/usuarios/${tipo}/${id}`, d)).data;
export const reenviarInvitacion = async (tipo: TipoUsuario, id: number) => (await axios.post<Invitacion>(`/api/usuarios/${tipo}/${id}/invitacion`)).data;

// ---- Catálogo ----
export interface Pais { id: number; nombre: string; desfase_utc_min: number; codigo_telefono: string }
export interface Departamento { id: number; id_pais: number; nombre: string; terminales: number }
export interface Terminal { id: number; id_departamento: number; nombre: string; direccion: string; Departamento?: { id: number; nombre: string } }
export interface Servicio { id: number; id_empresa: number | null; nombre: string }

export const listarPaises = async (p?: Lote & { q?: string }) => (await axios.get<Pais[]>('/api/paises', { params: params({ ...p }) })).data;
export const crearPais = async (d: Omit<Pais, 'id'>) => (await axios.post<Pais>('/api/paises', d)).data;
export const editarPais = async (id: number, d: Partial<Pais>) => (await axios.put<Pais>(`/api/paises/${id}`, d)).data;
export const listarDepartamentos = async () => (await axios.get<Departamento[]>('/api/departamentos')).data;
export const crearDepartamento = async (d: { id_pais: number; nombre: string }) => (await axios.post('/api/departamentos', d)).data;
export const editarDepartamento = async (id: number, nombre: string) => (await axios.put(`/api/departamentos/${id}`, { nombre })).data;
export const listarTerminales = async (idDepartamento?: number, p?: Lote & { q?: string }) =>
  (await axios.get<Terminal[]>('/api/terminales', { params: params({ id_departamento: idDepartamento, ...p }) })).data;
export const crearTerminal = async (d: { id_departamento: number; nombre: string; direccion: string }) => (await axios.post<Terminal>('/api/terminales', d)).data;
export const editarTerminal = async (id: number, d: Partial<Terminal>) => (await axios.put<Terminal>(`/api/terminales/${id}`, d)).data;
export const listarServiciosGenericos = async (p?: Lote & { q?: string }) => (await axios.get<Servicio[]>('/api/servicios', { params: params({ ...p }) })).data;
export const crearServicio = async (nombre: string) => (await axios.post<Servicio>('/api/servicios', { nombre })).data;
export const editarServicio = async (id: number, nombre: string) => (await axios.put<Servicio>(`/api/servicios/${id}`, { nombre })).data;
export const borrarServicio = async (id: number) => { await axios.delete(`/api/servicios/${id}`); };

// Parámetros de la plataforma
export interface DefParametro {
  seccion: string; clave: string; titulo: string; descripcion: string; tipo: 'numero' | 'si_no';
  min?: number; max?: number; paso?: number; unidad?: string; defecto: number | boolean; valor: number | boolean;
}
export const leerDefinicionParametros = async () => (await axios.get<DefParametro[]>('/api/parametros/definicion')).data;
export const guardarParametros = async (d: Record<string, number | boolean>) => (await axios.put<Record<string, number | boolean>>('/api/parametros', d)).data;
