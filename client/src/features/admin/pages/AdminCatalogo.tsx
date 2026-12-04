import { useTareas } from '../../tareas/TareasContext';
import { FormEvent, useState } from 'react';
import { Download, Globe, MapPin, Pencil, Plus, Trash2, Wrench } from 'lucide-react';
import { Campo, Encabezado, Hoja, Pestanas, Vacio } from '../../../components/panel/ui';
import { BarraTabla, Esqueleto, TablaColeccion } from '../../../components/panel/tablas';
import { pBtnIcono, pBtnPrimario, pBtnSecundario, pCampo, pSuperficie } from '../../../components/panel/estilosPanel';
import { olvidarTerminales } from '../../../components/panel/CamposComunes';
import ConfirmModal from '../../../components/ui/ConfirmModal/ConfirmModal';
import { useCarga } from '../../../lib/useCarga';
import { useColeccion, useDiferido } from '../../../lib/coleccion';
import {
  Departamento, Pais, Servicio, Terminal, borrarServicio, crearDepartamento, crearPais, crearServicio, crearTerminal,
  editarDepartamento, editarPais, editarServicio, editarTerminal, listarDepartamentos, listarPaises, listarServiciosGenericos, listarTerminales,
} from '../services/AdminService';

type Seccion = 'ubicaciones' | 'servicios' | 'paises';

// Ruta: /admin/catalogo. Datos que comparten todas las empresas.
export default function AdminCatalogo() {
  const [seccion, setSeccion] = useState<Seccion>('ubicaciones');
  return (
    <>
      <Encabezado titulo="Catálogo" descripcion="Los lugares, servicios y países que usa toda la plataforma." />
      <Pestanas<Seccion> valor={seccion} onCambio={setSeccion} opciones={[
        { id: 'ubicaciones', texto: 'Departamentos y terminales' },
        { id: 'servicios', texto: 'Servicios' }, { id: 'paises', texto: 'Países' },
      ]} />
      {seccion === 'ubicaciones' && <Ubicaciones />}
      {seccion === 'servicios' && <Servicios />}
      {seccion === 'paises' && <Paises />}
    </>
  );
}

function Ubicaciones() {
  const { iniciarTarea, guardar } = useTareas();
  const deps = useCarga(listarDepartamentos, [], 'admin-departamentos');
  const [sel, setSel] = useState<Departamento | null>(null);
  const actual = (sel && deps.datos?.find((d) => d.id === sel.id)) ?? deps.datos?.[0] ?? null;
  const [q, setQ] = useState('');
  const qDif = useDiferido(q.trim());
  const terms = useColeccion('admin-terminales', { dep: actual?.id ?? null, q: qDif },
    (l) => (actual ? listarTerminales(actual.id, { ...l, q: qDif }) : Promise.resolve([] as Terminal[])));
  const [editar, setEditar] = useState<Terminal | 'nuevo' | null>(null);
  const [nuevoDep, setNuevoDep] = useState<string | null>(null);
  const [renombrar, setRenombrar] = useState<string | null>(null);
  const recargarTodo = async () => { olvidarTerminales(); await Promise.all([terms.recargar(), deps.recargarOFallar()]); };

  const guardarDep = (e: FormEvent) => {
    e.preventDefault();
    if (nuevoDep !== null) { const n = nuevoDep.trim(); setNuevoDep(null); guardar(`Agregar ${n}`, () => crearDepartamento({ id_pais: 1, nombre: n }), deps.recargarOFallar); }
    else if (renombrar !== null && actual) { const n = renombrar.trim(); const id = actual.id; setRenombrar(null); guardar(`Renombrar ${actual.nombre}`, () => editarDepartamento(id, n), deps.recargarOFallar); }
  };

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[260px_1fr] [&>*]:min-w-0">
      <section className={`${pSuperficie} p-3`} aria-label="Departamentos">
        {!deps.datos ? <Esqueleto className="h-64" /> : (
          <ul className="m-0 max-h-[60vh] list-none overflow-y-auto p-0">
            {deps.datos.map((d) => (
              <li key={d.id}>
                <button type="button" onClick={() => { setSel(d); setRenombrar(null); }}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-lg border-0 px-3 py-2 text-left text-[0.92rem] transition-colors duration-100 ${actual?.id === d.id ? 'bg-brand-soft font-semibold text-brand-dark' : 'bg-transparent text-tinta hover:bg-niebla'}`}>
                  {d.nombre}<span className="text-[0.8rem] tabular-nums text-tinta-suave">{d.terminales}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {nuevoDep === null ? (
          <button type="button" className={`${pBtnSecundario} mt-2 w-full`} onClick={() => setNuevoDep('')}><Plus /> Agregar departamento</button>
        ) : (
          <form onSubmit={guardarDep} className="mt-2 flex gap-2">
            <input aria-label="Nombre del departamento" autoFocus className={pCampo} placeholder="Nombre" value={nuevoDep} onChange={(e) => setNuevoDep(e.target.value)} />
            <button type="submit" className={pBtnSecundario} disabled={nuevoDep.trim().length < 2}>Guardar</button>
          </form>
        )}
      </section>

      <section aria-label="Terminales">
        <div className="mb-3 flex min-h-10 flex-wrap items-center gap-3">
          {renombrar === null ? (
            <h2 className="m-0 flex items-center gap-2 text-[1.1rem] font-bold">{actual?.nombre ?? '—'}
              {actual && <button type="button" aria-label="Renombrar departamento" className={pBtnIcono} onClick={() => setRenombrar(actual.nombre)}><Pencil /></button>}
            </h2>
          ) : (
            <form onSubmit={guardarDep} className="flex gap-2">
              <input aria-label="Nuevo nombre" autoFocus className={pCampo} value={renombrar} onChange={(e) => setRenombrar(e.target.value)} />
              <button type="submit" className={pBtnSecundario}>Guardar</button>
              <button type="button" className={pBtnSecundario} onClick={() => setRenombrar(null)}>Cancelar</button>
            </form>
          )}
        </div>
        <BarraTabla titulo="terminales" onActualizar={recargarTodo} busqueda={q} onBusqueda={setQ} placeholder="Buscar terminal o dirección"
          acciones={<>
            <button type="button" className={pBtnSecundario} onClick={() => iniciarTarea('PDF_REPORTE', { tipo: 'terminales' })}><Download /> Exportar PDF</button>
            <button type="button" className={pBtnPrimario} disabled={!actual} onClick={() => setEditar('nuevo')}><Plus /> Agregar terminal</button>
          </>} />
        <TablaColeccion<Terminal> c={terms} clave={(t) => t.id} onFila={setEditar}
          vacio={<Vacio icono={<MapPin />} titulo={q ? 'Ningún terminal coincide' : 'Sin terminales'} texto={q ? 'Prueba con otro nombre.' : 'Agrega el primero de este departamento.'} />}
          columnas={[
            { id: 'nombre', titulo: 'Terminal', celda: (t) => <span className="font-semibold">{t.nombre}</span> },
            { id: 'dir', titulo: 'Dirección', celda: (t) => <span className="text-tinta-suave">{t.direccion}</span> },
          ]} />
      </section>

      <EditarTerminal valor={editar} departamentos={deps.datos ?? []} idDepartamento={actual?.id ?? null} onCerrar={() => setEditar(null)} recargar={recargarTodo} />
    </div>
  );
}

function EditarTerminal({ valor, departamentos, idDepartamento, onCerrar, recargar }: {
  valor: Terminal | 'nuevo' | null; departamentos: Departamento[]; idDepartamento: number | null; onCerrar: () => void; recargar: () => Promise<unknown>;
}) {
  const { guardar: guardarTarea } = useTareas();
  const t = valor && valor !== 'nuevo' ? valor : null;
  const [f, setF] = useState({ nombre: '', direccion: '', id_departamento: 0 });
  const [abiertoPara, setAbiertoPara] = useState<unknown>(null);
  if (valor !== abiertoPara) {
    setAbiertoPara(valor);
    if (valor) setF({ nombre: t?.nombre ?? '', direccion: t?.direccion ?? '', id_departamento: t?.id_departamento ?? idDepartamento ?? 0 });
  }
  const guardar = (e: FormEvent) => {
    e.preventDefault();
    const d = { ...f };
    guardarTarea(t ? `Editar ${t.nombre}` : `Agregar ${d.nombre}`, () => (t ? editarTerminal(t.id, d) : crearTerminal(d)), recargar);
    onCerrar();
  };
  return (
    <Hoja abierta={!!valor} onCerrar={onCerrar} titulo={t ? t.nombre : 'Agregar terminal'} descripcion="Calle, distrito y provincia en una sola línea."
      pie={<><button type="button" className={pBtnSecundario} onClick={onCerrar}>Cancelar</button>
        <button type="submit" form="form-terminal" className={pBtnPrimario} disabled={f.nombre.trim().length < 3 || f.direccion.trim().length < 5 || !f.id_departamento}>Guardar terminal</button></>}>
      <form id="form-terminal" onSubmit={guardar} className="flex flex-col gap-4">
        <Campo etiqueta="Departamento" htmlFor="t-dep">
          <select id="t-dep" className={pCampo} value={f.id_departamento} onChange={(e) => setF({ ...f, id_departamento: Number(e.target.value) })}>
            {departamentos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Nombre" htmlFor="t-nom" ayuda="Debe ser único, por ejemplo «Terminal Terrestre Arequipa».">
          <input id="t-nom" className={pCampo} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
        </Campo>
        <Campo etiqueta="Dirección" htmlFor="t-dir"><input id="t-dir" className={pCampo} placeholder="Av. Arturo Ibáñez s/n, Jacobo Hunter, Arequipa" value={f.direccion} onChange={(e) => setF({ ...f, direccion: e.target.value })} /></Campo>
      </form>
    </Hoja>
  );
}

function Servicios() {
  const { guardar } = useTareas();
  const [q, setQ] = useState('');
  const qDif = useDiferido(q.trim());
  const c = useColeccion('admin-servicios', { q: qDif }, (l) => listarServiciosGenericos({ ...l, q: qDif }));
  const [nuevo, setNuevo] = useState('');
  const [editando, setEditando] = useState<{ id: number; nombre: string } | null>(null);
  const [borrar, setBorrar] = useState<Servicio | null>(null);
  const crear = (e: FormEvent) => {
    e.preventDefault();
    const n = nuevo.trim(); setNuevo('');
    guardar(`Agregar servicio ${n}`, () => crearServicio(n), c.recargar);
  };
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_320px] [&>*]:min-w-0">
      <div>
        <BarraTabla titulo="servicios" onActualizar={c.recargar} busqueda={q} onBusqueda={setQ} placeholder="Buscar servicio" />
        <TablaColeccion<Servicio> c={c} clave={(s) => s.id}
          vacio={<Vacio icono={<Wrench />} titulo={q ? 'Ningún servicio coincide' : 'Sin servicios'} texto={q ? 'Prueba con otro nombre.' : 'Agrega el primero, por ejemplo Wifi.'} />}
          columnas={[
            { id: 'n', titulo: 'Servicio', celda: (s) => editando?.id === s.id ? (
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const n = editando.nombre.trim(); setEditando(null); guardar(`Renombrar ${s.nombre}`, () => editarServicio(s.id, n), c.recargar); }}>
                <input aria-label="Nombre del servicio" autoFocus className={pCampo} value={editando.nombre} onChange={(e) => setEditando({ id: s.id, nombre: e.target.value })} />
                <button type="submit" className={pBtnSecundario}>Guardar</button>
              </form>
            ) : <span className="font-semibold">{s.nombre}</span> },
            { id: 'a', titulo: <span className="sr-only">Acciones</span>, alinear: 'right', ancho: 'w-28', celda: (s) => (
              <span className="inline-flex gap-1">
                <button type="button" aria-label={`Renombrar ${s.nombre}`} className={pBtnIcono} onClick={(e) => { e.stopPropagation(); setEditando({ id: s.id, nombre: s.nombre }); }}><Pencil /></button>
                <button type="button" aria-label={`Borrar ${s.nombre}`} className={`${pBtnIcono} hover:!bg-rose-50 hover:!text-rose-600`} onClick={(e) => { e.stopPropagation(); setBorrar(s); }}><Trash2 /></button>
              </span>
            ) },
          ]} />
      </div>
      <form onSubmit={crear} className={`${pSuperficie} p-5`}>
        <h2 className="mb-1 text-[1rem] font-bold">Agregar servicio</h2>
        <p className="mb-4 text-[0.88rem] text-tinta-suave">Queda disponible para todos y aparece como filtro en la búsqueda.</p>
        <input aria-label="Nombre del servicio" className={pCampo} placeholder="Ej. Asientos reclinables" value={nuevo} onChange={(e) => setNuevo(e.target.value)} />
        <button type="submit" className={`${pBtnPrimario} mt-3 w-full`} disabled={nuevo.trim().length < 2}><Plus /> Agregar servicio</button>
      </form>
      {borrar && (
        <ConfirmModal peligro title={`¿Borrar «${borrar.nombre}»?`} message="Dejará de estar disponible y de aparecer como filtro de búsqueda."
          primaryButtonText="Borrar servicio" secondaryButtonText="Volver"
          onConfirm={() => { const s = borrar; setBorrar(null); guardar(`Borrar servicio ${s.nombre}`, () => borrarServicio(s.id), c.recargar); }}
          onCancel={() => setBorrar(null)} />
      )}
    </div>
  );
}

function Paises() {
  const { guardar: guardarTarea } = useTareas();
  const [q, setQ] = useState('');
  const qDif = useDiferido(q.trim());
  const c = useColeccion('admin-paises', { q: qDif }, (l) => listarPaises({ ...l, q: qDif }));
  const [editar, setEditar] = useState<Pais | 'nuevo' | null>(null);
  const [f, setF] = useState({ nombre: '', codigo_telefono: '', desfase_utc_min: -300 });
  const abrir = (p: Pais | 'nuevo') => { setEditar(p); setF(p === 'nuevo' ? { nombre: '', codigo_telefono: '', desfase_utc_min: -300 } : { nombre: p.nombre, codigo_telefono: p.codigo_telefono, desfase_utc_min: p.desfase_utc_min }); };
  const guardar = (e: FormEvent) => {
    e.preventDefault();
    const d = { ...f }; const ed = editar;
    guardarTarea(ed === 'nuevo' ? `Agregar ${d.nombre}` : `Editar ${d.nombre}`, () => (ed === 'nuevo' ? crearPais(d) : editarPais((ed as Pais).id, d)), c.recargar);
    setEditar(null);
  };
  const utc = (m: number) => `UTC${m < 0 ? '−' : '+'}${Math.floor(Math.abs(m) / 60)}${Math.abs(m) % 60 ? `:${String(Math.abs(m) % 60).padStart(2, '0')}` : ''}`;
  return (
    <>
      <BarraTabla titulo="países" onActualizar={c.recargar} busqueda={q} onBusqueda={setQ} placeholder="Buscar país"
        acciones={<button type="button" className={pBtnPrimario} onClick={() => abrir('nuevo')}><Plus /> Agregar país</button>} />
      <TablaColeccion<Pais> c={c} clave={(p) => p.id} onFila={abrir}
        vacio={<Vacio icono={<Globe />} titulo="Ningún país coincide" texto="Prueba con otro nombre." />}
        columnas={[
          { id: 'n', titulo: 'País', celda: (p) => <span className="font-semibold">{p.nombre}</span> },
          { id: 'c', titulo: 'Código de llamada', celda: (p) => `+${p.codigo_telefono}` },
          { id: 'z', titulo: 'Hora', celda: (p) => utc(p.desfase_utc_min) },
        ]} />
      <Hoja abierta={!!editar} onCerrar={() => setEditar(null)} titulo={editar === 'nuevo' ? 'Agregar país' : (editar?.nombre ?? '')}
        descripcion="El código va delante de los teléfonos y el desfase ajusta las horas."
        pie={<><button type="button" className={pBtnSecundario} onClick={() => setEditar(null)}>Cancelar</button><button type="submit" form="form-pais" className={pBtnPrimario} disabled={!f.nombre.trim() || !/^\d{1,4}$/.test(f.codigo_telefono)}>Guardar país</button></>}>
        <form id="form-pais" onSubmit={guardar} className="flex flex-col gap-4">
          <Campo etiqueta="Nombre" htmlFor="p-n"><input id="p-n" className={pCampo} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></Campo>
          <Campo etiqueta="Código de llamada (sin +)" htmlFor="p-c"><input id="p-c" inputMode="numeric" className={pCampo} value={f.codigo_telefono} onChange={(e) => setF({ ...f, codigo_telefono: e.target.value.replace(/\D/g, '').slice(0, 4) })} /></Campo>
          <Campo etiqueta="Desfase respecto a UTC (minutos)" htmlFor="p-z" ayuda={`${utc(f.desfase_utc_min)}. Perú es −300 (UTC−5).`}>
            <input id="p-z" type="number" step={30} className={pCampo} value={f.desfase_utc_min} onChange={(e) => setF({ ...f, desfase_utc_min: Number(e.target.value) })} />
          </Campo>
        </form>
      </Hoja>
    </>
  );
}
