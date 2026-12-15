// PRD Flow 1: Welcome → Create account → Verify → PIN → Preferences → Dashboard.
import { motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { BellRing, Check, Flame, Zap } from 'lucide-react';
import { Button, LinkButton } from '../components/ui/Button';
import { Field } from '../components/ui/Field';
import { Chip, OptionCard } from '../components/ui/Choice';
import { Hint, Screen, Steps, TopBar } from '../components/ui/Layout';
import { ProgressBar } from '../components/ui/Progress';
import { FREQ, INCOME, OTP } from '../lib/constants';
import { firstName, maskPhone } from '../lib/format';
import { useApp } from '../store/app';
import { useUi } from '../store/ui';
import type { Freq, Income } from '../store/types';

export function Wordmark() {
  return <span className="font-display text-xl font-extrabold tracking-tight">xtramonie<span className="text-accent dark:text-primary">.</span></span>;
}

/** The welcome illustration: the app's own cards, floating. */
function HeroArt() {
  const float = (d: number) => ({ y: [0, -6, 0], transition: { duration: 4, repeat: Infinity, ease: 'easeInOut' as const, delay: d } });
  return (
    <div className="relative mx-auto h-[290px] w-full max-w-[340px]" aria-hidden="true">
      <div className="absolute left-1/2 top-6 size-56 -translate-x-1/2 rounded-full bg-accent/70 blur-[2px] dark:bg-primary/25 dark:blur-3xl" />
      <motion.div animate={float(0)} className="hero absolute left-2 right-10 top-6 !gap-1 rounded-[26px] bg-surface-2 p-5 shadow-[0_24px_60px_-20px_rgba(0,0,0,.35)]">
        <span className="text-xs text-muted">Total savings</span>
        <span className="num text-[34px]">₦184,500</span>
        <span className="text-xs font-semibold text-pos">+ ₦12,000 this week</span>
      </motion.div>
      <motion.div animate={float(0.6)} className="card absolute bottom-6 left-10 right-2 !gap-2 p-4 shadow-[0_24px_60px_-20px_rgba(0,0,0,.35)] [background:var(--surface-2)]">
        <div className="flex justify-between font-display text-sm font-bold"><span>New laptop</span><span>62%</span></div>
        <ProgressBar value={62} ticks={false} />
      </motion.div>
      <motion.span animate={float(1.1)} className="absolute right-3 top-0 inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-2 font-display text-xs font-extrabold text-bg dark:bg-primary dark:text-white">
        <Flame size={14} /> 5-week streak
      </motion.span>
    </div>
  );
}

export function Welcome() {
  const go = useUi((s) => s.go), user = useApp((s) => s.user);
  return (
    <Screen>
      <Wordmark />
      <HeroArt />
      <div className="flex flex-col gap-3">
        <h1 className="font-display text-[38px] font-extrabold leading-[1.02] tracking-tight [text-wrap:balance]">Make saving a habit, not a struggle.</h1>
        <p className="text-muted">Save small amounts, set goals and let SmartSave do the remembering, at your own pace.</p>
      </div>
      <ul className="flex flex-col gap-1.5 text-sm font-semibold">
        {['Start from ₦2,000', 'Fits steady or irregular income', 'Fees shown before you confirm'].map((t) => <li key={t} className="flex items-center gap-2"><Check size={16} className="text-pos" />{t}</li>)}
      </ul>
      <div className="mt-auto flex flex-col gap-2.5">
        <Button onClick={() => go('signup')}>Create a free account</Button>
        {user && <Button variant="secondary" onClick={() => go('pin', { mode: 'login' })}>Log in as {firstName(user.name)}</Button>}
        <p className="text-center text-xs text-muted">Demo build · no real money moves · your details stay in this browser</p>
      </div>
    </Screen>
  );
}

const NAME_RE = /^[\p{L}'.-]+( [\p{L}'.-]+)+$/u;
export const validName = (v: string) => NAME_RE.test(v.trim().replace(/\s+/g, ' '));
export const validEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
/** Nigerian mobile: 10 digits after +234 (a leading 0 is dropped). */
export const normPhone = (v: string) => { let d = v.replace(/\D/g, ''); if (d.length === 11 && d[0] === '0') d = d.slice(1); return d; };
export const validPhone = (d: string) => /^[789][01]\d{8}$/.test(d);

export function SignUp() {
  const { go, signup, setSignup, showToast } = useUi();
  const [f, setF] = useState({ name: signup?.name ?? '', email: signup?.email ?? '', phone: signup?.phone ?? '', agree: !!signup });
  const [err, setErr] = useState<Record<string, string>>({});
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const phone = normPhone(f.phone);
    const E: Record<string, string> = {};
    if (!validName(f.name)) E.name = 'Enter your first and last name';
    if (!validEmail(f.email)) E.email = 'Enter a valid email address';
    if (!validPhone(phone)) E.phone = 'Enter a valid Nigerian number, e.g. 803 123 4567';
    if (!f.agree) E.agree = 'Please tick the box to continue';
    setErr(E);
    if (Object.keys(E).length) return;
    setSignup({ name: f.name.trim().replace(/\s+/g, ' '), email: f.email.trim(), phone, pin: '' });
    go('verify'); showToast('Code sent to ' + maskPhone(phone));
  };
  return (
    <Screen>
      <TopBar fallback="welcome" />
      <Steps n={1} />
      <h1 className="font-display text-[28px] font-extrabold tracking-tight">Create your account</h1>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Full name" autoComplete="name" placeholder="e.g. Chidinma Okafor" value={f.name} error={err.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Field label="Email" type="email" autoComplete="email" placeholder="you@example.com" value={f.email} error={err.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <Field label="Phone number" hint="10 digits after +234" prefix="+234" inputMode="tel" autoComplete="tel-national" maxLength={11} placeholder="803 123 4567"
          value={f.phone} error={err.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} />
        <label className="flex items-start gap-3 text-sm text-muted">
          <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]" checked={f.agree} onChange={(e) => setF({ ...f, agree: e.target.checked })} />
          I agree to the terms and understand this is a demo.
        </label>
        {err.agree && <p role="alert" className="-mt-2 text-[13px] font-semibold text-danger">{err.agree}</p>}
        <Button type="submit">Continue</Button>
      </form>
    </Screen>
  );
}

export function Verify() {
  const { go, signup, showToast } = useUi();
  const [code, setCode] = useState(''), [err, setErr] = useState('');
  const check = (c: string) => { if (c !== OTP) { setErr(c.length < 6 ? 'Enter all 6 digits' : 'That code is not right. Check and try again.'); return; } go('pin', { mode: 'new' }); showToast('Number verified'); };
  if (!signup) return null;
  return (
    <Screen>
      <TopBar fallback="signup" />
      <Steps n={2} />
      <h1 className="font-display text-[28px] font-extrabold tracking-tight">Verify your number</h1>
      <p className="text-muted">We sent a 6-digit code to <b className="text-ink">{maskPhone(signup.phone)}</b>.</p>
      <Hint icon={<BellRing size={18} />}>Demo: your code is <b>{OTP}</b></Hint>
      <form noValidate onSubmit={(e) => { e.preventDefault(); check(code); }} className="flex flex-col gap-4">
        <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} aria-label="6-digit code" placeholder="••••••" value={code} autoFocus
          onChange={(e) => { const v = e.target.value.replace(/\D/g, ''); setCode(v); setErr(''); if (v.length === 6) check(v); }}
          className="mx-auto h-[70px] w-full max-w-[300px] rounded-2xl border-[1.5px] border-line bg-surface-2 pl-[14px] text-center font-display text-[32px] font-extrabold tracking-[14px] outline-none focus:border-ink dark:focus:border-primary" />
        {err && <p role="alert" className="text-center text-[13px] font-semibold text-danger">{err}</p>}
        <Button type="submit">Verify</Button>
      </form>
      <LinkButton className="self-center" onClick={() => showToast('Code sent again. Demo code: ' + OTP)}>Didn't get it? Resend code</LinkButton>
    </Screen>
  );
}

export function Prefs() {
  const { route, signup, reset, back, showToast, setUnlocked, setSignup } = useUi();
  const app = useApp();
  const onboarding = !!route.params.onb;
  const [income, setIncome] = useState<Income>(app.prefs.income);
  const [freq, setFreq] = useState<Freq>(app.prefs.freq);
  const done = () => {
    if (onboarding && signup) {
      app.createAccount({ name: signup.name, email: signup.email, phone: signup.phone }, signup.pin, { ...app.prefs, income, freq });
      setSignup(null); setUnlocked(true); reset('home'); showToast('Your account is ready');
    } else { app.setPrefs({ income, freq }); back('profile'); showToast('Preferences saved'); }
  };
  return (
    <Screen>
      <TopBar fallback={onboarding ? 'welcome' : 'profile'} />
      {onboarding && <Steps n={4} />}
      <h1 className="font-display text-[28px] font-extrabold tracking-tight">How do you earn?</h1>
      <p className="-mt-2 text-muted">We use this to suggest a saving rhythm that fits your income.</p>
      <div role="radiogroup" className="flex flex-col gap-2">
        {(Object.keys(INCOME) as Income[]).map((k) => (
          <OptionCard key={k} on={income === k} icon={INCOME[k].icon} title={INCOME[k].label} sub={INCOME[k].sub} onClick={() => { setIncome(k); setFreq(INCOME[k].freq); }} />
        ))}
      </div>
      <h2 className="font-display text-lg font-extrabold">How often would you like to save?</h2>
      <div className="flex flex-wrap gap-2">{(Object.keys(FREQ) as Freq[]).map((k) => <Chip key={k} on={freq === k} onClick={() => setFreq(k)}>{FREQ[k].label}</Chip>)}</div>
      <Hint icon={<Zap size={18} />}>{income === 'irregular' || income === 'sales' ? 'With uneven income, try SmartSave by percentage: it saves a share of each payment you log.' : 'A fixed SmartSave on payday makes saving automatic.'}</Hint>
      <Button className="mt-auto" onClick={done}>{onboarding ? 'Go to my dashboard' : 'Save preferences'}</Button>
    </Screen>
  );
}

export function Processing() {
  const label = String(useUi((s) => s.route.params.label ?? 'Working…'));
  return (
    <Screen center className="gap-5">
      <div className="size-20 animate-spin rounded-full border-[7px] border-track border-t-ink dark:border-t-primary" role="img" aria-label="Working" />
      <h1 className="font-display text-2xl font-extrabold">{label}</h1>
      <p className="text-muted">This takes a moment.</p>
    </Screen>
  );
}
