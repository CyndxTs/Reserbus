import axios from 'axios';

// Respuesta de los endpoints que envían un código de 6 dígitos (por correo o SMS)
export interface EnvioCodigo {
  ok: boolean;
  vence_en?: string;
  reenviar_en?: string;
  vigencia_min?: number;
  ya_verificado?: boolean;
  // Solo en local y sin SMTP/SMS configurado: el server devuelve el código para poder probar
  codigo_dev?: string;
}

export type TipoDoc = 'DNI' | 'CE' | 'PASAPORTE';
export interface DatosViajero { nombres: string; apellidos: string; tipo_documento: TipoDoc; numero_documento: string; acepta_terminos: boolean }
export interface DatosRegistro extends DatosViajero { correo_electronico: string }

// POST /api/auth/registro/solicitar: envía el código al correo. La cuenta NO se crea todavía.
export const solicitarRegistro = async (d: DatosRegistro) =>
  (await axios.post<EnvioCodigo>('/api/auth/registro/solicitar', d)).data;

// POST /api/auth/registro/confirmar: valida el código y crea la cuenta (Auth + perfil de viajero)
export const confirmarRegistro = async (d: { correo_electronico: string; codigo: string; contrasenia: string }) => {
  await axios.post('/api/auth/registro/confirmar', d);
};

// Cuenta de Google sin perfil (o viajero con datos incompletos): Google ya verificó el correo, así que no hay
// código; se piden nombres, apellidos, documento y términos (el token lo agrega el interceptor de axios).
export interface EstadoPerfil {
  nuevo: boolean; completo?: boolean; correo?: string; proveedor?: string;
  nombres?: string | null; apellidos?: string | null; tipo_documento?: TipoDoc | null; numero_documento?: string | null; terminos?: boolean;
}
export const leerCompletarPerfil = async () => (await axios.get<EstadoPerfil>('/api/auth/completar-perfil')).data;
export const enviarCompletarPerfil = async (d: Partial<DatosViajero>) => { await axios.post('/api/auth/completar-perfil', d); };
