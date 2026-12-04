// Clases de los paneles de administración y empresa (modo "operar": más densos y sobrios que el sitio público).
// Misma paleta: niebla + índigo violeta + naranja señal, este último solo para la acción principal de cada pantalla.
// Unbounded solo en el título de página; el resto (botones, etiquetas, datos) en Hanken Grotesk.

const base = 'boton-mov inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border text-[0.9rem] font-semibold disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100 [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0';

export const pBtnPrimario = `${base} border-transparent bg-senal px-4 py-2.5 text-tinta shadow-[0_6px_16px_-8px_rgba(255,90,31,0.8)] hover:bg-[#ff6e3a]`;
export const pBtnMarca = `${base} border-transparent bg-brand px-4 py-2.5 text-white hover:bg-brand-dark`;
export const pBtnSecundario = `${base} border-brand/15 bg-white px-4 py-2.5 text-tinta hover:border-brand/35 hover:bg-niebla`;
export const pBtnFantasma = `${base} border-transparent bg-transparent px-3 py-2 text-tinta-suave hover:bg-brand-soft/60 hover:text-brand-dark`;
export const pBtnPeligro = `${base} border-rose-200 bg-white px-4 py-2.5 text-rose-600 hover:border-rose-300 hover:bg-rose-50`;
export const pBtnIcono = `${base} h-9 w-9 border-transparent bg-transparent p-0 text-tinta-suave hover:bg-brand-soft/60 hover:text-brand-dark`;

export const pCampo = 'w-full rounded-xl border border-brand/15 bg-white px-3 py-2.5 text-[0.95rem] text-tinta placeholder:text-tinta-suave/55 transition-[border-color,box-shadow] duration-150 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/12 disabled:bg-niebla disabled:text-tinta-suave';
export const pEtiqueta = 'mb-1 block text-[0.8rem] font-semibold text-tinta-suave';
export const pAyuda = 'mt-1 text-[0.78rem] text-tinta-suave';
export const pError = 'mt-1 text-[0.78rem] font-semibold text-rose-600';

export const pSuperficie = 'rounded-2xl border border-brand/10 bg-white shadow-[0_1px_2px_rgba(27,22,71,0.04),0_8px_24px_-16px_rgba(79,47,240,0.18)]';
export const pSubtitulo = 'text-[1rem] font-bold text-tinta';
