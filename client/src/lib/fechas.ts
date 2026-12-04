// Horas en Perú (UTC-5, sin horario de verano). En la BD todo está en UTC.
const DESFASE_MIN = -300;
const p2 = (n: number) => String(n).padStart(2, '0');
const aLocal = (iso: string | Date) => new Date(new Date(iso).getTime() + DESFASE_MIN * 60000);

export const hoyLocal = () => aLocal(new Date()).toISOString().slice(0, 10);
export const sumarDias = (fecha: string, dias: number) =>
  new Date(new Date(`${fecha}T00:00:00Z`).getTime() + dias * 86400000).toISOString().slice(0, 10);

export const horaLocal = (iso?: string | null) => { if (!iso) return '—'; const d = aLocal(iso); return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`; };
export const fechaLocal = (iso?: string | null) => { if (!iso) return '—'; const d = aLocal(iso); return `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`; };
export const fechaHoraLocal = (iso?: string | null) => (iso ? `${fechaLocal(iso)} ${horaLocal(iso)}` : '—');
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const diaLargo = (fecha: string) => { const d = new Date(`${fecha}T12:00:00Z`); return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`; };

// horario.hora_salida está en UTC ("HH:MM:SS"): se muestra en hora local
export const horaUtcALocal = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  const t = (h * 60 + m + DESFASE_MIN + 1440) % 1440;
  return `${p2(Math.floor(t / 60))}:${p2(t % 60)}`;
};
export const horaLocalAUtc = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  const t = (h * 60 + m - DESFASE_MIN + 1440) % 1440;
  return `${p2(Math.floor(t / 60))}:${p2(t % 60)}`;
};
export const duracion = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`);
export const soles = (n: number) => `S/ ${Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
