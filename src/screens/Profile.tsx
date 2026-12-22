// Account, appearance (Clean / Midnight), notifications, log out.
import clsx from 'clsx';
import { Award, Bell, ChevronRight, Fingerprint, HelpCircle, LogOut, Monitor, Moon, Pencil, ShieldCheck, SlidersHorizontal, Star, Sun, Trash2, Zap, PieChart } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';
import { Empty, Screen, TopBar } from '../components/ui/Layout';
import { Switch } from '../components/ui/Choice';
import { dayLabel } from '../components/TxList';
import { INCOME, FREQ } from '../lib/constants';
import { cleanAmount, clock, initials, maskPhone, phoneParts } from '../lib/format';
import { token } from '../lib/api';
import { getProfile, markAllRead, updateProfile } from '../store/remote';
import { useApp } from '../store/app';
import { useUi } from '../store/ui';
import type { Mode, NoteKind } from '../store/types';
import { validName } from './Onboarding';

function Row({ icon, label, sub, onClick, danger }: { icon: ReactNode; label: string; sub?: string; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} className={clsx('flex min-h-14 w-full items-center gap-3.5 border-b border-line px-4 py-3 text-left last:border-0 hover:bg-bg/60', danger && 'text-danger')}>
      <span className={danger ? '' : 'text-muted'}>{icon}</span>
      <span className="flex-1"><span className="block font-semibold">{label}</span>{sub && <small className="block text-xs text-muted">{sub}</small>}</span>
      {!danger && <ChevronRight size={18} className="text-muted" />}
    </button>
  );
}

export function Profile() {
  const S = useApp(), ui = useUi();
  if (!S.user) return null;
  const mode = S.prefs.mode;
  return (
    <section className="flex flex-col gap-5 px-5 pb-8 pt-5">
      <h1 className="font-display text-[30px] font-extrabold tracking-tight">Profile</h1>
      <div className="flex flex-col items-center gap-1.5 text-center">
        <span className="grid size-[88px] place-items-center rounded-full bg-accent font-display text-3xl font-extrabold text-on-accent dark:bg-[#1A4D3A] dark:text-[#D0F4E0]">{initials(S.user.name)}</span>
        <b className="font-display text-xl">{S.user.name}</b>
        <span className="text-sm text-muted">{S.user.email} · {maskPhone(S.user.phone)}</span>
        <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-pos-soft px-2.5 py-1 text-xs font-bold text-pos"><ShieldCheck size={14} /> Verified</span>
      </div>

      <div className="card gap-3 p-4">
        <b className="font-display">Appearance</b>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Appearance">
          {([['system', 'Auto', Monitor], ['light', 'Clean', Sun], ['dark', 'Midnight', Moon]] as [Mode, string, typeof Sun][]).map(([k, l, I]) => (
            <button key={k} role="radio" aria-checked={mode === k} onClick={() => S.setPrefs({ mode: k })}
              className={clsx('flex flex-col items-center gap-1.5 rounded-2xl border-[1.5px] py-3 font-display text-sm font-bold transition', mode === k ? 'border-primary bg-primary text-on-primary' : 'border-line bg-surface-2')}>
              <I size={20} />{l}
            </button>
          ))}
        </div>
        <small className="text-xs text-muted">Clean is the light look, Midnight the dark one. Auto follows your phone.</small>
      </div>

      <div className="card gap-0 overflow-hidden p-0">
        <Row icon={<Pencil size={20} />} label="Personal details" onClick={() => ui.go('editProfile')} />
        <Row icon={<SlidersHorizontal size={20} />} label="Saving preferences" sub={`${INCOME[S.prefs.income].label} · ${FREQ[S.prefs.freq].label}`} onClick={() => ui.go('prefs')} />
        <Row icon={<Award size={20} />} label="Streaks and badges" sub={`${S.badges.length} earned`} onClick={() => ui.go('rewards')} />
        <Row icon={<ShieldCheck size={20} />} label="Change PIN" onClick={() => ui.go('pin', { mode: 'old' })} />
        <div className="flex min-h-14 w-full items-center gap-3.5 border-b border-line px-4 py-3 last:border-0">
          <span className="text-muted"><Fingerprint size={20} /></span>
          <span className="flex-1"><span className="block font-semibold">Use fingerprint or Face ID</span></span>
          <Switch
            on={S.prefs.biometrics ?? false}
            onChange={() => S.setPrefs({ biometrics: !(S.prefs.biometrics ?? false) })}
            label="Use fingerprint or Face ID"
          />
        </div>
        <Row icon={<Bell size={20} />} label="Notifications" onClick={() => ui.go('notes')} />
        <Row icon={<HelpCircle size={20} />} label="Fees and withdrawal rules" onClick={() => ui.openSheet(<Help />)} />
      </div>
      <div className="card gap-0 overflow-hidden p-0">
        <Row icon={<LogOut size={20} />} label="Log out" onClick={() => { token.clear(); ui.setUnlocked(false); ui.reset('welcome'); ui.showToast('Logged out'); }} />
        <Row danger icon={<Trash2 size={20} />} label="Remove from this device" onClick={() => ui.openSheet(<DeleteAll />)} />
      </div>
      <p className="text-center text-xs text-muted">Xtramonie test version · Payments are simulated. Real deposits need a licensed custody and payments partner first.</p>
    </section>
  );
}

function Help() {
  const close = useUi((s) => s.closeSheet);
  const items = [['Saving', 'Always free. Save any amount from ₦1,000.'], ['Flexible pockets', 'Withdraw any time, instantly. Any fee is shown before you confirm.'], ['Locked pockets', 'No withdrawals until the goal date. After the date, withdraw as usual.'], ['SmartSave and round-ups', 'Pause, edit or stop whenever you like. Missing a save never costs anything. Round-ups collect your spare change and save it once it reaches ₦1,000.'], ['Is this real money?', 'No. Payments are simulated in this test version; real deposits need a licensed custody and payments partner.']];
  return (<><h2 className="font-display text-xl font-extrabold">Fees and withdrawal rules</h2>{items.map(([q, a]) => <div key={q}><b className="font-display">{q}</b><p className="text-sm text-muted">{a}</p></div>)}<Button onClick={close}>Got it</Button></>);
}

function DeleteAll() {
  const wipe = useApp((s) => s.wipe), ui = useUi();
  return (
    <>
      <h2 className="font-display text-xl font-extrabold">Remove from this device?</h2>
      <p className="text-muted">This logs you out and clears this browser (your PIN, income and spending notes). Your account and savings stay safe on the server: log in again any time.</p>
      <Button variant="danger" onClick={() => { token.clear(); wipe(); ui.setUnlocked(false); ui.reset('welcome'); ui.showToast('Removed from this device'); }}>Remove</Button>
      <Button variant="secondary" onClick={ui.closeSheet}>Cancel</Button>
    </>
  );
}

export function EditProfile() {
  const S = useApp(), ui = useUi();
  const phone = phoneParts(S.user?.phone ?? '');
  const [name, setName] = useState(S.user?.name ?? '');
  const [monthly, setMonthly] = useState('');            // naira, as typed; empty = not set
  const [loaded, setLoaded] = useState(false), [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Record<string, string>>({});
  // Fetch the saved settings from the server (name and monthly income live there).
  useEffect(() => {
    let alive = true;
    getProfile()
      .then((p) => { if (alive) { setName(p.name); setMonthly(p.monthlyIncome == null ? '' : String(p.monthlyIncome)); } })
      .catch(() => { /* keep what the app already has */ })
      .finally(() => { if (alive) setLoaded(true); });
    return () => { alive = false; };
  }, []);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !S.user) return;
    const E: Record<string, string> = {};
    if (!validName(name)) E.name = 'Enter your first and last name';
    const income = monthly.trim() === '' ? null : Number(cleanAmount(monthly));
    if (income !== null && !(income > 0)) E.monthly = 'Enter an amount above zero, or leave it empty';
    setErr(E); if (Object.keys(E).length) return;
    const clean = name.trim().replace(/\s+/g, ' ');
    setBusy(true);
    try {
      await updateProfile({ name: clean, monthlyIncome: income });
      S.updateUser({ ...S.user, name: clean });
      ui.back('profile'); ui.showToast('Details saved');
    } catch (x) { setErr({ form: (x as Error).message }); } finally { setBusy(false); }
  };
  return (
    <Screen>
      <TopBar title="Personal details" fallback="profile" />
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Full name" autoComplete="name" value={name} error={err.name} disabled={!loaded} onChange={(e) => setName(e.target.value)} />
        <Field label="Email" type="email" value={S.user?.email ?? ''} disabled readOnly className="opacity-70" />
        <Field label="Phone number" prefix={phone.country.dialCode} value={phone.digits} disabled readOnly className="opacity-70" />
        <p className="-mt-2 text-xs text-muted">Email and phone number can't be changed here, because changing them needs a new verification.</p>
        <Field label="Monthly income" hint="optional" prefix="₦" inputMode="decimal" placeholder="e.g. 150000" value={monthly} error={err.monthly} disabled={!loaded}
          onChange={(e) => setMonthly(cleanAmount(e.target.value))} />
        <p className="-mt-2 text-xs text-muted">Used to compare your saving with people like you.</p>
        {err.form && <p role="alert" className="text-[13px] font-semibold text-danger">{err.form}</p>}
        <Button type="submit" loading={busy} disabled={!loaded}>Save changes</Button>
      </form>
    </Screen>
  );
}

const NOTE_ICON: Record<NoteKind, [typeof Star, string]> = { win: [Star, 'bg-accent text-on-accent dark:bg-primary/20 dark:text-accent'], smart: [Zap, 'bg-pos-soft text-pos'], alert: [PieChart, 'bg-warn-soft text-warn'], info: [Bell, 'bg-surface text-muted'] };

export function Notes() {
  const S = useApp(), now = S.now();
  useEffect(() => { markAllRead().catch(() => { /* try again next time */ }); }, []);
  return (
    <Screen>
      <TopBar title="Notifications" />
      {S.notes.length ? (
        <div>{S.notes.map((n) => { const [I, c] = NOTE_ICON[n.kind]; return (
          <div key={n.id} className="flex gap-3 border-b border-line py-3 last:border-0">
            <span className={'grid size-10 shrink-0 place-items-center rounded-full ' + c}><I size={18} /></span>
            <span className="flex flex-col"><span className="text-[15px] font-medium">{n.text}</span><small className="text-xs text-muted">{dayLabel(n.ts, now)} · {clock(n.ts)}</small></span>
          </div>); })}</div>
      ) : <Empty>You are all caught up.</Empty>}
    </Screen>
  );
}
