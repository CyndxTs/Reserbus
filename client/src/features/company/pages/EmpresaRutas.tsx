import { useTareas } from '../../tareas/TareasContext';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { ArrowDown, Clock, Plus, Route as IconoRuta, Trash2, X } from 'lucide-react';
import { Campo, Encabezado, Hoja, Pill, Vacio } from '../../../components/panel/ui';
import { BarraTabla, Esqueleto, TablaColeccion } from '../../../components/panel/tablas';
import { pBtnIcono, pBtnPeligro, pBtnPrimario, pBtnSecundario, pCampo } from '../../../components/panel/estilosPanel';
import { SelectorTerminal, useTerminales } from '../../../components/panel/CamposComunes';
import ConfirmModal from '../../../components/ui/ConfirmModal/ConfirmModal';
import { useCarga } from '../../../lib/useCarga';
import { invalidar, useColeccion, useDiferido } from '../../../lib/coleccion';
import { CodigoRuta } from './EmpresaSalidas';
import { useTiposSel } from '../selectores';
import { duracion, horaLocalAUtc, horaUtcALocal } from '../../../lib/fechas';
import {
  Ruta, Tarifa, agregarHorario, borrarHorario, borrarRuta, crearRuta, guardarTarifa, listarRutas, listarTarifas, renombrarRuta,
} from '../services/EmpresaService';

const totalMin = (r: Ruta) => r.tramos.reduce((s, t) => s + t.duracion_min, 0);
const corto = (n: string) => n.replace(/^Terminal (Terrestre )?/, '');

// Ruta: /empresa/rutas. Paradas, horas de salida y tarifas de cada tramo.
export default function EmpresaRutas() {
  const [q, setQ] = useState('');
  const qDif = useDiferido(q.trim());
  const c = useColeccion('empresa-rutas', { q: qDif }, (l) => listarRutas({ ...l, q: qDif }));
  const tarifas = useCarga(listarTarifas, [], 'empresa-tarifas');
  const recargar = async () => { invalidar('empresa-rutas-sel'); await Promise.all([c.recargar(), tarifas.recargarOFallar()]); };
  const [nueva, setNueva] = useState(false);
  const [abiertaId, setAbiertaId] = useState<number | null>(null);
  const abierta = c.filas?.find((r) => r.id === abiertaId) ?? null;
  return (
    <>
      <Encabezado titulo="Rutas y tarifas" descripcion="Por dónde pasan tus buses, a qué hora salen y cuánto cuesta cada tramo."
        acciones={<button type="button" className={pBtnPrimario} onClick={() => setNueva(true)}><Plus /> Crear ruta</button>} />
      <BarraTabla titulo="rutas" onActualizar={recargar} busqueda={q} onBusqueda={setQ} placeholder="Buscar por código o nombre" />
      <TablaColeccion<Ruta> c={c} clave={(r) => r.id} onFila={(r) => setAbiertaId(r.id)} seleccionada={abiertaId}
        vacio={<Vacio icono={<IconoRuta />} titulo={q ? 'Ninguna ruta coincide' : 'Aún no tienes rutas'} texto={q ? 'Prueba con otro código o nombre.' : 'Crea la primera.'} />}
        columnas={[
          { id: 'c', titulo: 'Código', ancho: 'w-24', celda: (r) => <CodigoRuta codigo={r.codigo} /> },
          { id: 'n', titulo: 'Ruta', celda: (r) => (
            <span className="block min-w-0">
              <span className="block truncate font-semibold">{r.nombre}</span>
              <span className="block truncate text-[0.82rem] text-tinta-suave">{r.tramos.length + 1} paradas</span>
            </span>
          ) },
          { id: 'd', titulo: 'Duración', alinear: 'right', celda: (r) => <span className="tabular-nums">{duracion(totalMin(r))}</span> },
          { id: 'h', titulo: 'Salidas', ocultarEnMovil: true, celda: (r) => (
            <span className="flex flex-wrap gap-1">{r.horarios.length ? [...r.horarios].map((h) => horaUtcALocal(h.hora_salida)).sort().map((h) => <Pill key={h}>{h}</Pill>) : <span className="text-tinta-suave">Sin horarios</span>}</span>
          ) },
        ]} />
      <NuevaRuta abierta={nueva} onCerrar={() => setNueva(false)} recargar={recargar} />
      <DetalleRuta ruta={abierta} tarifas={tarifas} onCerrar={() => setAbiertaId(null)} recargar={recargar} />
    </>
  );
}

type Parada = { id_terminal: number | ''; h: string; m: string };
const minDe = (p: Parada) => (Number(p.h) || 0) * 60 + (Number(p.m) || 0);

function NuevaRuta({ abierta, onCerrar, recargar }: { abierta: boolean; onCerrar: () => void; recargar: () => Promise<unknown> }) {
  const { guardar } = useTareas();
  const terminales = useTerminales();
  const tipos = useTiposSel();
  const [paradas, setParadas] = useState<Parada[]>([{ id_terminal: '', h: '', m: '' }, { id_terminal: '', h: '', m: '' }]);
  const [nombre, setNombre] = useState('');
  const [vuelta, setVuelta] = useState(true);
  const [precios, setPrecios] = useState<Record<string, string>>({});   // "posicion-idTipoBus" -> monto
  const nombreDe = (id: number | '') => corto(terminales.find((t) => t.id === id)?.nombre ?? '');
  const sugerido = paradas.every((p) => p.id_terminal) ? paradas.map((p) => nombreDe(p.id_terminal)).join(' - ') : '';
  const sugeridoVuelta = paradas.every((p) => p.id_terminal) ? [...paradas].reverse().map((p) => nombreDe(p.id_terminal)).join(' - ') : '';
  const total = paradas.slice(0, -1).reduce((s, p) => s + minDe(p), 0);
  const validas = paradas.every((p) => p.id_terminal) && new Set(paradas.map((p) => p.id_terminal)).size === paradas.length
    && paradas.slice(0, -1).every((p) => minDe(p) > 0) && total < 1440;

  const preciosValidos = Object.values(precios).every((v) => v === '' || (Number(v) > 0 && Number(v) <= 5000));
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const nom = (nombre.trim() || sugerido).slice(0, 100);
    const tarifas = Object.entries(precios).filter(([k, v]) => v !== '' && Number(k.split('-')[0]) < paradas.length)
      .map(([k, v]) => { const [pos, tb] = k.split('-').map(Number); return { posicion: pos, id_tipo_bus: tb, monto_base: Number(v) }; });
    const d = {
      nombre: nom, con_vuelta: vuelta, nombre_vuelta: (nombre.trim() ? `${nom} (vuelta)` : sugeridoVuelta).slice(0, 100),
      paradas: paradas.map((p, i) => ({ id_terminal: Number(p.id_terminal), ...(i < paradas.length - 1 && { duracion_min: minDe(p) }) })),
      tarifas,
    };
    guardar(`Crear ruta ${nom}`, () => crearRuta(d), recargar);
    setParadas([{ id_terminal: '', h: '', m: '' }, { id_terminal: '', h: '', m: '' }]); setNombre(''); setPrecios({});
    onCerrar();
  };

  return (
    <Hoja abierta={abierta} onCerrar={onCerrar} ancho="max-w-[640px]" titulo="Crear ruta" descripcion="Elige las paradas en orden y cuánto tarda el bus entre una y otra."
      pie={<><button type="button" className={pBtnSecundario} onClick={onCerrar}>Cancelar</button><button type="submit" form="form-ruta" className={pBtnPrimario} disabled={!validas || !preciosValidos}>{vuelta ? 'Crear ida y vuelta' : 'Crear ruta'}</button></>}>
      <form id="form-ruta" onSubmit={enviar} className="flex flex-col gap-5">
        <ol className="m-0 flex list-none flex-col p-0">
          {paradas.map((p, i) => (
            <li key={i} className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-[0.78rem] font-bold text-white">{i + 1}</span>
                <div className="flex-1"><SelectorTerminal valor={p.id_terminal} excluir={paradas.filter((_, j) => j !== i).map((x) => Number(x.id_terminal)).filter(Boolean)} etiquetaVacia={i === 0 ? 'Terminal de origen' : i === paradas.length - 1 ? 'Terminal de destino' : 'Parada intermedia'}
                  onCambio={(v) => setParadas(paradas.map((x, j) => (j === i ? { ...x, id_terminal: v } : x)))} /></div>
                {paradas.length > 2 && <button type="button" aria-label={`Quitar parada ${i + 1}`} className={pBtnIcono} onClick={() => setParadas(paradas.filter((_, j) => j !== i))}><X /></button>}
              </div>
              {i < paradas.length - 1 && (
                <div className="my-2 ml-3 flex items-center gap-2 border-l-2 border-dashed border-brand/25 py-1 pl-6">
                  <ArrowDown className="h-4 w-4 text-brand" />
                  <input aria-label={`Horas hasta la parada ${i + 2}`} type="number" min={0} max={23} className={`${pCampo} !w-16 text-right`} value={p.h} placeholder="0" onChange={(e) => setParadas(paradas.map((x, j) => (j === i ? { ...x, h: e.target.value } : x)))} />
                  <span className="text-[0.85rem] text-tinta-suave">h</span>
                  <input aria-label={`Minutos hasta la parada ${i + 2}`} type="number" min={0} max={59} step={5} className={`${pCampo} !w-16 text-right`} value={p.m} placeholder="0" onChange={(e) => setParadas(paradas.map((x, j) => (j === i ? { ...x, m: e.target.value } : x)))} />
                  <span className="text-[0.85rem] text-tinta-suave">min de viaje</span>
                </div>
              )}
            </li>
          ))}
        </ol>
        <button type="button" className={`${pBtnSecundario} self-start`} onClick={() => setParadas([...paradas.slice(0, -1), { id_terminal: '', h: '', m: '' }, paradas[paradas.length - 1]])}><Plus /> Agregar parada intermedia</button>
        <p className="flex items-center gap-2 text-[0.9rem]"><Clock className="h-4 w-4 text-brand" /> Duración total: <b className="tabular-nums">{duracion(total)}</b>{total >= 1440 && <span className="font-semibold text-rose-600">(debe ser menos de 24 h)</span>}</p>
        <Campo etiqueta="Nombre (opcional)" htmlFor="r-n" ayuda={sugerido ? `Si lo dejas vacío: «${sugerido}».` : undefined}>
          <input id="r-n" className={pCampo} maxLength={100} value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </Campo>
        <label className="flex cursor-pointer items-start gap-2.5 text-[0.92rem]">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--color-brand)]" checked={vuelta} onChange={(e) => setVuelta(e.target.checked)} />
          <span>Crear también la ruta de vuelta <span className="block text-[0.82rem] text-tinta-suave">Mismas paradas en orden inverso y con las mismas duraciones.</span></span>
        </label>
        <section>
          <h3 className="mb-1 text-[0.95rem] font-bold">Tarifas (opcional)</h3>
          <p className="mb-3 text-[0.85rem] text-tinta-suave">Precio en soles de cada tramo según el tipo de bus.{vuelta ? ' La vuelta usa los mismos precios.' : ''}</p>
          {!tipos.datos ? <Esqueleto className="h-24" /> : !tipos.datos.length ? <p className="rounded-xl bg-niebla px-4 py-3 text-[0.88rem] text-tinta-suave">Aún no tienes tipos de bus.</p> : (
            <div className="overflow-x-auto rounded-xl border border-brand/10">
              <table className="w-full border-collapse text-[0.88rem] tabular-nums">
                <thead><tr className="bg-niebla text-left text-[0.74rem] uppercase tracking-[0.04em] text-tinta-suave">
                  <th className="px-3 py-2 font-bold">Tramo</th>
                  {tipos.datos.map((tb) => <th key={tb.id} className="px-3 py-2 text-right font-bold">{tb.nombre}</th>)}
                </tr></thead>
                <tbody>
                  {paradas.slice(0, -1).map((p, i) => (
                    <tr key={i} className="border-t border-brand/5">
                      <td className="px-3 py-2">{nombreDe(p.id_terminal) || `Parada ${i + 1}`} → {nombreDe(paradas[i + 1].id_terminal) || `Parada ${i + 2}`}</td>
                      {tipos.datos!.map((tb) => {
                        const c = `${i + 1}-${tb.id}`;
                        return (
                          <td key={tb.id} className="px-3 py-1.5 text-right">
                            <input aria-label={`Tarifa ${tb.nombre} tramo ${i + 1}`} type="number" min={0} max={5000} step="0.5" placeholder="—"
                              className={`${pCampo} !w-24 !py-1.5 text-right`} value={precios[c] ?? ''} onChange={(e) => setPrecios({ ...precios, [c]: e.target.value })} />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </form>
    </Hoja>
  );
}

function DetalleRuta({ ruta, tarifas, onCerrar, recargar }: { ruta: Ruta | null; tarifas: ReturnType<typeof useCarga<Tarifa[]>>; onCerrar: () => void; recargar: () => Promise<unknown> }) {
  const { guardar } = useTareas();
  const tipos = useTiposSel();
  const [hora, setHora] = useState('');
  const [nombre, setNombre] = useState<string | null>(null);
  const [borrar, setBorrar] = useState(false);
  const [precios, setPrecios] = useState<Record<string, string>>({});
  const k = (tb: number, tr: number) => `${tb}-${tr}`;
  const actuales = useMemo(() => new Map((tarifas.datos ?? []).map((t: Tarifa) => [k(t.id_tipo_bus, t.id_tramo), t.monto_base])), [tarifas.datos]);
  useEffect(() => { setPrecios({}); setNombre(null); setHora(''); }, [ruta?.id]);
  if (!ruta) return null;
  const faltan = (tipos.datos ?? []).reduce((s, tb) => s + ruta.tramos.filter((t) => !actuales.has(k(tb.id, t.id_tramo))).length, 0);

  const guardarPrecios = () => {
    const lista = Object.entries(precios).filter(([, v]) => v !== '' && Number(v) >= 0);
    setPrecios({});
    guardar(`Guardar tarifas ${ruta.codigo}`, async () => {
      for (const [clave, v] of lista) {
        const [tb, tr] = clave.split('-').map(Number);
        await guardarTarifa({ id_tipo_bus: tb, id_tramo: tr, monto_base: Number(v) });
      }
    }, tarifas.recargarOFallar);
  };

  return (
    <Hoja abierta onCerrar={onCerrar} ancho="max-w-[720px]" titulo={<span className="flex items-center gap-2"><CodigoRuta codigo={ruta.codigo} />{ruta.nombre}</span>} descripcion={`${ruta.tramos.length + 1} paradas · ${duracion(totalMin(ruta))}`}>
      <div className="flex flex-col gap-7">
        <section>
          <h3 className="mb-3 text-[0.95rem] font-bold">Paradas</h3>
          <ol className="m-0 list-none p-0">
            {[ruta.tramos[0]?.Tramo.origen, ...ruta.tramos.map((t) => t.Tramo.destino)].map((term, i) => (
              <li key={`${term?.id}-${i}`} className="relative pb-3 pl-7 last:pb-0">
                <span className={`absolute left-0 top-1 h-3.5 w-3.5 rounded-full border-[3px] ${i === 0 || i === ruta.tramos.length ? 'border-brand bg-brand' : 'border-brand bg-white'}`} />
                {i < ruta.tramos.length && <span className="absolute left-[6px] top-5 h-[calc(100%-1rem)] w-0.5 bg-brand/15" />}
                <p className="font-semibold">{term?.nombre}</p>
                {i < ruta.tramos.length && <p className="text-[0.82rem] tabular-nums text-tinta-suave">{duracion(ruta.tramos[i].duracion_min)} hasta la siguiente</p>}
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h3 className="mb-1 text-[0.95rem] font-bold">Horas de salida</h3>
          <p className="mb-3 text-[0.85rem] text-tinta-suave">Hora local de salida desde la primera parada.</p>
          <div className="flex flex-wrap items-center gap-2">
            {[...ruta.horarios].sort((a, b) => horaUtcALocal(a.hora_salida).localeCompare(horaUtcALocal(b.hora_salida))).map((h) => (
              <span key={h.id} className="inline-flex items-center gap-1 rounded-full bg-brand-soft py-1 pl-3 pr-1 text-[0.88rem] font-semibold tabular-nums text-brand-dark">
                {horaUtcALocal(h.hora_salida)}
                <button type="button" aria-label={`Quitar ${horaUtcALocal(h.hora_salida)}`} className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-brand-dark hover:bg-white"
                  onClick={() => guardar(`Quitar salida ${horaUtcALocal(h.hora_salida)}`, () => borrarHorario(ruta.id, h.id), recargar)}><X className="h-3.5 w-3.5" /></button>
              </span>
            ))}
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!hora) return; const h = hora; setHora(''); guardar(`Agregar salida ${h}`, () => agregarHorario(ruta.id, horaLocalAUtc(h)), recargar); }}>
              <input type="time" aria-label="Nueva hora de salida" className={`${pCampo} !w-auto`} value={hora} onChange={(e) => setHora(e.target.value)} />
              <button type="submit" className={pBtnSecundario} disabled={!hora}><Plus /> Agregar</button>
            </form>
          </div>
        </section>

        <section>
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[0.95rem] font-bold">Tarifas por tramo</h3>
            {faltan > 0 && <Pill tono="alerta">{faltan} sin precio</Pill>}
          </div>
          <p className="mb-3 text-[0.85rem] text-tinta-suave">Precio base en soles para cada tipo de bus.</p>
          <div className="overflow-x-auto rounded-xl border border-brand/10">
            <table className="w-full border-collapse text-[0.88rem] tabular-nums">
              <thead><tr className="bg-niebla text-left text-[0.74rem] uppercase tracking-[0.04em] text-tinta-suave">
                <th className="px-3 py-2 font-bold">Tramo</th>
                {(tipos.datos ?? []).map((tb) => <th key={tb.id} className="px-3 py-2 text-right font-bold">{tb.nombre}</th>)}
              </tr></thead>
              <tbody>
                {ruta.tramos.map((t) => (
                  <tr key={t.id_tramo} className="border-t border-brand/5">
                    <td className="px-3 py-2">{corto(t.Tramo.origen.nombre)} → {corto(t.Tramo.destino.nombre)}</td>
                    {(tipos.datos ?? []).map((tb) => {
                      const c = k(tb.id, t.id_tramo);
                      const v = precios[c] ?? (actuales.has(c) ? String(Number(actuales.get(c))) : '');
                      return (
                        <td key={tb.id} className="px-3 py-1.5 text-right">
                          <input aria-label={`Tarifa ${tb.nombre} ${t.Tramo.origen.nombre} a ${t.Tramo.destino.nombre}`} type="number" min={0} step="0.5" placeholder="—"
                            className={`${pCampo} !w-24 !py-1.5 text-right ${!actuales.has(c) && !precios[c] ? '!border-senal/50 !bg-senal-soft/40' : ''}`}
                            value={v} onChange={(e) => setPrecios({ ...precios, [c]: e.target.value })} />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" className={`${pBtnPrimario} mt-3`} disabled={!Object.keys(precios).length} onClick={guardarPrecios}>Guardar tarifas</button>
        </section>

        <section className="flex flex-col gap-3 border-t border-brand/10 pt-5">
          <Campo etiqueta="Nombre de la ruta" htmlFor="dr-n">
            <div className="flex gap-2">
              <input id="dr-n" className={pCampo} value={nombre ?? ruta.nombre} onChange={(e) => setNombre(e.target.value)} />
              {nombre !== null && nombre.trim() && nombre !== ruta.nombre && <button type="button" className={pBtnSecundario} onClick={() => { const n = nombre; setNombre(null); guardar(`Renombrar ${ruta.codigo}`, () => renombrarRuta(ruta.id, n), recargar); }}>Guardar</button>}
            </div>
          </Campo>
          <button type="button" className={`${pBtnPeligro} self-start`} onClick={() => setBorrar(true)}><Trash2 /> Borrar ruta</button>
        </section>
      </div>
      {borrar && (
        <ConfirmModal peligro title="¿Borrar esta ruta?" message="Solo se puede borrar si ningún plan la usa." primaryButtonText="Borrar ruta" secondaryButtonText="Volver"
          onConfirm={() => { setBorrar(false); const r = ruta; onCerrar(); guardar(`Borrar ruta ${r.codigo}`, () => borrarRuta(r.id), recargar); }} onCancel={() => setBorrar(false)} />
      )}
    </Hoja>
  );
}
