import { Lock, Zap } from 'lucide-react';
import { CATS } from '../lib/constants';
import { fmtDate, naira } from '../lib/format';
import { pct, projection } from '../lib/savings';
import { useApp } from '../store/app';
import type { Pocket } from '../store/types';
import { ProgressBar } from './ui/Progress';

export function Badge({ children, tone = 'pos' }: { children: React.ReactNode; tone?: 'pos' | 'warn' | 'plain' }) {
  const cls = tone === 'pos' ? 'bg-pos-soft text-pos' : tone === 'warn' ? 'bg-warn-soft text-warn' : 'bg-surface-2 text-muted border border-line';
  return <span className={'inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-bold ' + cls}>{children}</span>;
}

export function PocketCard({ p, onOpen }: { p: Pocket; onOpen: () => void }) {
  const now = useApp((s) => s.now)();
  const Icon = CATS[p.cat].icon, flex = p.cat === 'flex', value = pct(p), pr = projection(p, now);
  return (
    <button onClick={onOpen} className="card flex w-full flex-col gap-3 p-4 text-left transition hover:-translate-y-0.5">
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-bg text-ink dark:bg-surface-2"><Icon size={20} /></span>
        <span className="flex min-w-0 flex-1 flex-col">
          <b className="truncate font-display text-base">{p.name}</b>
          <small className="text-[13px] text-muted">{flex ? 'Save or withdraw any time' : `${naira(p.saved)} of ${naira(p.target)}`}</small>
        </span>
        <span className="num text-[22px]">{flex ? naira(p.saved) : `${value}%`}</span>
      </div>
      {!flex && (
        <>
          <ProgressBar value={value} done={value >= 100} />
          <div className="flex flex-wrap gap-1.5">
            {value >= 100 ? <Badge>Goal reached</Badge> : pr ? <Badge tone={pr.late ? 'warn' : 'pos'}>{pr.late ? 'Behind' : 'On track'} · {fmtDate(pr.at)}</Badge> : <Badge tone="warn">No deposits yet</Badge>}
            {p.rule?.active && <Badge tone="plain"><Zap size={12} /> SmartSave</Badge>}
            {p.lock === 'locked' && <Badge tone="plain"><Lock size={12} /> Locked</Badge>}
          </div>
        </>
      )}
    </button>
  );
}
