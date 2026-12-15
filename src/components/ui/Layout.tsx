import clsx from 'clsx';
import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useUi, type ScreenName } from '../../store/ui';
import { IconButton } from './Button';

/** One screen's padding and vertical rhythm. */
export function Screen({ children, className, center }: { children: ReactNode; className?: string; center?: boolean }) {
  return <section className={clsx('flex min-h-full flex-col gap-5 px-5 pb-8 pt-5', center && 'items-center justify-center text-center', className)}>{children}</section>;
}

export function TopBar({ title, fallback = 'home', right }: { title?: ReactNode; fallback?: ScreenName; right?: ReactNode }) {
  const back = useUi((s) => s.back);
  return (
    <div className="flex items-center gap-3">
      <IconButton label="Back" onClick={() => back(fallback)}><ChevronLeft size={22} /></IconButton>
      {title && <h1 className="flex-1 truncate font-display text-[22px] font-extrabold tracking-tight">{title}</h1>}
      {right}
    </div>
  );
}

export function SectionHead({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <div className="-mb-2 flex items-center justify-between">
      <h2 className="font-display text-lg font-extrabold tracking-tight">{title}</h2>
      {action && <button onClick={onAction} className="min-h-11 font-display text-sm font-bold text-muted hover:text-ink">{action}</button>}
    </div>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={clsx('card flex flex-col gap-3 p-4', className)}>{children}</div>;
}

export function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="flex flex-col gap-2.5 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold [overflow-wrap:anywhere]">{v}</dd></div>
      ))}
    </dl>
  );
}

export function Hint({ children, tone = 'pos', icon }: { children: ReactNode; tone?: 'pos' | 'warn'; icon?: ReactNode }) {
  return (
    <div className={clsx('flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium', tone === 'pos' ? 'bg-pos-soft text-pos' : 'bg-warn-soft text-warn')}>
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}<div>{children}</div>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-card border-[1.5px] border-dashed border-line px-4 py-6 text-center text-sm text-muted">{children}</p>;
}

export function Steps({ n }: { n: number }) {
  return <div className="flex flex-1 gap-1.5" aria-label={`Step ${n} of 4`}>{[1, 2, 3, 4].map((i) => <i key={i} className={clsx('h-1.5 flex-1 rounded-full', i <= n ? 'bg-ink dark:bg-primary' : 'bg-track')} />)}</div>;
}
