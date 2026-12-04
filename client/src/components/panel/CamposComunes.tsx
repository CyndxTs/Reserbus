import { useEffect, useMemo, useState } from 'react';
import { listarPaises, listarTerminales, Pais, Terminal } from '../../features/admin/services/AdminService';
import { pCampo } from './estilosPanel';

// Teléfono opcional: país (de ahí sale el código) + número sin código
export function CampoTelefono({ idPais, telefono, onCambio, id = 'telefono' }: {
  idPais: number | null | undefined; telefono: string; onCambio: (v: { id_pais: number | null; telefono: string }) => void; id?: string;
}) {
  const [paises, setPaises] = useState<Pais[]>([]);
  useEffect(() => { listarPaises().then(setPaises).catch(() => setPaises([])); }, []);
  const pais = paises.find((p) => p.id === idPais) ?? paises.find((p) => p.codigo_telefono === '51') ?? paises[0];
  const peru = pais?.codigo_telefono === '51';
  const invalido = !!telefono && !(peru ? /^9\d{8}$/.test(telefono) : /^\d{6,12}$/.test(telefono));
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[0.8rem] font-semibold text-tinta-suave">Teléfono (opcional)</label>
      <div className="flex gap-2">
        <select aria-label="País del teléfono" className={`${pCampo} !w-auto`} value={pais?.id ?? ''} onChange={(e) => onCambio({ id_pais: Number(e.target.value), telefono })}>
          {paises.map((p) => <option key={p.id} value={p.id}>+{p.codigo_telefono} {p.nombre}</option>)}
        </select>
        <input id={id} className={pCampo} inputMode="tel" autoComplete="tel-national" placeholder={peru ? '999 888 777' : 'Número'}
          value={telefono} onChange={(e) => onCambio({ id_pais: pais?.id ?? null, telefono: e.target.value.replace(/\D/g, '') })} />
      </div>
      {invalido && <p className="mt-1 text-[0.78rem] font-semibold text-rose-600">El número ingresado tiene un formato inválido.</p>}
    </div>
  );
}
// Validación suelta para habilitar el botón; la regla exacta por país la aplican el campo y el server
export const telefonoValido = (t: string) => !t || /^\d{6,12}$/.test(t);

// Selector de terminal agrupado por departamento (los terminales se cargan una vez)
let cacheTerminales: Terminal[] | null = null;
export function useTerminales() {
  const [lista, setLista] = useState<Terminal[]>(cacheTerminales ?? []);
  useEffect(() => {
    if (cacheTerminales) return;
    listarTerminales().then((t) => { cacheTerminales = t; setLista(t); }).catch(() => setLista([]));
  }, []);
  return lista;
}
export const olvidarTerminales = () => { cacheTerminales = null; };

export function SelectorTerminal({ valor, onCambio, id, excluir = [], etiquetaVacia = 'Elige un terminal' }: {
  valor: number | ''; onCambio: (id: number | '') => void; id?: string; excluir?: number[]; etiquetaVacia?: string;
}) {
  const terminales = useTerminales();
  const grupos = useMemo(() => {
    const m = new Map<string, Terminal[]>();
    terminales.filter((t) => !excluir.includes(t.id) || t.id === valor).forEach((t) => {
      const k = t.Departamento?.nombre ?? 'Otros';
      m.set(k, [...(m.get(k) ?? []), t]);
    });
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'es'));
  }, [terminales, excluir, valor]);
  return (
    <select id={id} className={pCampo} value={valor} onChange={(e) => onCambio(e.target.value ? Number(e.target.value) : '')}>
      <option value="">{etiquetaVacia}</option>
      {grupos.map(([dep, ts]) => (
        <optgroup key={dep} label={dep}>
          {ts.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
        </optgroup>
      ))}
    </select>
  );
}
