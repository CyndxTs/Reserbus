import { BrowserRouter as Router, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { Building2, ClipboardList, LayoutDashboard, Map as IconoMapa, Route as IconoRuta, Bus, Users, CalendarClock, SlidersHorizontal } from 'lucide-react';
import { ClientProvider, Empresa, useClient } from '../features/auth/ClientContext';
import ProtectedRoute from '../features/auth/components/ProtectedRoute/ProtectedRoute';
import { DescartarRegistroPendiente, GuardaSesionExpirada, GuardaVerificacion, RestaurarDestino } from '../features/auth/components/GuardasDeSesion';
import PantallaAcceso from '../features/auth/pages/Acceso/PantallaAcceso';
import CompletarPerfil from '../features/auth/pages/CompletarPerfil/CompletarPerfil';
import Terminos from '../features/static/pages/Terminos/Terminos';
import { TareasProvider } from '../features/tareas/TareasContext';
import PanelLayout, { ItemNav } from '../components/panel/PanelLayout';
import SearchResults from '../features/search/pages/SearchResults/SearchResults';
import CrearContrasena from '../features/auth/pages/CrearContrasena/CrearContrasena';
import ConfirmarCorreo from '../features/auth/pages/ConfirmarCorreo/ConfirmarCorreo';
import Home from '../features/search/pages/Home/Home';
import MyAccount from '../features/account/pages/MyAccount/MyAccount';
import PanelCuenta from '../features/account/pages/PanelCuenta';
import Reserva from '../features/booking/pages/Reserva/Reserva';
import Resumen from '../features/booking/pages/Resumen/Resumen';
import ReservaConfirmada from '../features/booking/pages/ReservaConfirmada/ReservaConfirmada';
import MisViajes from '../features/booking/pages/MisViajes/MisViajes';
import MiViajeDetalle from '../features/booking/pages/MiViajeDetalle/MiViajeDetalle';
import NotFound from '../features/static/pages/NotFound/NotFound';
import AdminEmpresas from '../features/admin/pages/AdminEmpresas';
import AdminPersonas from '../features/admin/pages/AdminPersonas';
import AdminParametros from '../features/admin/pages/AdminParametros';
import AdminCatalogo from '../features/admin/pages/AdminCatalogo';
import EmpresaResumen from '../features/company/pages/EmpresaResumen';
import EmpresaSalidas from '../features/company/pages/EmpresaSalidas';
import EmpresaFlota from '../features/company/pages/EmpresaFlota';
import EmpresaRutas from '../features/company/pages/EmpresaRutas';
import EmpresaPlanes from '../features/company/pages/EmpresaPlanes';
import EmpresaPersonal from '../features/company/pages/EmpresaPersonal';

const NAV_ADMIN: ItemNav[] = [
  { a: '/admin/parametros', texto: 'Parámetros', icono: <SlidersHorizontal /> },
  { a: '/admin/catalogo', texto: 'Catálogo', icono: <IconoMapa /> },
  { a: '/admin/empresas', texto: 'Empresas', icono: <Building2 /> },
  { a: '/admin/personas', texto: 'Personas', icono: <Users /> },
];
const NAV_EMPRESA: ItemNav[] = [
  { a: '/empresa', texto: 'Resumen', icono: <LayoutDashboard />, fin: true },
  { a: '/empresa/salidas', texto: 'Salidas', icono: <CalendarClock /> },
  { a: '/empresa/planes', texto: 'Planes', icono: <ClipboardList /> },
  { a: '/empresa/rutas', texto: 'Rutas y tarifas', icono: <IconoRuta /> },
  { a: '/empresa/flota', texto: 'Flota', icono: <Bus /> },
  { a: '/empresa/personal', texto: 'Personal', icono: <Users /> },
];

const PanelAdmin = () => <PanelLayout nav={NAV_ADMIN} contexto="Administración"><Outlet /></PanelLayout>;
function PanelEmpresa() {
  const { client } = useClient();
  return <PanelLayout nav={NAV_EMPRESA} contexto={(client as Empresa)?.Empresa?.nombre ?? 'Empresa'}><Outlet /></PanelLayout>;
}

function App() {
  return (
    <div className="text-center">
      <ClientProvider>
        <TareasProvider>
        <Router>
          <GuardaVerificacion />
          <GuardaSesionExpirada />
          <RestaurarDestino />
          <DescartarRegistroPendiente />
          <Routes>
            {/* Públicas */}
            <Route path="/" element={<Home />} />
            <Route path="/resultados" element={<SearchResults />} />
            <Route path="/crear-contrasena" element={<CrearContrasena />} />
            <Route path="/restablecer" element={<CrearContrasena />} />
            <Route path="/confirmar-correo" element={<ConfirmarCorreo />} />
            <Route path="/reservar" element={<Reserva />} />
            <Route path="/sesion-expirada" element={<PantallaAcceso modo="expirada" />} />
            <Route path="/completar-perfil" element={<CompletarPerfil />} />
            <Route path="/terminos" element={<Terminos />} />

            {/* VIAJERO */}
            <Route path="/resumen/:id" element={<ProtectedRoute roles={['VIAJERO']}><Resumen /></ProtectedRoute>} />
            <Route path="/reserva/:id" element={<ProtectedRoute roles={['VIAJERO']}><ReservaConfirmada /></ProtectedRoute>} />
            <Route path="/mi-cuenta" element={<ProtectedRoute roles={['VIAJERO']}><MyAccount /></ProtectedRoute>} />
            <Route path="/mis-viajes" element={<ProtectedRoute roles={['VIAJERO']}><MisViajes /></ProtectedRoute>} />
            <Route path="/mis-viajes/:id" element={<ProtectedRoute roles={['VIAJERO']}><MiViajeDetalle /></ProtectedRoute>} />

            {/* EMPRESA (trabajador administrativo) */}
            <Route path="/empresa" element={<ProtectedRoute roles={['EMPRESA']}><PanelEmpresa /></ProtectedRoute>}>
              <Route index element={<EmpresaResumen />} />
              <Route path="salidas" element={<EmpresaSalidas />} />
              <Route path="planes" element={<EmpresaPlanes />} />
              <Route path="rutas" element={<EmpresaRutas />} />
              <Route path="flota" element={<EmpresaFlota />} />
              <Route path="personal" element={<EmpresaPersonal />} />
              <Route path="ventas" element={<Navigate to="/empresa" replace />} />
              <Route path="cuenta" element={<PanelCuenta />} />
              <Route path="*" element={<Navigate to="/empresa" replace />} />
            </Route>

            {/* ADMINISTRADOR */}
            <Route path="/admin" element={<ProtectedRoute roles={['ADMINISTRADOR']}><PanelAdmin /></ProtectedRoute>}>
              <Route index element={<Navigate to="/admin/parametros" replace />} />
              <Route path="parametros" element={<AdminParametros />} />
              <Route path="empresas" element={<AdminEmpresas />} />
              <Route path="personas" element={<AdminPersonas />} />
              <Route path="usuarios" element={<Navigate to="/admin/personas" replace />} />
              <Route path="catalogo" element={<AdminCatalogo />} />
              <Route path="cuenta" element={<PanelCuenta />} />
              <Route path="*" element={<Navigate to="/admin/parametros" replace />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </Router>
        </TareasProvider>
      </ClientProvider>
    </div>
  );
}

export default App;
