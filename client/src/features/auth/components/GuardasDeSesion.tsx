import { useEffect, useRef } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useClient } from '../ClientContext';
import { borrarDestino, leerDestino } from '../utils/DestinoUtil';

// Cuenta de Google sin perfil (o viajero con datos incompletos): hasta completar sus datos no puede usar nada
// más, así que cualquier ruta lleva a /completar-perfil (los términos se pueden leer).
export const GuardaVerificacion = () => {
  const { pendingVerification, perfilIncompleto, loading } = useClient();
  const { pathname } = useLocation();
  if (loading || !(pendingVerification?.modo === 'google' || perfilIncompleto) || ['/completar-perfil', '/terminos'].includes(pathname)) return null;
  return <Navigate to="/completar-perfil" replace />;
};

// Google devuelve a la raíz del sitio: al terminar de iniciar sesión se vuelve a la pantalla donde estaba la persona
export const RestaurarDestino = () => {
  const { client, loading } = useClient();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (loading || !client || ['/confirmar-correo', '/completar-perfil'].includes(pathname)) return;
    const destino = leerDestino();
    if (!destino) return;
    borrarDestino();
    if (destino !== pathname) navigate(destino, { replace: true });
  }, [client, loading, pathname, navigate]);
  return null;
};

// Cuando vence la sesión de trabajo (8 h) se lleva a la pantalla para volver a entrar
export const GuardaSesionExpirada = () => {
  const { sesionExpirada } = useClient();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (sesionExpirada && pathname !== '/sesion-expirada' && (pathname.startsWith('/admin') || pathname.startsWith('/empresa'))) {
      navigate('/sesion-expirada', { replace: true });
    }
  }, [sesionExpirada, pathname, navigate]);
  return null;
};

// Registro con correo a medio confirmar: si la persona sale de /confirmar-correo (o inicia sesión con otra
// cuenta) el registro pendiente se descarta. No queda ningún botón ni correo viejo dando vueltas.
export const DescartarRegistroPendiente = () => {
  const { pendingVerification, client, cancelVerification } = useClient();
  const { pathname } = useLocation();
  const anterior = useRef(pathname);
  const registro = pendingVerification?.modo === 'registro';
  useEffect(() => {
    const salio = anterior.current === '/confirmar-correo' && pathname !== '/confirmar-correo';
    anterior.current = pathname;
    if (registro && (salio || client)) cancelVerification();
  }, [pathname, registro, client, cancelVerification]);
  return null;
};
