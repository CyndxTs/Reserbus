import React, {
  createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode,
} from 'react';
import axios, { AxiosError } from 'axios';
import { Session } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';
import { API_URL, EVENTO_SESION_EXPIRADA } from '../../lib/api';
import { errorDe } from '../../lib/errores';
import {
  EnvioCodigo, TipoDoc, DatosViajero, solicitarRegistro, confirmarRegistro, enviarCompletarPerfil,
} from './services/AuthService';
import { guardarDestino } from './utils/DestinoUtil';

// Perfiles tal como los devuelve el server (GET /api/auth/me). El correo NO está en la BD del
// proyecto (vive en auth.users), así que se agrega aquí desde la sesión de Supabase.
export interface PaisRef { id: number; nombre: string; desfase_utc_min?: number; codigo_telefono: string }
// Teléfono opcional SIN código de país: el código sale de Pais.codigo_telefono (ej. 51 para Perú)
interface CamposTelefono {
  id_pais?: number | null;
  telefono?: string | null;
  telefono_verificado_en?: string | null;
  Pais?: PaisRef | null;
}
export type TipoDocumentoCuenta = 'DNI' | 'CE' | 'PASAPORTE';
export interface Viajero extends CamposTelefono {
  id: number;
  auth_id: string;
  correo_electronico: string;
  nombres: string;
  apellidos: string | null;            // null si Google no los entregó por separado
  tipo_documento?: TipoDocumentoCuenta | null;     // se precargan como pasajero 1 al reservar
  numero_documento?: string | null;
}
// Trabajador de una empresa (ADMINISTRATIVO -> rol EMPRESA, CHOFER -> rol CHOFER)
export interface Empresa extends CamposTelefono {
  id: number;
  auth_id: string;
  id_empresa: number;
  tipo: 'CHOFER' | 'ADMINISTRATIVO';
  correo_electronico: string;
  nombres: string;
  apellidos: string;
  activo: boolean;
  Empresa?: { id: number; nombre: string; activa: boolean };
}
export interface Administrador extends CamposTelefono {
  id: number;
  auth_id: string;
  correo_electronico: string;
  nombres: string;
  apellidos: string;
}

type ClientData = Viajero | Administrador | Empresa;
export type ClientType = 'VIAJERO' | 'EMPRESA' | 'CHOFER' | 'ADMINISTRADOR';

// El server devuelve rol ADMIN | EMPRESA | CHOFER | VIAJERO
const ROL_A_TIPO: Record<string, ClientType> = {
  ADMIN: 'ADMINISTRADOR',
  EMPRESA: 'EMPRESA',
  CHOFER: 'CHOFER',
  VIAJERO: 'VIAJERO',
};

interface Perfil { client: ClientData; clientType: ClientType; expiraEn: string | null; completo: boolean }

// Sesión de trabajo de 8 h (administrador y trabajador) que venció o se cerró
export interface SesionExpirada { mensaje: string; clientType: ClientType | null; correo: string }
const CLAVE_EXPIRADA = 'reserbus_sesion_expirada';
const leerExpirada = (): SesionExpirada | null => {
  try { return JSON.parse(sessionStorage.getItem(CLAVE_EXPIRADA) || 'null'); } catch { return null; }
};

// needsVerification: la cuenta existe pero aún no confirmó el correo -> /confirmar-correo
type SignInResult = { ok: true; clientType: ClientType; needsVerification?: boolean } | { ok: false; error: string };
type SignUpResult = { ok: true } | { ok: false; error: string };

// Correo por confirmar. 'registro' = se registró con correo y contraseña (la cuenta aún NO existe; código por correo);
// 'google' = entró con Google y aún no tiene perfil: completa sus datos en /completar-perfil (sin código).
export interface VerificacionPendiente { modo: 'registro' | 'google'; correo: string }
export type ResultadoCodigo = { ok: true; envio: EnvioCodigo } | { ok: false; error: string; reintentarEn?: number };

interface ClientContextType {
  client: ClientData | null;
  clientType: ClientType | null;
  loading: boolean;
  signInWithPassword: (email: string, password: string) => Promise<SignInResult>;
  signInWithGoogle: (destino?: string) => Promise<void>;
  signUp: (v: { email: string; password: string; nombres: string; apellidos: string; tipo_documento: TipoDoc; numero_documento: string; acepta_terminos: boolean }) => Promise<SignUpResult>;
  pendingVerification: VerificacionPendiente | null;
  lastCodeSent: EnvioCodigo | null;                        // último envío (para el contador de reenvío)
  resendCode: () => Promise<ResultadoCodigo>;
  confirmEmail: (codigo: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  cancelVerification: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string; enlaceDev?: string }>;
  updatePassword: (password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  sesionExpiraEn: string | null;                 // fin de la sesión de 8 h (solo administrador y trabajador)
  sesionExpirada: SesionExpirada | null;
  olvidarSesionExpirada: () => void;
  perfilIncompleto: boolean;                     // viajero sin apellidos o documento -> /completar-perfil
  completarPerfil: (d: Partial<DatosViajero>) => Promise<{ ok: true } | { ok: false; error: string }>;
}

const ClientContext = createContext<ClientContextType | undefined>(undefined);

// La cuenta de Supabase existe pero NO tiene perfil: falta confirmar el correo con el código de 6 dígitos
class SinPerfilError extends Error {}
class SesionExpiradaError extends Error {}

// Pide el perfil al server (GET /api/auth/me)
async function fetchPerfil(session: Session): Promise<Perfil> {
  let data;
  try {
    ({ data } = await axios.get(`${API_URL}/api/auth/me`, { headers: { Authorization: `Bearer ${session.access_token}` } }));
  } catch (e) {
    const err = e as AxiosError<{ codigo?: string; error?: string }>;
    if (err.response?.status === 403 && err.response.data?.codigo === 'SIN_PERFIL') throw new SinPerfilError();
    if (err.response?.status === 401 && err.response.data?.codigo === 'SESION_EXPIRADA') throw new SesionExpiradaError(err.response.data?.error ?? '');
    throw e;
  }
  const client = { ...data.perfil, correo_electronico: session.user.email ?? '' } as ClientData;
  return { client, clientType: ROL_A_TIPO[data.rol] ?? 'VIAJERO', expiraEn: data.sesion?.expira_en ?? null, completo: data.completo !== false };
}

// Registro con correo y contraseña pendiente de confirmar (se guarda en la pestaña por si recarga la página)
interface RegistroPendiente { correo: string; nombres: string; apellidos: string; tipo_documento: TipoDoc; numero_documento: string; contrasenia: string; envio: EnvioCodigo | null }
const CLAVE_REGISTRO = 'reserbus_registro_pendiente';
const leerRegistro = (): RegistroPendiente | null => {
  try { return JSON.parse(sessionStorage.getItem(CLAVE_REGISTRO) || 'null'); } catch { return null; }
};

const statusDe = (e: unknown) => (e as AxiosError).response?.status;

export const ClientProvider = ({ children }: { children: ReactNode }) => {
  const [client, setClient] = useState<ClientData | null>(null);
  const [clientType, setClientType] = useState<ClientType | null>(null);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [sinPerfil, setSinPerfil] = useState<string | null>(null);          // correo de la cuenta de Google sin perfil
  const [registro, setRegistro] = useState<RegistroPendiente | null>(leerRegistro);
  const [envio, setEnvio] = useState<EnvioCodigo | null>(() => leerRegistro()?.envio ?? null);
  const cache = useRef<{ token: string; promise: Promise<Perfil> } | null>(null);
  const [sesionExpiraEn, setSesionExpiraEn] = useState<string | null>(null);
  const [perfilIncompleto, setPerfilIncompleto] = useState(false);
  const [sesionExpirada, setSesionExpirada] = useState<SesionExpirada | null>(leerExpirada);
  const tipoRef = useRef<ClientType | null>(null);
  tipoRef.current = clientType;
  const correoRef = useRef('');
  correoRef.current = session?.user.email ?? correoRef.current;

  // La sesión de trabajo terminó (8 h, cerrada en otro lado o el server la rechazó): se cierra la sesión local
  // y se muestra la pantalla para volver a entrar.
  const expirarSesion = useCallback(async (mensaje?: string, tipo?: ClientType | null) => {
    const info: SesionExpirada = {
      mensaje: mensaje && /cerraste/i.test(mensaje) ? mensaje : 'Tu sesión de trabajo de 8 horas terminó. Vuelve a iniciar sesión para seguir donde te quedaste.',
      clientType: tipo ?? tipoRef.current, correo: correoRef.current,
    };
    sessionStorage.setItem(CLAVE_EXPIRADA, JSON.stringify(info));
    setSesionExpirada(info);
    cache.current = null;
    setClient(null);
    setClientType(null);
    setSesionExpiraEn(null);
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
  }, []);
  const olvidarSesionExpirada = useCallback(() => { sessionStorage.removeItem(CLAVE_EXPIRADA); setSesionExpirada(null); }, []);

  // El server avisa con 401 SESION_EXPIRADA (interceptor de axios)
  useEffect(() => {
    const f = (e: Event) => { if (tipoRef.current === 'ADMINISTRADOR' || tipoRef.current === 'EMPRESA') expirarSesion((e as CustomEvent<string>).detail); };
    window.addEventListener(EVENTO_SESION_EXPIRADA, f);
    return () => window.removeEventListener(EVENTO_SESION_EXPIRADA, f);
  }, [expirarSesion]);

  // Y también por reloj, justo cuando se cumplen las 8 h
  useEffect(() => {
    if (!sesionExpiraEn) return;
    const ms = new Date(sesionExpiraEn).getTime() - Date.now();
    if (ms > 2 ** 31 - 1) return;
    const t = setTimeout(() => expirarSesion(), Math.max(ms, 0));
    return () => clearTimeout(t);
  }, [sesionExpiraEn, expirarSesion]);

  // Evita pedir /api/auth/me dos veces para el mismo token (login manual + listener, StrictMode)
  const loadProfile = useCallback((s: Session) => {
    if (cache.current?.token === s.access_token) return cache.current.promise;
    const promise = fetchPerfil(s);
    cache.current = { token: s.access_token, promise };
    promise.catch(() => {
      if (cache.current?.promise === promise) cache.current = null;
    });
    return promise;
  }, []);

  // 1) Sesión de Supabase (se restaura sola al refrescar la página)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionReady(true);
    });
    // Dentro del callback NO se llama a otras funciones de supabase (puede bloquearse)
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setSessionReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // 2) Perfil (rol + datos) cuando cambia el usuario
  const userId = session?.user.id ?? null;
  useEffect(() => {
    if (!sessionReady) return;
    if (!userId || !session) {
      setClient(null);
      setClientType(null);
      setSinPerfil(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    loadProfile(session)
      .then((p) => {
        if (cancelled) return;
        setSinPerfil(null);
        setClient(p.client);
        setClientType(p.clientType);
        setSesionExpiraEn(p.expiraEn);
        setPerfilIncompleto(!p.completo);
        sessionStorage.removeItem(CLAVE_EXPIRADA);
        setSesionExpirada(null);
      })
      .catch(async (e) => {
        if (cancelled) return;
        setClient(null);
        setClientType(null);
        if (e instanceof SesionExpiradaError) { await expirarSesion(e.message || undefined); return; }
        // Google (o cuenta creada fuera del flujo) sin perfil: se queda la sesión y se pide confirmar el correo
        if (e instanceof SinPerfilError) { setSinPerfil(session.user.email ?? ''); return; }
        // cuenta inexistente o deshabilitada: cerramos la sesión de Supabase
        if (statusDe(e) === 401 || statusDe(e) === 403) await supabase.auth.signOut();
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, sessionReady]);

  const signInWithPassword = async (email: string, password: string): Promise<SignInResult> => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.session) {
      const noConfirmado = error?.message?.toLowerCase().includes('not confirmed');
      return { ok: false, error: noConfirmado ? 'Confirma tu correo primero' : 'Datos inválidos' };
    }
    try {
      const p = await loadProfile(data.session);
      setSinPerfil(null);
      setClient(p.client);
      setClientType(p.clientType);
      setSesionExpiraEn(p.expiraEn);
      setPerfilIncompleto(!p.completo);
      olvidarSesionExpirada();
      return { ok: true, clientType: p.clientType };
    } catch (e) {
      if (e instanceof SinPerfilError) { setSinPerfil(email); return { ok: true, clientType: 'VIAJERO', needsVerification: true }; }
      if (statusDe(e) === 401 || statusDe(e) === 403) {
        await supabase.auth.signOut();
        const deshabilitada = (e as AxiosError<{ codigo?: string }>).response?.data?.codigo === 'DESHABILITADA';
        return { ok: false, error: deshabilitada ? 'Tu cuenta está deshabilitada' : 'Cuenta no disponible' };
      }
      return { ok: false, error: 'Error del servidor' };
    }
  };

  const signInWithGoogle = async (destino?: string) => {
    guardarDestino(destino);       // Google devuelve al inicio: se recuerda dónde estaba (o a dónde va) para volver ahí
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
        queryParams: { prompt: 'select_account' },
      },
    });
  };

  // Registro con correo: NO crea la cuenta. Envía un código de 6 dígitos al correo y lleva a /confirmar-correo;
  // la cuenta se crea (y se inicia sesión) cuando el código se confirma.
  const signUp: ClientContextType['signUp'] = async ({ email, password, nombres, apellidos, tipo_documento, numero_documento, acepta_terminos }) => {
    try {
      const correo = email.trim().toLowerCase();
      const envioNuevo = await solicitarRegistro({ correo_electronico: correo, nombres, apellidos, tipo_documento, numero_documento, acepta_terminos });
      const pend: RegistroPendiente = { correo, nombres, apellidos, tipo_documento, numero_documento, contrasenia: password, envio: envioNuevo };
      sessionStorage.setItem(CLAVE_REGISTRO, JSON.stringify(pend));
      guardarDestino();
      setRegistro(pend);
      setEnvio(envioNuevo);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: errorDe(e, 'No se pudo enviar el código. Intenta de nuevo.').mensaje };
    }
  };

  // Google sin perfil o viajero incompleto: crea / completa el perfil y lo vuelve a cargar
  const completarPerfil: ClientContextType['completarPerfil'] = async (d) => {
    try {
      await enviarCompletarPerfil(d);
      const { data } = await supabase.auth.getSession();
      if (!data.session) return { ok: false, error: 'Tu sesión expiró. Vuelve a iniciar sesión.' };
      cache.current = null;
      const p = await loadProfile(data.session);
      setSinPerfil(null);
      setClient(p.client);
      setClientType(p.clientType);
      setPerfilIncompleto(!p.completo);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: errorDe(e, 'No se pudieron guardar tus datos.').mensaje };
    }
  };

  const pendingVerification: VerificacionPendiente | null = sinPerfil !== null
    ? { modo: 'google', correo: sinPerfil }
    : registro ? { modo: 'registro', correo: registro.correo } : null;

  // Vuelve a enviar el código (el server exige 60 s entre envíos)
  const resendCode = async (): Promise<ResultadoCodigo> => {
    try {
      let e: EnvioCodigo;
      if (registro) {
        e = await solicitarRegistro({ correo_electronico: registro.correo, nombres: registro.nombres, apellidos: registro.apellidos, tipo_documento: registro.tipo_documento, numero_documento: registro.numero_documento, acepta_terminos: true });
        const pend = { ...registro, envio: e };
        sessionStorage.setItem(CLAVE_REGISTRO, JSON.stringify(pend));
        setRegistro(pend);
      } else return { ok: false, error: 'No hay nada por confirmar.' };
      setEnvio(e);
      return { ok: true, envio: e };
    } catch (err) {
      const d = errorDe(err, 'No se pudo enviar el código.');
      return { ok: false, error: d.mensaje, reintentarEn: d.reintentarEn };
    }
  };

  // Confirma el código. Registro: crea la cuenta y entra. Google: crea el perfil. En ambos casos queda
  // con la sesión iniciada y el perfil cargado (quien llama decide a dónde volver).
  const confirmEmail: ClientContextType['confirmEmail'] = async (codigo) => {
    try {
      if (!registro) return { ok: false, error: 'No hay nada por confirmar.' };
      await confirmarRegistro({ correo_electronico: registro.correo, codigo, contrasenia: registro.contrasenia });
      const res = await signInWithPassword(registro.correo, registro.contrasenia);
      sessionStorage.removeItem(CLAVE_REGISTRO);
      setRegistro(null);
      setEnvio(null);
      return res.ok ? { ok: true } : { ok: false, error: 'Tu cuenta se creó, pero no pudimos iniciar sesión. Inicia sesión con tu correo y contraseña.' };
    } catch (e) {
      return { ok: false, error: errorDe(e, 'No se pudo confirmar el código.').mensaje };
    }
  };

  // Salir de la confirmación (el registro se descarta; la cuenta de Google sin perfil cierra sesión)
  const cancelVerification = async () => {
    sessionStorage.removeItem(CLAVE_REGISTRO);
    setRegistro(null);
    setEnvio(null);
    if (sinPerfil !== null) { await supabase.auth.signOut(); setSinPerfil(null); }
  };

  // Sirve también para que quien entró con Google CREE una contraseña
  // El correo lo envía el server por Brevo con un enlace a /crear-contrasena (no el correo genérico de Supabase).
  // Sirve también para que quien entró con Google CREE una contraseña.
  const sendPasswordReset = async (email: string) => {
    try {
      const { data } = await axios.post<{ enlace_dev?: string }>(`${API_URL}/api/auth/recuperar`, { correo_electronico: email });
      return { ok: true, enlaceDev: data.enlace_dev };
    } catch (e) {
      return { ok: false, error: errorDe(e, 'No se pudo enviar el correo. Intenta en unos minutos.').mensaje };
    }
  };

  const updatePassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    return error ? { ok: false, error: error.message } : { ok: true };
  };

  // Vuelve a pedir el perfil al server (p. ej. después de editar datos en "Mi cuenta")
  const refreshProfile = async () => {
    // refreshSession: tras cambiar el correo, el token nuevo lleva el correo nuevo
    await supabase.auth.refreshSession().catch(() => undefined);
    const { data } = await supabase.auth.getSession();
    if (!data.session) return;
    cache.current = null;
    const p = await fetchPerfil(data.session);
    setClient(p.client);
    setClientType(p.clientType);
    setSesionExpiraEn(p.expiraEn);
    setPerfilIncompleto(!p.completo);
  };

  // Cierra la sesión de trabajo en el server (el token deja de servir) y luego la de Supabase
  const logout = async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      await axios.post(`${API_URL}/api/auth/sesion/cerrar`, null, { headers: { Authorization: `Bearer ${data.session.access_token}` }, timeout: 4000 }).catch(() => undefined);
    }
    await supabase.auth.signOut();
    cache.current = null;
    setClient(null);
    setClientType(null);
    setSesionExpiraEn(null);
    setPerfilIncompleto(false);
  };

  return (
    <ClientContext.Provider
      value={{
        client, clientType, loading,
        signInWithPassword, signInWithGoogle, signUp, sendPasswordReset, updatePassword, logout, refreshProfile,
        sesionExpiraEn, sesionExpirada, olvidarSesionExpirada, perfilIncompleto, completarPerfil,
        pendingVerification, lastCodeSent: envio, resendCode, confirmEmail, cancelVerification,
      }}
    >
      {children}
    </ClientContext.Provider>
  );
};

export const useClient = (): ClientContextType => {
  const context = useContext(ClientContext);
  if (!context) {
    throw new Error('useClient debe usarse dentro de un ClientProvider');
  }
  return context;
};
