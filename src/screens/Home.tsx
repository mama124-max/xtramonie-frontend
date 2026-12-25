// The dashboard (PRD Epic C). Clean shows the total as big type; Midnight wraps it in a glowing card.
import { animate, useMotionValue, useTransform, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Bell, Check, ChevronRight, Coins, Copy, Flame, Plus, ReceiptText, Target } from 'lucide-react';
import { Button, IconButton } from '../components/ui/Button';
import { Empty, SectionHead } from '../components/ui/Layout';
import { ProgressBar, Sparkline } from '../components/ui/Progress';
import { PocketCard } from '../components/PocketCard';
import { TxRow } from '../components/TxList';
import { SPEND, FREQ } from '../lib/constants';
import { DAY, initials, naira, weekStart } from '../lib/format';
import { CHALLENGES, missed, monthIncome, monthSaved, monthSpend, plannedWeek, savedBetween, streak, suggest, total, weekHistory } from '../lib/savings';
import { useApp } from '../store/app';
import { getDashboardAccount } from '../store/remote';
import { useUi } from '../store/ui';
import type { SpendCat } from '../store/types';

/** Counts up to a new total instead of jumping. */
function CountUp({ value }: { value: number }) {
  const mv = useMotionValue(value * 0.6);
  const text = useTransform(mv, (v) => naira(Math.round(v)));
  useEffect(() => { const c = animate(mv, value, { duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }); return () => c.stop(); }, [value, mv]);
  return <motion.span>{text}</motion.span>;
}

export function Home() {
  const S = useApp(), ui = useUi(), now = S.now();
  const [account, setAccount] = useState<Awaited<ReturnType<typeof getDashboardAccount>> | null>(null);
  const [copiedAccount, setCopiedAccount] = useState(false);
  useEffect(() => {
    let active = true;
    void getDashboardAccount()
      .then((result) => { if (active) setAccount(result); })
      .catch((error: Error) => { if (active) useUi.getState().showToast(error.message); });
    return () => { active = false; };
  }, []);
  if (!S.user) return null;
  const h = new Date(now).getHours();
  const greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const ws = weekStart(now), thisWeek = savedBetween(S, ws, ws + 7 * DAY), planned = plannedWeek(S, now), st = streak(S, now);
  const over = (Object.entries(S.budgets) as [SpendCat, number][]).filter(([c, l]) => monthSpend(S, now, c) > l);
  const next = CHALLENGES.filter((c) => !S.badges.includes(c.id)).map((c) => ({ c, v: Math.min(c.goal, c.val(S, now)) })).sort((a, b) => b.v / b.c.goal - a.v / a.c.goal)[0];
  const goals = [...S.pockets].sort((a, b) => Number(a.cat === 'flex') - Number(b.cat === 'flex'));
  const open = (id: string) => ui.go('pocket', { id });

  return (
    <section className="flex flex-col gap-6 px-5 pb-8 pt-5">
      <header className="flex items-center justify-between">
        <div className="flex min-w-0 flex-col">
          <span className="text-[13px] text-muted">{greet}, {S.user.name.split(' ')[0]}</span>
        </div>
        <div className="flex gap-2">
          <IconButton label={`Notifications, ${S.unread} new`} badge={S.unread} onClick={() => ui.go('notes')}><Bell size={19} /></IconButton>
          <button aria-label="Profile" onClick={() => ui.go('profile')} className="grid size-11 place-items-center rounded-full bg-accent font-display text-sm font-extrabold text-on-accent dark:bg-[#1A4D3A] dark:text-[#D0F4E0]">{initials(S.user.name)}</button>
        </div>
      </header>

      <div className="hero">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-muted dark:text-[#A5C9B8]">Total savings</span>
          <button onClick={() => ui.go('rewards')} className="inline-flex items-center gap-1 rounded-full bg-surface px-3 py-1.5 font-display text-xs font-extrabold dark:bg-white/10"><Flame size={14} className="text-[#E8590C] dark:text-accent" />{st}-week streak</button>
        </div>
        {/* A bit smaller than before, and smaller again for big amounts, so the card doesn't overpower the screen. */}
        <span className={'num leading-none ' + (naira(total(S)).length <= 8 ? 'text-[clamp(34px,10vw,44px)]' : naira(total(S)).length <= 11 ? 'text-[clamp(30px,8.5vw,38px)]' : 'text-[clamp(26px,7.5vw,32px)]')}><CountUp value={total(S)} /></span>
        <span className="mt-1 self-start rounded-full bg-pos-soft px-2.5 py-1 text-xs font-bold text-pos">+ {naira(thisWeek)} this week</span>
        <Sparkline values={weekHistory(S, now, 8).map((_, i, a) => a.slice(0, i + 1).reduce((s, x) => s + x.saved, 0))} />
      </div>

      {account && <div className="card gap-2.5 p-4">
        <div className="flex items-center justify-between gap-3">
          <b className="font-display">Account number</b>
          <span className={'rounded-full px-2.5 py-1 text-xs font-bold ' + (account.status.toLowerCase() === 'active' ? 'bg-pos-soft text-pos' : 'bg-surface-2 text-muted')}>{account.status}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="min-w-0 break-all font-medium">{account.number} - {account.type}</span>
          <button aria-label={copiedAccount ? 'Copied' : 'Copy account number'} className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface-2" onClick={async () => {
            try {
              await navigator.clipboard.writeText(account.number);
              setCopiedAccount(true);
              window.setTimeout(() => setCopiedAccount(false), 1600);
            } catch { ui.showToast('Copy is blocked here.'); }
          }}>{copiedAccount ? <Check size={18} /> : <Copy size={18} />}</button>
        </div>
        {copiedAccount && <span role="status" className="text-xs text-pos">Copied</span>}
      </div>}

      <div className="grid grid-cols-2 gap-2.5">
        <Button icon={<Plus size={20} />} onClick={() => ui.go('save')}>Save</Button>
        <Button variant="secondary" icon={<ArrowUpRight size={20} />} onClick={() => ui.go('withdraw')}>Withdraw</Button>
      </div>
      <div className="no-scrollbar -mx-5 -mt-2 flex gap-2 overflow-x-auto px-5">
        {[['spend', 'Log spending', ReceiptText], ['income', 'Log income', Coins], ['goalNew', 'New goal', Target]].map(([to, label, Icon]) => {
          const I = Icon as typeof Target;
          return <button key={to as string} onClick={() => ui.go(to as 'spend')} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-line px-4 font-display text-[13px] font-bold hover:bg-surface"><I size={16} />{label as string}</button>;
        })}
      </div>

      <div className="card gap-2.5 p-4">
        <div className="flex items-baseline justify-between"><b className="font-display">This week's plan</b><span className="text-sm text-muted"><b className="text-ink">{naira(thisWeek)}</b>{planned ? ` of ${naira(planned)}` : ''}</span></div>
        <ProgressBar value={planned ? (thisWeek / planned) * 100 : thisWeek ? 100 : 0} ticks={false} done={!!planned && thisWeek >= planned} />
        <span className="text-xs text-muted">{planned ? (thisWeek >= planned ? 'Weekly plan done. Lovely.' : `${naira(planned - thisWeek)} to go this week`) : 'Create a goal to get a weekly plan.'}</span>
      </div>

      {!S.firstDone && <div className="rounded-2xl bg-accent/30 px-4 py-3 text-sm font-medium dark:bg-primary/15">Start with as little as <b>₦1,000</b>. Create a goal, then make your first deposit.</div>}

      {missed(S, now).map((p) => {
        const s = suggest(p.target, p.saved, p.date, p.freq, now);
        return (
          <div key={p.id} className="flex flex-col gap-2 rounded-card bg-warn-soft p-4 text-warn">
            <b className="font-display text-ink">You missed this {FREQ[p.freq].unit}'s saving for {p.name}</b>
            <span className="text-sm">That's okay. Progress over perfection: saving {naira(s)} now gets you back on track.</span>
            <div className="flex gap-2 pt-1">
              <button onClick={() => ui.go('save', { pocket: p.id, amt: String(s) })} className="h-10 rounded-full bg-ink px-4 font-display text-[13px] font-bold text-bg">Save {naira(s)}</button>
              <button onClick={() => { S.snooze(p.id); ui.showToast('No problem. We will remind you tomorrow.'); }} className="h-10 px-3 font-display text-[13px] font-bold">Not today</button>
            </div>
          </div>
        );
      })}
      {over.map(([c, l]) => (
        <button key={c} onClick={() => ui.go('insights')} className="flex flex-col gap-1 rounded-card bg-danger-soft p-4 text-left text-danger">
          <b className="font-display">Over your {SPEND[c].label.toLowerCase()} limit</b>
          <span className="text-sm">{naira(monthSpend(S, now, c))} of {naira(l)} this month. See where it went.</span>
        </button>
      ))}

      <SectionHead title="Your goals" action="See all" onAction={() => ui.go('pockets')} />
      <div className="flex flex-col gap-3">
        {goals.slice(0, 3).map((p) => <PocketCard key={p.id} p={p} onOpen={() => open(p.id)} />)}
        {S.pockets.length < 2 && (
          <button onClick={() => ui.go('goalNew')} className="flex flex-col items-center gap-1 rounded-card border-[1.5px] border-dashed border-line p-5">
            <b className="flex items-center gap-1.5 font-display"><Plus size={18} /> Create a savings goal</b>
            <span className="text-sm text-muted">Rent, school fees, a laptop, an emergency fund…</span>
          </button>
        )}
      </div>

      <button onClick={() => ui.go('insights')} className="card gap-3 p-4 text-left">
        <div className="flex items-center justify-between"><b className="font-display">{new Date(now).toLocaleDateString('en-GB', { month: 'long' })} so far</b><ChevronRight size={18} className="text-muted" /></div>
        <div className="grid grid-cols-3 gap-2">
          {[['Income', monthIncome(S, now), ''], ['Spent', monthSpend(S, now), ''], ['Saved', monthSaved(S, now), 'text-pos']].map(([k, v, c]) => (
            <span key={k as string} className="flex flex-col"><small className="text-xs text-muted">{k}</small><b className={'num text-base tracking-tight ' + c}>{naira(v as number)}</b></span>
          ))}
        </div>
      </button>

      {next && (
        <button onClick={() => ui.go('rewards')} className="card flex-row items-center gap-3 p-4 text-left">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-on-accent dark:bg-primary/20 dark:text-accent"><Flame size={22} /></span>
          <span className="flex flex-1 flex-col gap-1">
            <small className="text-xs text-muted">Next badge</small>
            <b className="font-display">{next.c.name}</b>
            <ProgressBar value={(next.v / next.c.goal) * 100} ticks={false} />
            <small className="text-xs text-muted">{next.c.desc} · {next.c.money ? `${naira(next.v)} / ${naira(next.c.goal)}` : `${next.v} / ${next.c.goal}`}</small>
          </span>
        </button>
      )}

      <SectionHead title="Recent activity" action="See all" onAction={() => ui.go('activity')} />
      {S.txns.length ? <div>{S.txns.slice(0, 4).map((t) => <TxRow key={t.id} t={t} onOpen={() => ui.go('receipt', { id: t.id })} />)}</div> : <Empty>Your deposits, spending and withdrawals will show here.</Empty>}
    </section>
  );
}
