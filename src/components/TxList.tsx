import clsx from 'clsx';
import { ArrowDownLeft, ArrowUpRight, Coins, Plus, Repeat, Zap } from 'lucide-react';
import { SPEND } from '../lib/constants';
import { clock, fmtDate, naira, sod, DAY } from '../lib/format';
import { isDeposit } from '../lib/savings';
import { useApp } from '../store/app';
import type { Tx } from '../store/types';
import { Badge } from './PocketCard';

const ICON = { deposit: Plus, smart: Zap, roundup: Repeat, withdraw: ArrowUpRight, income: ArrowDownLeft, spend: Coins };

export function TxRow({ t, onOpen }: { t: Tx; onOpen: () => void }) {
  const Icon = t.kind === 'spend' && t.cat ? SPEND[t.cat].icon : ICON[t.kind];
  const plus = isDeposit(t);
  return (
    <button onClick={onOpen} className="flex w-full items-center gap-3 border-b border-line py-3 text-left last:border-0">
      <span className={clsx('grid size-11 shrink-0 place-items-center rounded-full', plus ? 'bg-pos-soft text-pos' : t.kind === 'income' ? 'bg-warn-soft text-warn' : 'bg-surface text-muted')}><Icon size={19} /></span>
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="truncate text-[15px] font-semibold">{t.title}</b>
        <small className="truncate text-xs text-muted">{t.sub} · {clock(t.ts)}</small>
        {(t.status === 'pending' || t.status === 'failed') && (
          <span className="mt-1 self-start"><Badge tone={t.status === 'failed' ? 'warn' : 'plain'}>{t.status === 'pending' ? 'Pending' : 'Failed'}</Badge></span>
        )}
      </span>
      <span className={clsx('num text-[15px] tracking-normal', plus && 'text-pos')}>{plus ? '+ ' : t.kind === 'income' ? '' : '− '}{naira(t.amt)}</span>
    </button>
  );
}

export function dayLabel(t: number, now: number) {
  const a = sod(t), b = sod(now);
  return a === b ? 'Today' : a === b - DAY ? 'Yesterday' : fmtDate(t, new Date(t).getFullYear() !== new Date(now).getFullYear());
}

/** Transactions grouped under day headings. */
export function TxList({ list, onOpen }: { list: Tx[]; onOpen: (t: Tx) => void }) {
  const now = useApp((s) => s.now)();
  let last = '';
  return (
    <div className="flex flex-col">
      {list.map((t) => {
        const d = dayLabel(t.ts, now), head = d !== last; last = d;
        return (
          <div key={t.id}>
            {head && <p className="pb-0.5 pt-4 text-xs font-bold uppercase tracking-wider text-muted">{d}</p>}
            <TxRow t={t} onOpen={() => onOpen(t)} />
          </div>
        );
      })}
    </div>
  );
}
