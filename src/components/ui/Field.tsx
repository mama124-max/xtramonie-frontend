import clsx from 'clsx';
import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cleanAmount } from '../../lib/format';

/** A labelled text input with an optional prefix (₦, a country dial code) and an error line. */
export function Field({ label, hint, prefix, error, className, ...rest }:
  InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; hint?: string; prefix?: string; error?: string }) {
  const id = useId();
  return (
    <div className={clsx('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="font-display text-sm font-bold">
        {label} {hint && <span className="font-sans font-normal text-muted">{hint}</span>}
      </label>
      <div className={clsx('flex h-14 items-center gap-2 rounded-2xl border-[1.5px] bg-surface-2 px-4 transition focus-within:border-ink dark:focus-within:border-primary',
        error ? 'border-danger' : 'border-line')}>
        {prefix && <span className="font-medium text-muted">{prefix}</span>}
        <input id={id} aria-invalid={!!error} aria-describedby={error ? id + '-e' : undefined} {...rest} className="h-full min-w-0 flex-1 bg-transparent text-base outline-none" />
      </div>
      {error && <p id={id + '-e'} role="alert" className="text-[13px] font-semibold text-danger">{error}</p>}
    </div>
  );
}

/** The big centred amount people type into on money screens. */
export function AmountInput({ value, onChange, error, label = 'Amount in Naira', autoFocus }:
  { value: string; onChange: (v: string) => void; error?: string; label?: string; autoFocus?: boolean }) {
  const plainValue = cleanAmount(value);
  const [whole, fraction] = plainValue.split('.');
  const formattedWhole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const formattedValue = fraction === undefined ? formattedWhole : `${formattedWhole}.${fraction}`;

  return (
    <div className="flex flex-col items-center gap-1">
      <label className="flex max-w-full cursor-text items-baseline justify-center gap-1 py-1 font-display text-[clamp(38px,12vw,52px)] font-extrabold tracking-tight">
        <span className="text-[0.7em] text-muted">₦</span>
        <input
          inputMode="decimal" autoComplete="off" placeholder="0" aria-label={label} autoFocus={autoFocus}
          value={formattedValue} onChange={(e) => onChange(cleanAmount(e.target.value))}
          className="w-[9ch] min-w-0 bg-transparent outline-none placeholder:text-line"
        />
      </label>
      {error && <p role="alert" className="text-center text-[13px] font-semibold text-danger">{error}</p>}
    </div>
  );
}
