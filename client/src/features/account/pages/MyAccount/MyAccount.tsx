import { useNavigate } from 'react-router-dom';
import Pagina from '../../../../components/layout/Pagina';
import { titulo } from '../../../../lib/estilos';
import { SeccionContrasena, SeccionCorreo, SeccionDatos, SeccionEliminar } from '../../components/SeccionesCuenta';

// Ruta: /mi-cuenta (VIAJERO). Datos y documento, teléfono, correo, contraseña y eliminación.
export default function MyAccount() {
  const navigate = useNavigate();
  return (
    <Pagina ancho="max-w-[820px]">
      <div className="py-8">
        <h1 className={`${titulo} mb-6 text-[clamp(1.8rem,4vw,2.6rem)]`}>Mi cuenta</h1>
        <SeccionDatos />
        <SeccionCorreo />
                <SeccionContrasena />
        <SeccionEliminar alEliminar={() => navigate('/', { replace: true })} />
      </div>
    </Pagina>
  );
}
