import { useMemo, useState } from 'react';
import { ChevronDown, RotateCw } from 'lucide-react';
import { Encabezado, Interruptor } from '../../../components/panel/ui';
import { Esqueleto } from '../../../components/panel/tablas';
import { pCampo, pSuperficie } from '../../../components/panel/estilosPanel';
import { useCarga } from '../../../lib/useCarga';
import { invalidar } from '../../../lib/coleccion';
import { useTareas } from '../../tareas/TareasContext';
import { DefParametro, guardarParametros, leerDefinicionParametros } from '../services/AdminService';

// Opciones del selector de un parámetro numérico (de min a max con su paso)
const opciones = (d: DefParametro) => {
  const out: number[] = [];
  for (let v = d.min ?? 0; v <= (d.max ?? 0); v += d.paso ?? 1) out.push(v);
  if (typeof d.valor === 'number' && !out.includes(d.valor)) out.push(d.valor);
  return out.sort((a, b) => a - b);
};

// Ruta: /admin/parametros. Ajustes de toda la plataforma, agrupados por sección.
// Las secciones se pueden plegar, pero al entrar o recargar todas están abiertas.
export default function AdminParametros() {
  const { guardar, actualizar } = useTareas();
  const { datos, setDatos, recargarOFallar } = useCarga(leerDefinicionParametros, [], 'admin-parametros');
  const [cerradas, setCerradas] = useState<Set<string>>(new Set());
  const secciones = useMemo(() => {
    const m = new Map<string, DefParametro[]>();
    (datos ?? []).forEach((d) => m.set(d.seccion, [...(m.get(d.seccion) ?? []), d]));
    return [...m.entries()];
  }, [datos]);

  const cambiar = (d: DefParametro, valor: number | boolean) => {
    setDatos((l) => l?.map((x) => (x.clave === d.clave ? { ...x, valor } : x)) ?? null);
    guardar(`${d.titulo}: ${typeof valor === 'boolean' ? (valor ? 'activado' : 'desactivado') : `${valor} ${d.unidad ?? ''}`.trim()}`, async () => {
      await guardarParametros({ [d.clave]: valor });
      if (d.clave === 'health_check') { try { localStorage.setItem('reserbus_health_check', String(valor)); } catch { /* sin almacenamiento */ } }
      invalidar('parametros-publicos');
    }, recargarOFallar);
  };
  const alternar = (s: string) => setCerradas((c) => { const x = new Set(c); if (x.has(s)) x.delete(s); else x.add(s); return x; });

  return (
    <>
      <Encabezado titulo="Parámetros" descripcion="Ajustes que cambian cómo funciona Reserbus para todos."
        acciones={<button type="button" aria-label="Actualizar parámetros" title="Actualizar" onClick={() => actualizar('Actualizar parámetros', recargarOFallar)}
          className="boton-mov flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-brand/15 bg-white text-brand hover:border-brand/40 hover:bg-brand-soft/50"><RotateCw className="h-4 w-4" /></button>} />
      <div className="flex max-w-[820px] flex-col gap-4">
        {!datos && Array.from({ length: 3 }, (_, i) => <Esqueleto key={i} className="h-40" />)}
        {secciones.map(([seccion, lista]) => {
          const abierta = !cerradas.has(seccion);
          return (
            <section key={seccion} className={`${pSuperficie} overflow-hidden`}>
              <button type="button" onClick={() => alternar(seccion)} aria-expanded={abierta}
                className="flex w-full cursor-pointer items-center justify-between border-0 bg-transparent px-5 py-4 text-left hover:bg-niebla/60">
                <span className="text-[1rem] font-bold text-tinta">{seccion}</span>
                <ChevronDown className={`h-4 w-4 text-tinta-suave transition-transform duration-200 ${abierta ? 'rotate-180' : ''}`} />
              </button>
              <div className={`grid transition-[grid-template-rows] duration-200 ease-out ${abierta ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                <ul className="m-0 min-h-0 list-none divide-y divide-brand/8 overflow-hidden border-t border-brand/10 p-0">
                  {lista.map((d) => (
                    <li key={d.clave} className="flex items-center justify-between gap-6 px-5 py-4">
                      <div className="min-w-0">
                        <p className="m-0 font-semibold text-tinta">{d.titulo}</p>
                        <p className="m-0 mt-1 text-[0.88rem] leading-relaxed text-tinta-suave">{d.descripcion}</p>
                      </div>
                      {d.tipo === 'si_no'
                        ? <Interruptor activo={!!d.valor} etiqueta={d.titulo} onCambio={(v) => cambiar(d, v)} />
                        : (
                          <label className="flex shrink-0 items-center gap-2 text-[0.85rem] text-tinta-suave">
                            <span className="sr-only">{d.titulo}</span>
                            <select className={`${pCampo} !w-auto tabular-nums`} value={Number(d.valor)} onChange={(e) => cambiar(d, Number(e.target.value))}>
                              {opciones(d).map((v) => <option key={v} value={v}>{v}{v === d.defecto ? ' (por defecto)' : ''}</option>)}
                            </select>
                            <span className="w-[4.5rem]">{d.unidad}</span>
                          </label>
                        )}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
