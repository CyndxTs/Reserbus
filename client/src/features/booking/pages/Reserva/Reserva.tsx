import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Plus, Trash2, TriangleAlert } from 'lucide-react';
import Pagina from '../../../../components/layout/Pagina';
import Aviso from '../../../../components/ui/Aviso';
import Cargando from '../../../../components/ui/Cargando';
import AuthModals, { AuthMode } from '../../../auth/components/AuthModals/AuthModals';
import { useClient, Viajero } from '../../../auth/ClientContext';
import { Itinerario, LocationState, SearchParams } from '../../../search/utils/BuscarViajeUtil';
import { useParametros } from '../../../../lib/parametros';
import ReservaSteps from '../../components/ReservaSteps';
import MapaAsientosVista from '../../components/MapaAsientos';
import { AsientoRechazado, AsientosNoDisponibles, crearViaje, mapaDeAsientos } from '../../services/ViajeService';
import { MapaAsientos, PasajeroForm, TipoDocumento, diaCorto, horaCorta, mensajeError, soles } from '../../utils/ReservaUtil';
import { btnPrimario, btnSecundario, campo, titulo } from '../../../../lib/estilos';

const BORRADOR = 'reserbus_borrador';
const vacio = (): PasajeroForm => ({ nombres: '', apellidos: '', tipo_documento: 'DNI', numero_documento: '' });
const campoChico = `${campo} !rounded-xl !px-3 !py-2 !text-[0.92rem]`;

// El borrador sobrevive a un refresh o a la redirección de Google (sessionStorage)
function leerBorrador(state: Partial<LocationState> | null): { it: Itinerario; params: SearchParams } | null {
  if (state?.itinerario && state.parametros) {
    sessionStorage.setItem(BORRADOR, JSON.stringify({ it: state.itinerario, params: state.parametros }));
    return { it: state.itinerario, params: state.parametros };
  }
  try { return JSON.parse(sessionStorage.getItem(BORRADOR) || 'null'); } catch { return null; }
}

// Ruta: /reservar. Elegir asientos por tramo y datos de los pasajeros (se pueden agregar más).
function Reserva() {
  const { max_pasajeros: maxPasajeros } = useParametros();
  const navigate = useNavigate();
  const location = useLocation();
  const { client, clientType, loading } = useClient();
  const viajero = clientType === 'VIAJERO' ? (client as Viajero) : null;
  const borrador = useMemo(() => leerBorrador(location.state as Partial<LocationState> | null), [location.state]);
  const it = borrador?.it ?? null;
  const ids = useMemo(() => (it?.tramos_programados ?? []).map(String), [it]);

  const [mapas, setMapas] = useState<Record<string, MapaAsientos>>({});
  const [pasajeros, setPasajeros] = useState<PasajeroForm[]>(() =>
    Array.from({ length: Math.max(borrador?.params.pasajeros || 1, 1) }, vacio));
  const [sel, setSel] = useState<Record<string, Record<number, string>>>({});   // sel[idTP][idxPasajero] = "12A"
  // El pasajero #1 es siempre el viajero logeado: se precargan nombres, apellidos y documento de su cuenta.
  // Lo que la cuenta ya tiene queda bloqueado (se cambia en Mi cuenta); lo que le falta se completa aquí.
  useEffect(() => {
    if (!viajero) return;
    setPasajeros((ps) => ps.map((p, i) => (i === 0 ? {
      ...p,
      nombres: viajero.nombres || p.nombres,
      apellidos: viajero.apellidos || p.apellidos,
      tipo_documento: viajero.numero_documento && viajero.tipo_documento ? viajero.tipo_documento : p.tipo_documento,
      numero_documento: viajero.numero_documento || p.numero_documento,
    } : p)));
  }, [viajero?.id, viajero?.apellidos, viajero?.numero_documento, viajero?.tipo_documento]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [rechazados, setRechazados] = useState<AsientoRechazado[]>([]);
  const [activo, setActivo] = useState(0);
  const [tramo, setTramo] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [authEmail, setAuthEmail] = useState('');

  const cargarMapas = useCallback(async () => {
    try {
      const res = await Promise.all(ids.map((id) => mapaDeAsientos(id)));
      setMapas(Object.fromEntries(res.map((r, i) => [ids[i], r])));
    } catch (e) { setError(mensajeError(e, 'No se pudo cargar el mapa de asientos.')); }
  }, [ids]);
  useEffect(() => { cargarMapas(); }, [cargarMapas]);

  if (!it || !borrador) {
    return (
      <Pagina ancho="max-w-[640px]">
        <div className="py-24 text-center">
          <h1 className={`${titulo} mb-3 text-[1.6rem]`}>No hay una búsqueda activa</h1>
          <p className="mb-6 text-tinta-suave">Elige un viaje en los resultados para ver sus asientos.</p>
          <button className={btnPrimario} onClick={() => navigate('/')}>Buscar un viaje</button>
        </div>
      </Pagina>
    );
  }

  // Vistas del mapa: una por bus. Si el bus pasa por paradas intermedias, el asiento se elige una sola vez
  // para todo el recorrido (se muestra libre solo si está libre en todos sus tramos). Si no quedan asientos
  // libres de punta a punta para todos los pasajeros, se muestra un mapa por tramo con sus paradas reales.
  const corto = (n: string) => n.replace(/^Terminal (Terrestre )?/, '');
  const vistas: { clave: string; ids: string[]; etiqueta: string; corta: string }[] = it.secciones.flatMap((s) => {
    const sIds = s.tramos_programados.map(String);
    const cargados = sIds.map((id) => mapas[id]).filter(Boolean);
    const union = new Set(cargados.flatMap((x) => x.ocupados));
    const total = cargados[0] ? cargados[0].filas * cargados[0].asientos_por_fila : Infinity;
    const juntos = sIds.length === 1 || cargados.length < sIds.length || total - union.size >= pasajeros.length;
    if (juntos) return [{ clave: sIds.join('-'), ids: sIds, etiqueta: `${s.empresa}: ${s.origen} → ${s.destino}`, corta: `${corto(s.origen)} → ${corto(s.destino)}` }];
    return sIds.map((id) => {
      const x = mapas[id];
      return { clave: id, ids: [id], etiqueta: `${s.empresa}: ${x.origen} → ${x.destino}`, corta: `${corto(x.origen)} → ${corto(x.destino)}` };
    });
  });
  const mapaDeVista = (idsVista: string[]): MapaAsientos | undefined => {
    const ms = idsVista.map((id) => mapas[id]);
    if (ms.some((x) => !x)) return undefined;
    if (ms.length === 1) return ms[0];
    const ocupados = [...new Set(ms.flatMap((x) => x.ocupados))];
    return { ...ms[0], origen: ms[0].origen, destino: ms[ms.length - 1].destino, ocupados, libres: ms[0].filas * ms[0].asientos_por_fila - ocupados.length };
  };

  // Un dato del pasajero 1 viene de la cuenta y no se edita aquí (el tipo de documento va junto con el número)
  const bloqueado = (i: number, c: 'nombres' | 'apellidos' | 'tipo_documento' | 'numero_documento') =>
    i === 0 && !!viajero && !!String(viajero[c === 'tipo_documento' ? 'numero_documento' : c] ?? '').trim();
  const faltanDatosCuenta = !!viajero && (!(viajero.apellidos ?? '').trim() || !viajero.numero_documento);
  const rangoDe = (m: MapaAsientos, fila: number) => m.rangos.find((r) => fila >= r.fila_desde && fila <= r.fila_hasta);
  // Índice del pasajero (distinto al activo) que ya eligió ese asiento en alguno de esos tramos; null si nadie
  const tomadoPor = (idsVista: string[], codigo: string, ip: number): number | null => {
    for (const id of idsVista) {
      const e = Object.entries(sel[id] ?? {}).find(([k, v]) => Number(k) !== ip && v === codigo);
      if (e) return Number(e[0]);
    }
    return null;
  };

  // Elegir un asiento en una vista: vale para todos sus tramos (el mismo bus de punta a punta)
  const elegir = (idsVista: string[], codigo: string) => {
    setError(null);
    setSel((prev) => {
      const sig = { ...prev };
      const yaEra = idsVista.every((id) => prev[id]?.[activo] === codigo);
      for (const id of idsVista) {
        sig[id] = { ...(prev[id] ?? {}) };
        if (yaEra) delete sig[id][activo]; else sig[id][activo] = codigo;
      }
      return sig;
    });
  };

  const extra = (id: string, codigo: string) => {
    const m = mapas[id]; const r = m && rangoDe(m, parseInt(codigo, 10));
    return r ? r.tarifa_extra : 0;
  };
  const extras = Object.entries(sel).reduce((s, [id, porP]) => s + Object.values(porP).reduce((a, c) => a + extra(id, c), 0), 0);
  const estimado = it.precio_base * pasajeros.length + extras;

  const validar = (): string | null => {
    const docs = new Set<string>();
    for (let i = 0; i < pasajeros.length; i++) {
      const p = pasajeros[i];
      if (!p.nombres.trim() || !p.apellidos.trim()) return `Pasajero ${i + 1}: completa nombres y apellidos.`;
      const okDoc = p.tipo_documento === 'DNI' ? /^\d{8}$/.test(p.numero_documento) : /^[A-Za-z0-9]{6,20}$/.test(p.numero_documento);
      if (!okDoc) return `Pasajero ${i + 1}: documento inválido${p.tipo_documento === 'DNI' ? ' (el DNI tiene 8 dígitos)' : ''}.`;
      const k = `${p.tipo_documento}-${p.numero_documento}`;
      if (docs.has(k)) return 'Hay pasajeros con el mismo documento.';
      docs.add(k);
      if (ids.some((id) => !sel[id]?.[i])) return `Pasajero ${i + 1}: falta elegir asiento en todos los tramos.`;
    }
    return null;
  };

  const cambiar = (i: number, c: keyof PasajeroForm, v: string) =>
    setPasajeros((ps) => ps.map((p, j) => (j === i ? { ...p, [c]: v } : p)));
  const agregar = () => { if (pasajeros.length < maxPasajeros) { setPasajeros((ps) => [...ps, vacio()]); setActivo(pasajeros.length); } };
  const quitar = (i: number) => {
    setPasajeros((ps) => ps.filter((_, j) => j !== i));
    setSel((prev) => Object.fromEntries(Object.entries(prev).map(([id, porP]) => [id,
      Object.fromEntries(Object.entries(porP).filter(([k]) => Number(k) !== i).map(([k, v]) => [Number(k) > i ? Number(k) - 1 : Number(k), v]))])));
    setActivo(0);
  };

  // Mientras la persona elegía, otra tomó asientos: se quitan de su selección, se avisa cuáles (y de qué bus)
  // y se deja activo el primer pasajero afectado para que elija de nuevo. Lo demás se mantiene.
  const manejarRechazos = (lista: AsientoRechazado[]) => {
    setRechazados(lista);
    setError(null);
    setSel((prev) => {
      const sig = { ...prev };
      lista.forEach((r) => {
        const id = String(r.id_tramo_programado);
        if (sig[id]) { sig[id] = { ...sig[id] }; delete sig[id][r.pasajero - 1]; }
      });
      return sig;
    });
    if (lista[0]) {
      setActivo(lista[0].pasajero - 1);
      const t = vistaDe(String(lista[0].id_tramo_programado));
      if (t >= 0) setTramo(t);
    }
  };
  // Siguen pendientes los rechazados cuyo asiento aún no se reemplazó
  const porCambiar = rechazados.filter((r) => !sel[String(r.id_tramo_programado)]?.[r.pasajero - 1]);

  const continuar = async () => {
    const problema = validar();
    if (problema) return setError(problema);
    setEnviando(true); setError(null);
    try {
      const data = await crearViaje({
        tramos_programados: ids.map(Number),
        pasajeros: pasajeros.map((p, i) => ({
          ...p,
          nombres: (i === 0 && viajero ? viajero.nombres || p.nombres : p.nombres).trim(),
          apellidos: (i === 0 && viajero ? viajero.apellidos || p.apellidos : p.apellidos).trim(),
          asientos: Object.fromEntries(ids.map((id) => [id, sel[id][i]])),
        })),
      });
      sessionStorage.removeItem(BORRADOR);
      navigate(`/resumen/${data.id}`);
    } catch (e) {
      if (e instanceof AsientosNoDisponibles) manejarRechazos(e.rechazados);
      else setError(mensajeError(e));
      cargarMapas();      // el mapa se refresca: los asientos tomados aparecen como ocupados
    } finally { setEnviando(false); }
  };

  const vista = vistas[Math.min(tramo, vistas.length - 1)];
  const m = vista ? mapaDeVista(vista.ids) : undefined;
  const vistaDe = (id: string) => vistas.findIndex((v) => v.ids.includes(id));
  const esViajero = clientType === 'VIAJERO';

  return (
    <Pagina>
      <ReservaSteps paso={2} />
      <p className="mb-6 text-center text-[0.98rem] text-tinta-suave">
        <strong className="text-tinta">{borrador.params.origen} → {borrador.params.destino}</strong> · <span className="capitalize">{new Date(`${borrador.params.fecha_salida}T12:00:00`).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
      </p>

      {porCambiar.length > 0 && (
        <div role="alert" className="mb-6 rounded-3xl border-2 border-senal bg-senal-soft p-5">
          <h2 className="mb-1 flex items-center gap-2 font-display text-[1rem] font-bold">
            <TriangleAlert className="h-5 w-5 text-senal-dark" />
            {porCambiar.length === 1 ? 'Un asiento ya no está disponible' : `${porCambiar.length} asientos ya no están disponibles`}
          </h2>
          <p className="mb-3 text-[0.92rem] text-tinta-suave">Mientras elegías, otras personas los reservaron. Cambia solo estos asientos y vuelve a continuar; el resto de tu selección se mantiene.</p>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {porCambiar.map((r) => (
              <li key={`${r.id_tramo_programado}-${r.pasajero}`} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/80 px-4 py-3 text-[0.92rem]">
                <span>
                  <strong>Pasajero {r.pasajero} ({r.pasajero_nombre})</strong>: asiento <strong>{r.asiento}</strong> en el bus <strong>{r.placa}</strong> de {r.empresa}
                  <span className="block text-tinta-suave">{r.origen} → {r.destino} · {diaCorto(r.salida_estimada)} {horaCorta(r.salida_estimada)}</span>
                </span>
                <button type="button" className={`${btnSecundario} !px-3.5 !py-2 !text-[0.85rem]`}
                  onClick={() => { setActivo(r.pasajero - 1); const t = vistaDe(String(r.id_tramo_programado)); if (t >= 0) setTramo(t); }}>
                  Elegir otro
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid items-start gap-6 pb-28 lg:grid-cols-[380px_1fr]">
        {/* PASAJEROS */}
        <section aria-label="Pasajeros">
          <h2 className={`${titulo} mb-3 text-[1.05rem]`}>Pasajeros</h2>
          {pasajeros.map((p, i) => (
            <div key={i} onClick={() => setActivo(i)}
              className={`mb-3 cursor-pointer rounded-3xl border-2 bg-white/85 p-4 transition ${activo === i ? 'border-senal shadow-[0_10px_30px_-12px_rgba(255,90,31,0.5)]' : 'border-brand/10 hover:border-brand/30'}`}>
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2.5 font-bold">
                  <span className={`flex h-8 w-8 items-center justify-center rounded-xl font-display text-[0.8rem] font-bold ${activo === i ? 'bg-senal text-tinta' : 'bg-brand text-white'}`}>P{i + 1}</span>
                  {i === 0 && viajero ? 'Tú' : `Pasajero ${i + 1}`}
                  {activo === i && <span className="text-[0.75rem] font-semibold text-senal-dark">eligiendo asiento</span>}
                </span>
                {pasajeros.length > 1 && !(i === 0 && viajero) && (
                  <button type="button" aria-label={`Quitar pasajero ${i + 1}`} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-rose-600 transition hover:bg-rose-50"
                    onClick={(e) => { e.stopPropagation(); quitar(i); }}><Trash2 className="h-4 w-4" /></button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input aria-label={`Nombres del pasajero ${i + 1}`} className={campoChico} disabled={bloqueado(i, 'nombres')} placeholder="Nombres" value={p.nombres} onChange={(e) => cambiar(i, 'nombres', e.target.value)} />
                <input aria-label={`Apellidos del pasajero ${i + 1}`} className={campoChico} disabled={bloqueado(i, 'apellidos')} placeholder="Apellidos" value={p.apellidos} onChange={(e) => cambiar(i, 'apellidos', e.target.value)} />
                <select aria-label={`Tipo de documento del pasajero ${i + 1}`} className={campoChico} disabled={bloqueado(i, 'tipo_documento')} value={p.tipo_documento} onChange={(e) => cambiar(i, 'tipo_documento', e.target.value as TipoDocumento)}>
                  <option value="DNI">DNI</option><option value="CE">CE</option><option value="PASAPORTE">Pasaporte</option>
                </select>
                <input aria-label={`Número de documento del pasajero ${i + 1}`} className={campoChico} disabled={bloqueado(i, 'numero_documento')} placeholder="N.º de documento" value={p.numero_documento} onChange={(e) => cambiar(i, 'numero_documento', e.target.value.trim())} />
              </div>
              {i === 0 && viajero && (
                <p className="mb-0 mt-3 text-[0.78rem] leading-snug text-tinta-suave">
                  {faltanDatosCuenta ? 'Completa lo que falta para reservar. ' : 'Datos de tu cuenta. '}
                  <button type="button" className="cursor-pointer border-0 bg-transparent p-0 font-semibold text-brand underline-offset-2 hover:underline" onClick={(e) => { e.stopPropagation(); navigate('/mi-cuenta'); }}>
                    {faltanDatosCuenta ? 'Guárdalos en Mi cuenta para la próxima.' : 'Edítalos en Mi cuenta.'}
                  </button>
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {vistas.map((v) => {
                  const asiento = v.ids.every((id) => sel[id]?.[i] && sel[id][i] === sel[v.ids[0]]?.[i]) ? sel[v.ids[0]][i] : null;
                  return (
                    <span key={v.clave} className={`rounded-lg px-2.5 py-1 text-[0.75rem] font-semibold ${asiento ? 'bg-brand-soft text-brand-dark' : 'bg-niebla text-tinta-suave'}`}>
                      {vistas.length > 1 ? `${v.corta}: ` : 'Asiento: '}<strong>{asiento ?? 'sin elegir'}</strong>
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
          <button type="button" className={btnSecundario} disabled={pasajeros.length >= maxPasajeros} onClick={agregar}>
            <Plus className="h-4 w-4" /> Agregar pasajero
          </button>
        </section>

        {/* MAPA DE ASIENTOS */}
        <section aria-label="Mapa de asientos" className="vidrio min-w-0 rounded-[2rem] p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {vistas.map((v, i) => (
                <button key={v.clave} type="button" aria-pressed={i === tramo} onClick={() => setTramo(i)}
                  className={`cursor-pointer rounded-xl border px-3.5 py-2 text-[0.85rem] font-semibold transition ${i === tramo ? 'border-brand bg-brand text-white' : 'border-brand/20 bg-white/80 text-brand hover:border-brand/50'}`}>
                  {v.etiqueta}
                </button>
              ))}
            </div>
          </div>
          {!m ? (error ? null : <Cargando texto="Cargando asientos…" />) : (
            <>
              <div className="text-center text-[0.85rem] font-semibold text-tinta-suave">{m.tipo_bus} · Bus {m.placa} · {m.libres} libres</div>
              <MapaAsientosVista mapa={m} vista3d={false} elegido={vista.ids.every((id) => sel[id]?.[activo] === sel[vista.ids[0]]?.[activo]) ? sel[vista.ids[0]]?.[activo] : undefined}
                ocupadoPorOtro={(c) => tomadoPor(vista.ids, c, activo)} onElegir={(c) => elegir(vista.ids, c)} />
            </>
          )}
        </section>
      </div>

      {/* BARRA INFERIOR */}
      <div className="fixed inset-x-0 bottom-0 z-50 px-3 pb-3 sm:px-6">
        <div className="vidrio mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl px-5 py-3">
          <div>
            <div className="text-[0.78rem] font-semibold text-tinta-suave">Total estimado · {pasajeros.length} pasajero{pasajeros.length > 1 ? 's' : ''}</div>
            <div className="font-display text-[1.5rem] font-bold leading-tight">{soles(estimado)}</div>
          </div>
          <div className="min-w-0 flex-1">{error && <Aviso tipo="error">{error}</Aviso>}</div>
          {esViajero ? (
            <button className={btnPrimario} disabled={enviando} onClick={continuar}>{enviando ? 'Reservando…' : 'Continuar'}</button>
          ) : (
            <button className={btnPrimario} disabled={loading || !!clientType} onClick={() => setAuthMode('signin')}>
              {clientType ? 'Solo los viajeros pueden reservar' : 'Inicia sesión para continuar'}
            </button>
          )}
        </div>
      </div>
      <AuthModals mode={authMode} initialEmail={authEmail} onClose={() => { setAuthMode(null); setAuthEmail(''); }}
        onSwitch={(mode, email) => { setAuthEmail(email); setAuthMode(mode); }} />
    </Pagina>
  );
}

export default Reserva;