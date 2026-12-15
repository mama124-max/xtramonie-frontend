import clsx from 'clsx';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const styles: Record<Variant, string> = {
  primary: 'bg-primary text-on-primary hover:brightness-110 shadow-[0_8px_24px_-10px] shadow-primary/60',
  secondary: 'bg-surface-2 text-ink border border-line hover:bg-surface',
  ghost: 'bg-transparent text-ink hover:bg-surface',
  danger: 'bg-transparent text-danger border border-danger/40 hover:bg-danger-soft',
};

/** loading: shows a spinner and blocks extra taps while the server answers. */
export function Button({ variant = 'primary', size = 'lg', icon, className, children, loading, disabled, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'lg' | 'md'; icon?: ReactNode; loading?: boolean }) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={clsx(
        'inline-flex w-full items-center justify-center gap-2 rounded-btn font-display font-bold transition active:scale-[.98] disabled:opacity-40 disabled:pointer-events-none aria-busy:!opacity-80',
        size === 'lg' ? 'h-14 text-base' : 'h-12 text-[15px]',
        styles[variant], className,
      )}
    >
      {loading ? <span className="size-5 animate-spin rounded-full border-[3px] border-current border-t-transparent" aria-hidden="true" /> : icon}{children}
    </button>
  );
}

export function IconButton({ label, children, badge, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; badge?: number }) {
  return (
    <button {...rest} aria-label={label} className={clsx('relative grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface-2 text-ink transition hover:bg-surface active:scale-95', className)}>
      {children}
      {badge ? <span className="absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-accent px-1.5 text-center font-display text-[11px] font-extrabold leading-5 text-on-accent">{badge > 9 ? '9+' : badge}</span> : null}
    </button>
  );
}

export function LinkButton({ className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...rest} className={clsx('min-h-11 font-display text-sm font-bold text-ink underline-offset-4 hover:underline dark:text-accent', className)} />;
}
