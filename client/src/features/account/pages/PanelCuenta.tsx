import { Encabezado } from '../../../components/panel/ui';
import { SeccionContrasena, SeccionCorreo, SeccionDatos } from '../components/SeccionesCuenta';

// Rutas: /admin/cuenta y /empresa/cuenta. Mi cuenta dentro del panel.
export default function PanelCuenta() {
  return (
    <div className="max-w-[820px]">
      <Encabezado titulo="Mi cuenta" descripcion="Tus datos de acceso. El correo con el que entras solo lo puedes cambiar tú, con un código que llega al correo nuevo." />
      <SeccionDatos />
      <SeccionCorreo />
            <SeccionContrasena />
    </div>
  );
}
