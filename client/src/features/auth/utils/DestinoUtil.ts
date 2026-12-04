// Dónde estaba la persona cuando inició sesión con Google o se registró, para devolverla ahí al terminar
// (muchas personas inician sesión en pleno proceso de compra). Vive en sessionStorage, solo en esa pestaña.
const CLAVE = 'reserbus_volver_a';
const NO_VOLVER = ['/confirmar-correo', '/restablecer', '/sesion-expirada', '/acceso'];

// destino: a dónde ir después (por defecto, la pantalla actual)
export function guardarDestino(destino?: string) {
  if (destino) { sessionStorage.setItem(CLAVE, destino); return; }
  const { pathname, search } = window.location;
  if (NO_VOLVER.includes(pathname)) return;
  sessionStorage.setItem(CLAVE, `${pathname}${search}`);
}
export const leerDestino = () => sessionStorage.getItem(CLAVE);
export const borrarDestino = () => sessionStorage.removeItem(CLAVE);
export function consumirDestino(): string | null {
  const d = sessionStorage.getItem(CLAVE);
  sessionStorage.removeItem(CLAVE);
  return d;
}
