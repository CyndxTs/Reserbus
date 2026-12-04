import { ClipboardEvent, KeyboardEvent, useEffect, useRef } from 'react';

interface Props {
  value: string;                       // hasta 6 dígitos
  onChange: (v: string) => void;
  onComplete?: (v: string) => void;    // al llegar a 6 dígitos
  disabled?: boolean;
  invalido?: boolean;
  autoFocus?: boolean;
  etiqueta?: string;
}

const LARGO = 6;

// Seis casillas para el código. Acepta pegar el código completo (Ctrl+V) y avanza solo al escribir.
const CodigoInput = ({ value, onChange, onComplete, disabled, invalido, autoFocus, etiqueta = 'Código de 6 dígitos' }: Props) => {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digitos = value.padEnd(LARGO, ' ').split('');

  useEffect(() => { if (autoFocus) refs.current[0]?.focus(); }, [autoFocus]);

  const fijar = (nuevo: string, foco?: number) => {
    const limpio = nuevo.replace(/\D/g, '').slice(0, LARGO);
    onChange(limpio);
    if (foco !== undefined) refs.current[Math.min(foco, LARGO - 1)]?.focus();
    if (limpio.length === LARGO) onComplete?.(limpio);
  };

  const escribir = (i: number, v: string) => {
    const d = v.replace(/\D/g, '');
    if (!d) return;
    const antes = value.slice(0, i).padEnd(i, ' ');
    fijar(`${antes}${d}${value.slice(i + 1)}`.replace(/ /g, ''), i + d.length);
  };

  const teclas = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (value[i]) fijar(value.slice(0, i) + value.slice(i + 1), i);
      else if (i > 0) fijar(value.slice(0, i - 1) + value.slice(i), i - 1);
    } else if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus();
    else if (e.key === 'ArrowRight' && i < LARGO - 1) refs.current[i + 1]?.focus();
  };

  const pegar = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    fijar(e.clipboardData.getData('text'), LARGO - 1);
  };

  return (
    <div role="group" aria-label={etiqueta} className="flex justify-center gap-2 sm:gap-3">
      {digitos.map((d, i) => (
        <input
          key={i} ref={(el) => { refs.current[i] = el; }} value={d.trim()} disabled={disabled}
          inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} maxLength={LARGO} aria-label={`Dígito ${i + 1} de ${LARGO}`}
          onChange={(e) => escribir(i, e.target.value)} onKeyDown={(e) => teclas(i, e)} onPaste={pegar} onFocus={(e) => e.target.select()}
          className={`h-14 w-11 rounded-2xl border-2 bg-white text-center font-display text-[1.5rem] font-bold text-tinta transition focus:outline-none focus:ring-4 sm:h-16 sm:w-14 ${
            invalido ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200' : d.trim() ? 'border-brand focus:border-brand focus:ring-brand/20' : 'border-brand/20 focus:border-senal focus:ring-senal/25'}`}
        />
      ))}
    </div>
  );
};

export default CodigoInput;
