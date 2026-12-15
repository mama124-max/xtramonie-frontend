// PRD Epic E (insights), Epic D (limits and alerts), Epic B (round-ups) and Epic C (streaks and badges).
import clsx from 'clsx';
import { motion } from 'motion/react';
import { Award, BarChart3, Flame, List, PieChart, Plus, Repeat } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button, LinkButton } from '../components/ui/Button';
import { Chip, OptionCard, Switch } from '../components/ui/Choice';
import { Card, Empty, Hint, Screen, TopBar } from '../components/ui/Layout';
import { ProgressBar } from '../components/ui/Progress';
import { CATS, SPEND } from '../lib/constants';
import { DAY, cleanAmount, fmtDate, naira, nairaShort, readNum, weekStart } from '../lib/format';
import { CHALLENGES, monthIncome, monthSaved, monthSpend, plannedWeek, savedBetween, streak, weekHistory } from '../lib/savings';
import { useApp } from '../store/app';
import { useUi } from '../store/ui';
import type { SpendCat } from '../store/types';

export function Insights() {
  const S = useApp(), ui = useUi(), now = S.now();
  const spent = monthSpend(S, now), inc = monthIncome(S, now), saved = monthSaved(S, now);
  const cats = (Object.keys(SPEND) as SpendCat[]).map((k) => ({ k, v: monthSpend(S, now, k), lim: S.budgets[k] ?? 0 })).filter((c) => c.v > 0 || c.lim).sort((a, b) => b.v - a.v);
  const max = Math.max(1, ...cats.map((c) => Math.max(c.v, c.lim)));
  const planned = plannedWeek(S, now), w0 = weekStart(now);
  const weeks = [3, 2, 1, 0].map((i) => { const s = w0 - i * 7 * DAY; return { s, v: savedBetween(S, s, s + 7 * DAY), now: i === 0 }; });
  const wmax = Math.max(1, planned, ...weeks.map((w) => w.v));
  const r = S.prefs.roundup, rp = S.pockets.find((p) => p.id === r.pocket) ?? S.pockets.find((p) => p.cat === 'flex');
  const roundTotal = S.txns.filter((t) => t.kind === 'roundup').reduce((a, t) => a + t.amt, 0);
  const rate = inc ? Math.round((saved / inc) * 100) : null;
  return (
    <section className="flex flex-col gap-5 px-5 pb-8 pt-5">
      <div className="flex items-center justify-between"><h1 className="font-display text-[30px] font-extrabold tracking-tight">Insights</h1><Chip solid onClick={() => ui.go('spend')}><Plus size={16} /> Spending</Chip></div>
      <div className="grid grid-cols-3 gap-2">
        {[['Income', inc, ''], ['Spent', spent, ''], ['Saved', saved, 'text-pos']].map(([k, v, c]) => (
          <div key={k as string} className="card gap-0.5 p-3"><small className="text-xs font-semibold text-muted">{k}</small><b className={'num text-lg ' + c}>{nairaShort(v as number)}</b></div>
        ))}
      </div>
      {rate !== null && <Hint icon={<BarChart3 size={18} />}>You saved <b>{rate}%</b> of your income this month.{rate >= 20 ? ' That is a strong saving rate.' : ' Aim for 10–20% and grow from there.'}</Hint>}

      <Card>
        <div className="flex items-baseline justify-between"><b className="font-display text-lg">Where your money went</b><span className="text-sm text-muted">{new Date(now).toLocaleDateString('en-GB', { month: 'long' })}</span></div>
        {cats.length ? (
          <div className="flex flex-col gap-1">
            {cats.map((c) => {
              const I = SPEND[c.k].icon, over = c.lim && c.v > c.lim, near = c.lim && !over && c.v >= c.lim * 0.8;
              return (
                <button key={c.k} onClick={() => ui.openSheet(<Limits focus={c.k} />)} className="flex items-center gap-3 py-2 text-left" aria-label={`${SPEND[c.k].label}: ${naira(c.v)}${c.lim ? ` of ${naira(c.lim)} limit` : ''}. Set limit`}>
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-bg dark:bg-surface-2"><I size={18} /></span>
                  <span className="flex flex-1 flex-col gap-1.5">
                    <span className="flex justify-between text-sm"><b>{SPEND[c.k].label}</b><span className={clsx(over && 'font-bold text-danger')}>{naira(c.v)}{c.lim ? <small className="text-muted"> / {naira(c.lim)}</small> : null}</span></span>
                    <span className="relative block h-2.5 rounded-full bg-track">
                      <motion.i initial={{ width: 0 }} animate={{ width: `${Math.max(2, (c.v / max) * 100)}%` }} className={clsx('block h-full rounded-full', over ? 'bg-danger' : near ? 'bg-[#E0A100]' : 'fill')} />
                      {c.lim ? <u className="absolute -top-1 h-[18px] w-[3px] rounded bg-ink" style={{ left: `${(c.lim / max) * 100}%` }} /> : null}
                    </span>
                  </span>
                </button>
              );
            })}
            <p className="text-xs text-muted">Tap a category to set a monthly limit. We alert you at 80% and when you go over.</p>
          </div>
        ) : <Empty>Log your spending to see where your money goes.</Empty>}
        <Button size="md" variant="secondary" icon={<PieChart size={18} />} onClick={() => ui.openSheet(<Limits />)}>Set spending limits</Button>
      </Card>

      <Card>
        <div className="flex items-baseline justify-between"><b className="font-display text-lg">Saved vs planned</b><span className="text-sm text-muted">Last 4 weeks</span></div>
        <div className="grid grid-cols-4 items-end gap-3">
          {weeks.map((w) => (
            <div key={w.s} className="flex flex-col items-center gap-1.5">
              <span className="font-display text-xs font-extrabold">{nairaShort(w.v)}</span>
              <div className="relative flex h-32 w-full items-end overflow-hidden rounded-xl bg-track">
                <motion.i initial={{ height: 0 }} animate={{ height: `${(w.v / wmax) * 100}%` }} transition={{ type: 'spring', stiffness: 80, damping: 18 }} className={clsx('block w-full rounded-t-xl', w.now ? 'bg-ink dark:bg-primary' : 'bg-accent dark:bg-accent/50')} />
                {planned ? <u className="absolute inset-x-0 border-t-2 border-dashed border-ink/60" style={{ bottom: `${(planned / wmax) * 100}%` }} /> : null}
              </div>
              <small className="whitespace-nowrap text-[11px] font-semibold text-muted">{w.now ? 'This week' : fmtDate(w.s, false)}</small>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted">{planned ? `Dashed line: your plan of ${naira(planned)} a week. ${weeks.filter((w) => w.v >= planned).length} of 4 weeks on plan.` : 'Create a goal to see your weekly plan here.'}</p>
      </Card>

      <Card>
        <div className="flex items-center justify-between"><b className="flex items-center gap-1.5 font-display text-lg"><Repeat size={18} /> Round-ups</b><Switch label="Round-ups" on={r.on} onChange={() => { S.setPrefs({ roundup: { ...r, on: !r.on } }); ui.showToast(r.on ? 'Round-ups off' : 'Round-ups on'); }} /></div>
        <p className="text-sm text-muted">Each time you log spending, we round it up to the next {naira(r.to)} and put the change aside. Once it reaches ₦1,000, it is saved into <b className="text-ink">{rp?.name}</b>. Waiting: <b className="text-ink">{naira(r.pending ?? 0)}</b> · saved so far: <b className="text-ink">{naira(roundTotal)}</b>.</p>
        <LinkButton className="self-start" onClick={() => ui.openSheet(<RoundupSettings />)}>Change round-up settings</LinkButton>
      </Card>

      <div className="grid grid-cols-2 gap-2.5">
        <button onClick={() => ui.go('rewards')} className="card items-start gap-1 p-4 text-left"><span className="mb-1 grid size-10 place-items-center rounded-xl bg-accent text-on-accent dark:bg-primary/20 dark:text-accent"><Flame size={20} /></span><b className="font-display">{streak(S, now)}-week streak</b><small className="text-xs text-muted">{S.badges.length} of {CHALLENGES.length} badges</small></button>
        <button onClick={() => ui.go('activity')} className="card items-start gap-1 p-4 text-left"><span className="mb-1 grid size-10 place-items-center rounded-xl bg-bg dark:bg-surface-2"><List size={20} /></span><b className="font-display">All activity</b><small className="text-xs text-muted">{S.txns.length} entries</small></button>
      </div>
    </section>
  );
}

function Limits({ focus }: { focus?: SpendCat }) {
  const S = useApp(), ui = useUi(), now = S.now();
  const [vals, setVals] = useState<Record<string, string>>(Object.fromEntries((Object.keys(SPEND) as SpendCat[]).map((k) => [k, S.budgets[k] ? String(S.budgets[k]) : ''])));
  const [bad, setBad] = useState<string[]>([]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const out: Partial<Record<SpendCat, number>> = {}, wrong: string[] = [];
    for (const k of Object.keys(SPEND) as SpendCat[]) { const raw = vals[k].trim(); if (!raw) continue; const v = readNum(raw); if (v < 100) wrong.push(k); else out[k] = v; }
    setBad(wrong); if (wrong.length) { ui.showToast('Limits must be at least ₦100'); return; }
    S.setBudgets(out); ui.closeSheet(); ui.showToast('Limits saved');
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <h2 className="font-display text-xl font-extrabold">Monthly spending limits</h2>
      <p className="-mt-1 text-sm text-muted">We'll alert you at 80% and when you go over. Leave empty for no limit.</p>
      {(Object.keys(SPEND) as SpendCat[]).map((k) => {
        const I = SPEND[k].icon;
        return (
          <label key={k} className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface"><I size={18} /></span>
            <span className="flex flex-1 flex-col"><b className="text-sm">{SPEND[k].label}</b><small className="text-xs text-muted">{naira(monthSpend(S, now, k))} spent</small></span>
            <span className={clsx('flex h-11 w-32 items-center gap-1 rounded-xl border-[1.5px] bg-surface-2 px-3', bad.includes(k) ? 'border-danger' : 'border-line')}>
              <span className="text-muted">₦</span>
              <input inputMode="decimal" aria-label={`${SPEND[k].label} limit`} placeholder="No limit" autoFocus={k === focus} value={vals[k]} onChange={(e) => setVals({ ...vals, [k]: cleanAmount(e.target.value) })} className="w-full bg-transparent outline-none" />
            </span>
          </label>
        );
      })}
      <Button type="submit">Save limits</Button>
    </form>
  );
}

function RoundupSettings() {
  const S = useApp(), ui = useUi(), r = S.prefs.roundup;
  return (
    <>
      <h2 className="font-display text-xl font-extrabold">Round-up settings</h2>
      <span className="font-display text-sm font-bold">Round each spend up to the next</span>
      <div className="-mt-2 flex gap-2">{[100, 500, 1000].map((n) => <Chip key={n} on={r.to === n} onClick={() => S.setPrefs({ roundup: { ...r, to: n } })}>{naira(n)}</Chip>)}</div>
      <p className="text-sm text-muted">Example: spending {naira(2350)} saves {naira(Math.ceil(2350 / r.to) * r.to - 2350)}.</p>
      <span className="font-display text-sm font-bold">Save the change into</span>
      <div role="radiogroup" className="-mt-2 flex flex-col gap-2">{S.pockets.map((p) => <OptionCard key={p.id} on={r.pocket === p.id} icon={CATS[p.cat].icon} title={p.name} sub={`${naira(p.saved)} saved`} onClick={() => S.setPrefs({ roundup: { ...r, pocket: p.id } })} />)}</div>
      <Button onClick={ui.closeSheet}>Done</Button>
    </>
  );
}

export function Rewards() {
  const S = useApp(), now = S.now(), hist = weekHistory(S, now, 12), st = streak(S, now);
  return (
    <Screen>
      <TopBar title="Streaks and badges" fallback="insights" />
      <div className="hero items-center text-center">
        <span className="grid size-16 place-items-center rounded-full bg-accent text-on-accent dark:bg-primary dark:text-on-primary"><Flame size={32} /></span>
        <span className="num text-6xl">{st}</span>
        <span className="font-display font-bold">week{st === 1 ? '' : 's'} in a row</span>
        <div className="mt-3 grid w-full grid-cols-12 gap-1.5" aria-label="Saving weeks, last 12 weeks">
          {hist.map((w, i) => <span key={w.start} title={`${fmtDate(w.start, false)}: ${naira(w.saved)}`} className={clsx('aspect-square rounded-md', w.hit ? 'bg-ink dark:bg-primary' : 'bg-track', i === hist.length - 1 && 'ring-2 ring-accent ring-offset-2 ring-offset-bg dark:ring-offset-[#0E1C16]')} />)}
        </div>
        <small className="text-xs text-muted">Last 12 weeks · any deposit, SmartSave or round-up counts</small>
      </div>
      <p className="text-center text-sm text-muted">Missed a week? Your streak restarts, but your savings stay. Just pick up again.</p>
      <h2 className="font-display text-lg font-extrabold">Badges · {S.badges.length} of {CHALLENGES.length}</h2>
      <div className="-mt-2 grid grid-cols-2 gap-2.5">
        {CHALLENGES.map((c) => {
          const won = S.badges.includes(c.id), v = Math.min(c.goal, c.val(S, now));
          return (
            <div key={c.id} className={clsx('card items-center gap-1.5 p-4 text-center', won && 'ring-2 ring-accent dark:ring-primary')}>
              <span className={clsx('grid size-14 place-items-center rounded-full', won ? 'bg-accent text-on-accent dark:bg-primary dark:text-on-primary' : 'bg-track text-muted')}><Award size={26} /></span>
              <b className="font-display text-sm">{c.name}</b>
              <small className="text-xs leading-snug text-muted">{c.desc}</small>
              {won ? <span className="mt-1 rounded-full bg-pos-soft px-2.5 py-0.5 text-[11px] font-bold text-pos">Earned</span> : <><ProgressBar value={(v / c.goal) * 100} ticks={false} /><small className="text-xs text-muted">{c.money ? `${nairaShort(v)} / ${nairaShort(c.goal)}` : `${v} / ${c.goal}`}</small></>}
            </div>
          );
        })}
      </div>
    </Screen>
  );
}
