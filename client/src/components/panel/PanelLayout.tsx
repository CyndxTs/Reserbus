import { ReactNode, useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, UserRound, X } from 'lucide-react';
import { useClient } from '../../features/auth/ClientContext';
import { useTareas } from '../../features/tareas/TareasContext';
import { formattedClientName } from '../../features/auth/utils/ClientUtil';
import { ProveedorAvisos } from './ui';

export interface ItemNav { a: string; texto: string; icono: ReactNode; fin?: boolean }

// Estructura de los paneles: barra lateral fija (en móvil, cajón) + contenido sobre niebla.
// Barra lateral en tinta/índigo de la marca; la sección actual se marca con el naranja señal.
export default function PanelLayout({ nav, contexto, children }: { nav: ItemNav[]; contexto: string; children: ReactNode }) {
  const { client, clientType } = useClient();
  const { cerrarSesion } = useTareas();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [abierto, setAbierto] = useState(false);
  useEffect(() => { setAbierto(false); }, [pathname]);

  const base = clientType === 'ADMINISTRADOR' ? '/admin' : '/empresa';
  const nombre = client ? formattedClientName(client) : '';
  const lateral = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 pb-5 pt-5">
        <img src="/RB_LogoWhite.png" alt="" className="h-9 w-9 rounded-xl bg-brand p-0.5 shadow-[0_6px_18px_-6px_rgba(79,47,240,0.9)] ring-1 ring-white/15" />
        <div className="min-w-0">
          <p className="font-display text-[1.05rem] font-bold leading-tight tracking-tight text-white">reserbus</p>
          <p className="truncate text-[0.78rem] font-semibold text-white/60">{contexto}</p>
        </div>
      </div>
      <nav aria-label="Secciones" className="flex-1 overflow-y-auto px-3">
        <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
          {nav.map((i) => (
            <li key={i.a}>
              <NavLink to={i.a} end={i.fin}
                className={({ isActive }) => `relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.92rem] font-semibold no-underline transition-colors duration-150 [&_svg]:h-[18px] [&_svg]:w-[18px] ${
                  isActive ? 'bg-white/12 text-white [&_svg]:text-senal before:absolute before:-left-3 before:top-2 before:bottom-2 before:w-[3px] before:rounded-r-full before:bg-senal' : 'text-white/70 hover:bg-white/8 hover:text-white'}`}>
                {i.icono}{i.texto}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="border-t border-white/10 p-3">
        <NavLink to={`${base}/cuenta`}
          className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 no-underline transition-colors duration-150 ${isActive ? 'bg-white/12' : 'hover:bg-white/8'}`}>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-senal text-[0.8rem] font-bold text-tinta">{(nombre[0] || '?').toUpperCase()}</span>
          <span className="min-w-0">
            <span className="block truncate text-[0.88rem] font-semibold text-white">{nombre}</span>
            <span className="flex items-center gap-1 text-[0.76rem] text-white/60"><UserRound className="h-3 w-3" /> Mi cuenta</span>
          </span>
        </NavLink>
        <button type="button" onClick={() => cerrarSesion(() => navigate('/'))}
          className="mt-1 flex w-full cursor-pointer items-center gap-3 rounded-xl border-0 bg-transparent px-3 py-2.5 text-[0.9rem] font-semibold text-white/70 transition-colors duration-150 hover:bg-white/8 hover:text-white">
          <LogOut className="h-[18px] w-[18px]" /> Cerrar sesión
        </button>
      </div>
    </div>
  );

  return (
    <ProveedorAvisos>
      <div className="min-h-screen bg-niebla bg-[radial-gradient(60%_40%_at_100%_0%,rgba(79,47,240,0.10),transparent_70%),radial-gradient(40%_30%_at_70%_0%,rgba(255,90,31,0.06),transparent_70%)] bg-no-repeat text-left text-tinta">
        <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[999] focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:font-semibold">Saltar al contenido</a>
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] bg-[radial-gradient(120%_60%_at_0%_0%,#4f2ff0_0%,transparent_55%),linear-gradient(180deg,#1b1647_0%,#231a66_100%)] lg:block">{lateral}</aside>

        {/* Móvil y tablet: barra superior + cajón */}
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between bg-tinta px-4 text-white lg:hidden">
          <button type="button" aria-label="Abrir menú" aria-expanded={abierto} onClick={() => setAbierto(true)} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border-0 bg-transparent text-white hover:bg-white/10"><Menu className="h-5 w-5" /></button>
          <span className="font-display text-[1rem] font-bold">reserbus</span>
          <span className="w-9" />
        </header>
        {abierto && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-tinta/30" onClick={() => setAbierto(false)} />
            <aside className="relative h-full w-[280px] max-w-[85vw] bg-[radial-gradient(120%_60%_at_0%_0%,#4f2ff0_0%,transparent_55%),linear-gradient(180deg,#1b1647_0%,#231a66_100%)] shadow-xl [animation:hoja_200ms_cubic-bezier(0.16,1,0.3,1)]">
              <button type="button" aria-label="Cerrar menú" onClick={() => setAbierto(false)} className="absolute right-3 top-5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-white/70 hover:bg-white/10"><X className="h-4 w-4" /></button>
              {lateral}
            </aside>
          </div>
        )}

        <main id="contenido" className="px-4 pb-16 pt-6 sm:px-8 lg:ml-[248px] lg:pt-8">
          <div className="mx-auto max-w-[1240px]">{children}</div>
        </main>
      </div>
    </ProveedorAvisos>
  );
}
