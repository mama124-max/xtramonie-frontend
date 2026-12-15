import clsx from 'clsx';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** A pill you can switch on (filters, frequencies, quick amounts). */
export function Chip({ on, onClick, children, solid, className }: { on?: boolean; onClick?: () => void; children: ReactNode; solid?: boolean; className?: string }) {
  return (
    <button
      type="button" aria-pressed={on} onClick={onClick}
      className={clsx('inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] px-4 font-display text-[13.5px] font-bold transition active:scale-95',
        on || solid ? 'border-primary bg-primary text-on-primary' : 'border-line bg-surface-2 text-ink hover:border-ink/30', className)}
    >
      {children}
    </button>
  );
}

/** A full-width radio card with an icon, title and one line. */
export function OptionCard({ on, onClick, icon: Icon, title, sub }: { on: boolean; onClick: () => void; icon: LucideIcon; title: string; sub: string }) {
  return (
    <button
      type="button" role="radio" aria-checked={on} onClick={onClick}
      className={clsx('flex w-full items-center gap-3 rounded-2xl border-[1.5px] p-3.5 text-left transition',
        on ? 'border-ink bg-surface dark:border-primary dark:bg-primary/10' : 'border-line bg-surface-2 hover:border-ink/30')}
    >
      <span className={clsx('grid size-11 shrink-0 place-items-center rounded-xl', on ? 'bg-accent text-on-accent' : 'bg-surface text-ink dark:bg-surface-2')}><Icon size={20} /></span>
      <span className="flex-1"><b className="block font-display text-[15px]">{title}</b><small className="block text-[13px] leading-snug text-muted">{sub}</small></span>
      <span className={clsx('grid size-5 place-items-center rounded-full border-2', on ? 'border-ink dark:border-primary' : 'border-line')}>{on && <span className="size-2.5 rounded-full bg-ink dark:bg-primary" />}</span>
    </button>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onChange}
      className={clsx('relative h-[30px] w-[52px] shrink-0 rounded-full transition', on ? 'bg-primary' : 'bg-track')}>
      <span className={clsx('absolute top-[3px] size-6 rounded-full bg-white shadow transition-all', on ? 'left-[25px]' : 'left-[3px]')} />
    </button>
  );
}
