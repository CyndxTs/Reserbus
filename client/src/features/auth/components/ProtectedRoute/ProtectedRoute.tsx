import { ReactElement } from 'react';
import { Navigate } from 'react-router-dom';
import { ClientType, useClient } from '../../ClientContext';
import Cargando from '../../../../components/ui/Cargando';
import PantallaAcceso from '../../pages/Acceso/PantallaAcceso';

interface ProtectedRouteProps {
  roles: ClientType[];
  children: ReactElement;
}

// Solo deja pasar a los roles indicados. Sin sesión pide iniciarla ahí mismo; con otra cuenta explica que la
// sección no es suya. (La seguridad real está en el server: cada endpoint valida token, rol, sesión y dueño.)
const ProtectedRoute = ({ roles, children }: ProtectedRouteProps) => {
  const { clientType, loading, sesionExpirada } = useClient();

  if (loading) return <Cargando />;
  if (!clientType && sesionExpirada) return <Navigate to="/sesion-expirada" replace />;
  if (!clientType) return <PantallaAcceso modo="login" />;
  if (!roles.includes(clientType)) return <PantallaAcceso modo="rol" roles={roles} />;
  return children;
};

export default ProtectedRoute;
