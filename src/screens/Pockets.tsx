// Pockets, a pocket's detail, PRD Flow 2 (create a goal) and Flow 4 (SmartSave).
import { useMemo, useState, type FormEvent } from 'react';
import { ArrowUpRight, Clock, Lock, LockOpen, Pause, Pencil, Play, Plus, Trash2, Zap } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Chip, OptionCard } from '../components/ui/Choice';
import { Field } from '../components/ui/Field';
import { Card, Empty, Hint, Rows, Screen, TopBar } from '../components/ui/Layout';
import { ProgressRing } from '../components/ui/Progress';
import { Badge, PocketCard } from '../components/PocketCard';
import { TxRow } from '../components/TxList';
import { CATS, FIRST_MIN, FREQ, MAX, MIN, SOURCES } from '../lib/constants';
import { DAY, cleanAmount, fmtDate, fromYmd, naira, readNum, sod, ymd } from '../lib/format';
import { pct, projection, rulesText, suggest, total } from '../lib/savings';
import { useApp } from '../store/app';
import { createGoal, deletePocket, saveRule, toggleRule } from '../store/remote';
import { useUi } from '../store/ui';
import type { Freq, PocketCat, Rule, Source } from '../store/types';

export function Pockets() {
  const S = useApp(), ui = useUi();
  const list = [...S.pockets].sort((a, b) => Number(a.cat === 'flex') - Number(b.cat === 'flex'));
  return (
    <section className="flex flex-col gap-5 px-5 pb-8 pt-5">
      <div className="flex items-center justify-between"><h1 className="font-display text-[30px] font-extrabold tracking-tight">Goals</h1><Chip solid onClick={() => ui.go('goalNew')}><Plus size={16} /> New goal</Chip></div>
      <p className="-mt-3 text-sm text-muted">{S.pockets.length} pockets · {naira(total(S))} saved in total</p>
      <div className="flex flex-col gap-3">{list.map((p) => <PocketCard key={p.id} p={p} onOpen={() => ui.go('pocket', { id: p.id })} />)}</div>
    </section>
  );
}

export function PocketDetail() {
  const S = useApp(), ui = useUi(), now = S.now();
  const [toggling, setToggling] = useState(false);
  const p = S.pockets.find((x) => x.id === ui.route.params.id);
  if (!p) return <Screen><TopBar fallback="pockets" /><Empty>This pocket no longer exists.</Empty></Screen>;
  const onToggle = async () => {
    setToggling(true);
    try { await toggleRule(p.id); ui.showToast(r?.active ? 'SmartSave paused' : 'SmartSave resumed'); }
    catch (x) { ui.showToast((x as Error).message); } finally { setToggling(false); }
  };
  const flex = p.cat === 'flex', value = pct(p), pr = projection(p, now), r = p.rule;
  const sug = suggest(p.target, p.saved, p.date, p.freq, now);
  const hist = S.txns.filter((t) => t.pocket === p.id);
  const Icon = CATS[p.cat].icon;
  return (
    <Screen>
      <TopBar title={p.name} fallback="pockets" />
      <div className="-mt-2 flex flex-wrap gap-1.5">
        <Badge tone="plain"><Icon size={13} /> {CATS[p.cat].label}</Badge>
        <Badge tone={p.lock === 'locked' ? 'warn' : 'plain'}>{p.lock === 'locked' ? <><Lock size={13} /> Locked until {fmtDate(fromYmd(p.date))}</> : <><LockOpen size={13} /> Flexible</>}</Badge>
        {r?.active && <Badge><Zap size={13} /> SmartSave on</Badge>}
      </div>
      {flex ? (
        <div className="hero items-center text-center"><span className="text-sm text-muted">Available</span><span className="num text-5xl">{naira(p.saved)}</span><span className="text-sm text-muted">Save any time, withdraw any time. Round-ups land here by default.</span></div>
      ) : (
        <>
          <div className="self-center"><ProgressRing value={value}><div className="num text-5xl">{value}%</div><div className="text-sm text-muted">{naira(p.saved)}<br />of {naira(p.target)}</div></ProgressRing></div>
          <div className="flex justify-center gap-2">
            {[25, 50, 75, 100].map((m) => <span key={m} className={'inline-flex h-8 items-center rounded-full px-3 font-display text-xs font-extrabold ' + (value >= m ? 'bg-accent text-on-accent dark:bg-primary dark:text-on-primary' : 'border border-line text-muted')}>{m}%</span>)}
          </div>
          <Card>
            <Rows rows={[['Target date', p.date ? fmtDate(fromYmd(p.date)) : 'None'], ['Plan', value >= 100 ? 'Goal complete' : r?.type === 'amount' && r.active ? `${naira(r.amount)} ${FREQ[r.freq].label.toLowerCase()}` : `${naira(sug)} ${FREQ[p.freq].label.toLowerCase()}`], ['Projected finish', pr ? fmtDate(pr.at) : value >= 100 ? 'Done' : 'Make a deposit to see']]} />
            {pr && <span className="self-start"><Badge tone={pr.late ? 'warn' : 'pos'}>{pr.late ? 'Behind plan: a little extra catches you up' : 'On track'}</Badge></span>}
          </Card>
        </>
      )}
      <div className="grid grid-cols-2 gap-2.5">
        <Button icon={<Plus size={20} />} onClick={() => ui.go('save', { pocket: p.id })}>Save</Button>
        <Button variant="secondary" icon={<ArrowUpRight size={20} />} onClick={() => (p.saved ? ui.go('withdraw', { pocket: p.id }) : ui.showToast('This pocket is empty.'))}>Withdraw</Button>
      </div>
      <Card>
        <div className="flex items-center justify-between"><b className="flex items-center gap-1.5 font-display"><Zap size={18} /> SmartSave</b>{r && <Badge tone={r.active ? 'pos' : 'warn'}>{r.active ? 'Active' : 'Paused'}</Badge>}</div>
        {r ? (
          <>
            <Rows rows={[['Rule', r.type === 'amount' ? `${naira(r.amount)} ${FREQ[r.freq].label.toLowerCase()}` : `${r.percent}% of each income you log`], ...(r.type === 'amount' ? [['Next save', r.active ? fmtDate(r.next) : 'Paused'] as [string, string]] : []), ['Funding', SOURCES[r.source].label]]} />
            <div className="grid grid-cols-2 gap-2">
              <Button size="md" variant="secondary" loading={toggling} icon={r.active ? <Pause size={18} /> : <Play size={18} />} onClick={() => void onToggle()}>{r.active ? 'Pause' : 'Resume'}</Button>
              <Button size="md" variant="secondary" icon={<Pencil size={18} />} onClick={() => ui.go('smart', { id: p.id })}>Edit</Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-muted">Save automatically {flex ? 'on a schedule' : `(${naira(sug || 1000)} ${FREQ[p.freq].label.toLowerCase()} gets you there)`}, or save a share of every payment you receive.</p>
            <Button size="md" variant="secondary" onClick={() => ui.go('smart', { id: p.id })}>Set up SmartSave</Button>
          </>
        )}
      </Card>
      <Card><b className="flex items-center gap-1.5 font-display">{p.lock === 'locked' ? <Lock size={18} /> : <LockOpen size={18} />} Withdrawal rules</b><p className="text-sm text-muted">{rulesText(p, now)}</p></Card>
      <h2 className="font-display text-lg font-extrabold">History</h2>
      {hist.length ? <div className="-mt-3">{hist.map((t) => <TxRow key={t.id} t={t} onOpen={() => ui.go('receipt', { id: t.id })} />)}</div> : <Empty>No activity in this pocket yet.</Empty>}
      {!flex && <Button variant="danger" icon={<Trash2 size={18} />} onClick={() => ui.openSheet(<DeletePocket id={p.id} />)}>Delete pocket</Button>}
    </Screen>
  );
}

function DeletePocket({ id }: { id: string }) {
  const S = useApp(), ui = useUi(), p = S.pockets.find((x) => x.id === id)!;
  const [busy, setBusy] = useState(false);
  if (p.saved > 0) {
    return (
      <>
        <h2 className="font-display text-xl font-extrabold">Withdraw first</h2>
        <p className="text-muted">“{p.name}” still has {naira(p.saved)}. Withdraw it, then you can delete this pocket.</p>
        <Button onClick={() => ui.go('withdraw', { pocket: p.id })}>Withdraw {naira(p.saved)}</Button>
        <Button variant="secondary" onClick={ui.closeSheet}>Cancel</Button>
      </>
    );
  }
  const remove = async () => {
    setBusy(true);
    try { await deletePocket(id); ui.reset('pockets'); ui.showToast('Pocket deleted'); }
    catch (x) { ui.showToast((x as Error).message); setBusy(false); }
  };
  return (
    <>
      <h2 className="font-display text-xl font-extrabold">Delete “{p.name}”?</h2>
      <p className="text-muted">This pocket is empty. Its history stays in your activity.</p>
      <Button variant="danger" loading={busy} onClick={() => void remove()}>Delete pocket</Button>
      <Button variant="secondary" onClick={ui.closeSheet}>Cancel</Button>
    </>
  );
}

/** Lives in the review sheet: creates the goal on the server, then opens it. */
function CreateGoalButton({ goal }: { goal: Parameters<typeof createGoal>[0] }) {
  const ui = useUi();
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true);
    try { const id = await createGoal(goal); ui.reset('pockets'); ui.go('pocket', { id }); ui.showToast('Goal created'); }
    catch (x) { ui.showToast((x as Error).message); setBusy(false); }
  };
  return <Button loading={busy} onClick={() => void create()}>Create goal</Button>;
}

export function GoalNew() {
  const S = useApp(), ui = useUi(), now = S.now();
  const [g, setG] = useState({ cat: '' as PocketCat | '', name: '', target: '', date: '', freq: S.prefs.freq as Freq, lock: 'flex' as 'flex' | 'locked' });
  const [err, setErr] = useState<Record<string, string>>({});
  const t = readNum(g.target);
  const s = useMemo(() => (t && g.date ? suggest(t, 0, g.date, g.freq, now) : 0), [t, g.date, g.freq, now]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const E: Record<string, string> = {};
    if (!g.cat) E.cat = 'Choose a category';
    if (g.name.trim().length < 2) E.name = 'Give your goal a name';
    if (t < FIRST_MIN) E.target = `Target must be at least ${naira(FIRST_MIN)}`; else if (t > 100_000_000) E.target = 'That target is too large';
    if (!g.date) E.date = 'Choose a target date'; else if (fromYmd(g.date) <= sod(now)) E.date = 'Pick a date in the future';
    setErr(E); if (Object.keys(E).length) return;
    ui.openSheet(
      <>
        <h2 className="font-display text-xl font-extrabold">Review your goal</h2>
        <Rows rows={[['Goal', g.name.trim()], ['Target', naira(t)], ['By', fmtDate(fromYmd(g.date))], ['Plan', `${naira(s)} ${FREQ[g.freq].label.toLowerCase()}`], ['Access', g.lock === 'locked' ? 'Locked until target date' : 'Flexible']]} />
        <Hint icon={<Zap size={18} />}>Next you can turn on SmartSave so this happens automatically.</Hint>
        <CreateGoalButton goal={{ name: g.name.trim(), cat: g.cat as PocketCat, target: t, date: g.date, freq: g.freq, lock: g.lock }} />
        <Button variant="secondary" onClick={ui.closeSheet}>Edit</Button>
      </>,
    );
  };
  return (
    <Screen>
      <TopBar title="New savings goal" />
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <span className="font-display text-sm font-bold">Category</span>
        <div className="-mt-2 flex flex-wrap gap-2">
          {(Object.keys(CATS) as PocketCat[]).filter((k) => k !== 'flex').map((k) => {
            const I = CATS[k].icon;
            return <Chip key={k} on={g.cat === k} onClick={() => setG({ ...g, cat: k, name: !g.name || Object.values(CATS).some((c) => c.suggest === g.name) ? CATS[k].suggest : g.name })}><I size={15} /> {CATS[k].label}</Chip>;
          })}
        </div>
        {err.cat && <p role="alert" className="-mt-2 text-[13px] font-semibold text-danger">{err.cat}</p>}
        <Field label="Goal name" maxLength={30} placeholder="e.g. New laptop" value={g.name} error={err.name} onChange={(e) => setG({ ...g, name: e.target.value })} />
        <Field label="Target amount" prefix="₦" inputMode="decimal" placeholder="300,000" value={g.target} error={err.target} onChange={(e) => setG({ ...g, target: cleanAmount(e.target.value) })} />
        <Field label="Target date" type="date" min={ymd(now + DAY)} value={g.date} error={err.date} onChange={(e) => setG({ ...g, date: e.target.value })} />
        <span className="font-display text-sm font-bold">How often will you save?</span>
        <div className="-mt-2 flex gap-2">{(Object.keys(FREQ) as Freq[]).map((k) => <Chip key={k} on={g.freq === k} onClick={() => setG({ ...g, freq: k })}>{FREQ[k].label}</Chip>)}</div>
        <Hint icon={<Zap size={18} />}>{s ? <>Save <b>{naira(s)} {FREQ[g.freq].label.toLowerCase()}</b> to reach {naira(t)} by {fmtDate(fromYmd(g.date))}.</> : "Add a target and date, and we'll suggest how much to save."}</Hint>
        <span className="font-display text-sm font-bold">Access</span>
        <div role="radiogroup" className="-mt-2 flex flex-col gap-2">
          <OptionCard on={g.lock === 'flex'} icon={LockOpen} title="Flexible" sub="Withdraw any time. Any fee is shown before you confirm." onClick={() => setG({ ...g, lock: 'flex' })} />
          <OptionCard on={g.lock === 'locked'} icon={Lock} title="Locked until target date" sub="Helps you resist: no withdrawals before the date." onClick={() => setG({ ...g, lock: 'locked' })} />
        </div>
        <Button type="submit">Review goal</Button>
      </form>
    </Screen>
  );
}

/** Lives in the review sheet: saves the SmartSave rule (fixed amounts on the server, percentages on this device). */
function TurnOnButton({ pocketId, rule }: { pocketId: string; rule: Rule }) {
  const ui = useUi();
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { await saveRule(pocketId, rule); ui.back('pockets'); ui.showToast('SmartSave is on'); }
    catch (x) { ui.showToast((x as Error).message); setBusy(false); }
  };
  return <Button icon={<Zap size={18} />} loading={busy} onClick={() => void save()}>Turn on SmartSave</Button>;
}

export function SmartSave() {
  const S = useApp(), ui = useUi(), now = S.now();
  const p = S.pockets.find((x) => x.id === ui.route.params.id);
  const r0 = p?.rule;
  const [type, setType] = useState<'amount' | 'percent'>(r0?.type ?? (S.prefs.income === 'irregular' || S.prefs.income === 'sales' ? 'percent' : 'amount'));
  const [amount, setAmount] = useState(r0?.type === 'amount' ? String(r0.amount) : p ? String(suggest(p.target, p.saved, p.date, p.freq, now) || '') : '');
  const [freq, setFreq] = useState<Freq>(r0?.type === 'amount' ? r0.freq : p?.freq ?? 'weekly');
  const [start, setStart] = useState(r0?.type === 'amount' ? ymd(r0.next) : ymd(now));
  const [percent, setPercent] = useState(r0?.type === 'percent' ? String(r0.percent) : '10');
  const [source, setSource] = useState<Source>(r0?.source ?? 'bank');
  const [err, setErr] = useState<Record<string, string>>({});
  if (!p) return null;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const E: Record<string, string> = {}, amt = readNum(amount), pc = parseInt(percent, 10);
    if (type === 'amount') { if (amt < MIN) E.amount = `Minimum is ${naira(MIN)}`; else if (amt > MAX) E.amount = 'That is above the limit'; if (!start || fromYmd(start) < sod(now)) E.start = 'Pick today or a later date'; }
    else if (!(pc >= 1 && pc <= 50)) E.percent = 'Choose between 1% and 50%';
    setErr(E); if (Object.keys(E).length) return;
    const rule: Rule = type === 'amount' ? { type, id: r0?.type === 'amount' ? r0.id : '', amount: amt, freq, next: fromYmd(start), source, active: true } : { type, percent: pc, source, active: true };
    ui.openSheet(
      <>
        <h2 className="font-display text-xl font-extrabold">Review SmartSave</h2>
        <Rows rows={[['Pocket', p.name], ['Rule', type === 'amount' ? `${naira(amt)} ${FREQ[freq].label.toLowerCase()}` : `${pc}% of each income you log`], ...(type === 'amount' ? [['First save', fmtDate(fromYmd(start))] as [string, string]] : []), ['Funding', SOURCES[source].label]]} />
        <p className="text-sm text-muted">You'll get a notification each time SmartSave runs. Pause or edit it whenever you like.</p>
        <TurnOnButton pocketId={p.id} rule={rule} />
        <Button variant="secondary" onClick={ui.closeSheet}>Edit</Button>
      </>,
    );
  };
  return (
    <Screen>
      <TopBar title="SmartSave" fallback="pockets" />
      <p className="text-muted">Automatic saving into <b className="text-ink">{p.name}</b>. Pause or edit any time; missing a save never costs anything.</p>
      <div role="radiogroup" className="flex flex-col gap-2">
        <OptionCard on={type === 'amount'} icon={Clock} title="Fixed amount on a schedule" sub="Best for a steady salary." onClick={() => setType('amount')} />
        <OptionCard on={type === 'percent'} icon={Zap} title="Percentage of each income" sub="Best for irregular pay or daily sales. Saves when you log income (₦1,000 or more each time)." onClick={() => setType('percent')} />
      </div>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {type === 'amount' ? (
          <>
            <Field label="Amount each time" prefix="₦" inputMode="decimal" placeholder="1,000" value={amount} error={err.amount} onChange={(e) => setAmount(cleanAmount(e.target.value))} />
            <span className="font-display text-sm font-bold">How often</span>
            <div className="-mt-2 flex gap-2">{(Object.keys(FREQ) as Freq[]).map((k) => <Chip key={k} on={freq === k} onClick={() => setFreq(k)}>{FREQ[k].label}</Chip>)}</div>
            <Field label="Start date" type="date" min={ymd(now)} value={start} error={err.start} onChange={(e) => setStart(e.target.value)} />
          </>
        ) : (
          <>
            <Field label="Percentage to save" prefix="%" inputMode="numeric" maxLength={2} value={percent} error={err.percent} onChange={(e) => setPercent(e.target.value.replace(/\D/g, ''))} />
            <div className="-mt-2 flex gap-2">{[5, 10, 15, 20].map((n) => <Chip key={n} on={percent === String(n)} onClick={() => setPercent(String(n))}>{n}%</Chip>)}</div>
          </>
        )}
        <span className="font-display text-sm font-bold">Funding source</span>
        <div role="radiogroup" className="-mt-2 flex flex-col gap-2">{(Object.keys(SOURCES) as Source[]).map((k) => <OptionCard key={k} on={source === k} icon={SOURCES[k].icon} title={SOURCES[k].label} sub={SOURCES[k].sub} onClick={() => setSource(k)} />)}</div>
        <Button type="submit">Review</Button>
      </form>
    </Screen>
  );
}
