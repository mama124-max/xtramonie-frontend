// PRD Flow 1: Welcome → Create account → Verify → PIN → Preferences → Dashboard.
import { motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { BellRing, Check, Eye, EyeOff, Flame, Zap } from 'lucide-react';
import { Button, LinkButton } from '../components/ui/Button';
import { Field } from '../components/ui/Field';
import { Chip, OptionCard } from '../components/ui/Choice';
import { Hint, Screen, Steps, TopBar } from '../components/ui/Layout';
import { ProgressBar } from '../components/ui/Progress';
import { FREQ, INCOME } from '../lib/constants';
import { ApiError, token } from '../lib/api';
import { login, register, startSession, sync, verify } from '../store/remote';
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
      <motion.span animate={float(1.1)} className="absolute right-3 top-0 inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-2 font-display text-xs font-extrabold text-bg dark:bg-primary dark:text-on-primary">
        <Flame size={14} /> 5-week streak
      </motion.span>
    </div>
  );
}

export function Welcome() {
  const go = useUi((s) => s.go), user = useApp((s) => s.user);
  const signedIn = !!user && !!token.get();
  return (
    <Screen>
      <Wordmark />
      <HeroArt />
      <div className="flex flex-col gap-3">
        <h1 className="font-display text-[38px] font-extrabold leading-[1.02] tracking-tight [text-wrap:balance]">Make saving a habit, not a struggle.</h1>
        <p className="text-muted">Save small amounts, set goals and let SmartSave do the remembering, at your own pace.</p>
      </div>
      <ul className="flex flex-col gap-1.5 text-sm font-semibold">
        {['Start from ₦1,000', 'Fits steady or irregular income', 'Fees shown before you confirm'].map((t) => <li key={t} className="flex items-center gap-2"><Check size={16} className="text-pos" />{t}</li>)}
      </ul>
      <div className="mt-auto flex flex-col gap-2.5">
        <Button onClick={() => go('signup')}>Create a free account</Button>
        {signedIn
          ? <Button variant="secondary" onClick={() => go('pin', { mode: 'login' })}>Log in as {firstName(user!.name)}</Button>
          : <Button variant="secondary" onClick={() => go('login')}>I already have an account</Button>}
        {signedIn && <LinkButton className="self-center" onClick={() => go('login')}>Use another account</LinkButton>}
        <p className="text-center text-xs text-muted">Test version · payments are simulated, no real money moves</p>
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

/** Show/hide button for password fields. */
function PasswordField({ value, onChange, error, label = 'Password', hint, autoComplete = 'new-password' }:
  { value: string; onChange: (v: string) => void; error?: string; label?: string; hint?: string; autoComplete?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Field label={label} hint={hint} type={show ? 'text' : 'password'} autoComplete={autoComplete} value={value} error={error} onChange={(e) => onChange(e.target.value)} />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-3 top-[38px] grid size-10 place-items-center text-muted">
        {show ? <EyeOff size={20} /> : <Eye size={20} />}
      </button>
    </div>
  );
}

export function SignUp() {
  const { go, signup, setSignup, showToast } = useUi();
  const income = useApp((s) => s.prefs.income);
  const [f, setF] = useState({ name: signup?.name ?? '', email: signup?.email ?? '', phone: signup?.phone ?? '', password: '', agree: !!signup });
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const phone = normPhone(f.phone);
    const E: Record<string, string> = {};
    if (!validName(f.name)) E.name = 'Enter your first and last name';
    if (!validEmail(f.email)) E.email = 'Enter a valid email address';
    if (!validPhone(phone)) E.phone = 'Enter a valid Nigerian number, e.g. 803 123 4567';
    if (f.password.length < 8) E.password = 'Use at least 8 characters';
    if (!f.agree) E.agree = 'Please tick the box to continue';
    setErr(E);
    if (Object.keys(E).length) return;
    const details = { name: f.name.trim().replace(/\s+/g, ' '), email: f.email.trim().toLowerCase(), phone };
    setBusy(true);
    try {
      const devOtp = await register({ ...details, password: f.password }, income);
      setSignup({ ...details, pin: '', devOtp });
      go('verify'); showToast('Code sent to ' + maskPhone(phone));
    } catch (x) {
      const m = x instanceof Error ? x.message : 'Something went wrong. Please try again.';
      setErr(x instanceof ApiError && x.status === 409 ? { email: 'This email or phone number already has an account. Log in instead.' } : { form: m });
    } finally { setBusy(false); }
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
        <PasswordField hint="at least 8 characters" value={f.password} error={err.password} onChange={(v) => setF({ ...f, password: v })} />
        <label className="flex items-start gap-3 text-sm text-muted">
          <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]" checked={f.agree} onChange={(e) => setF({ ...f, agree: e.target.checked })} />
          I agree to the terms and understand this is a test version.
        </label>
        {err.agree && <p role="alert" className="-mt-2 text-[13px] font-semibold text-danger">{err.agree}</p>}
        {err.form && <p role="alert" className="text-[13px] font-semibold text-danger">{err.form}</p>}
        <Button type="submit" loading={busy}>Continue</Button>
      </form>
      <LinkButton className="self-center" onClick={() => go('login')}>I already have an account</LinkButton>
    </Screen>
  );
}

export function Verify() {
  const { go, signup, showToast } = useUi();
  const [code, setCode] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const check = async (c: string) => {
    if (busy) return;
    if (c.length < 6) { setErr('Enter all 6 digits'); return; }
    setBusy(true);
    try { await verify(signup!.email, c); go('pin', { mode: 'new' }); showToast('Number verified'); }
    catch (x) { setErr(x instanceof ApiError && x.status === 400 ? 'That code is wrong or has expired. Check it and try again.' : (x as Error).message); }
    finally { setBusy(false); }
  };
  if (!signup) return null;
  return (
    <Screen>
      <TopBar fallback="signup" />
      <Steps n={2} />
      <h1 className="font-display text-[28px] font-extrabold tracking-tight">Verify your number</h1>
      <p className="text-muted">We sent a 6-digit code to <b className="text-ink">{maskPhone(signup.phone)}</b>. It works for 10 minutes.</p>
      {signup.devOtp && (
        <Hint icon={<BellRing size={18} />}>
          Test version: no SMS is sent yet. Your code is <b>{signup.devOtp}</b>.{' '}
          <button type="button" className="font-bold underline" onClick={() => { setCode(signup.devOtp!); void check(signup.devOtp!); }}>Fill it in</button>
        </Hint>
      )}
      <form noValidate onSubmit={(e) => { e.preventDefault(); void check(code); }} className="flex flex-col gap-4">
        <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} aria-label="6-digit code" placeholder="••••••" value={code} autoFocus
          onChange={(e) => { const v = e.target.value.replace(/\D/g, ''); setCode(v); setErr(''); if (v.length === 6) void check(v); }}
          className="mx-auto h-[70px] w-full max-w-[300px] rounded-2xl border-[1.5px] border-line bg-surface-2 pl-[14px] text-center font-display text-[32px] font-extrabold tracking-[14px] outline-none focus:border-ink dark:focus:border-primary" />
        {err && <p role="alert" className="text-center text-[13px] font-semibold text-danger">{err}</p>}
        <Button type="submit" loading={busy}>Verify</Button>
      </form>
    </Screen>
  );
}

/** Log in with email and password (a new device, a new browser, or after the 8-hour session ends). */
export function Login() {
  const { reset, go, route, setSignup, setUnlocked, showToast } = useUi();
  const app = useApp();
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!validEmail(f.email) || !f.password) { setErr('Enter your email and password'); return; }
    setBusy(true); setErr('');
    try {
      const { user, income } = await login(f.email.trim().toLowerCase(), f.password);
      if (app.user && app.user.email.toLowerCase() === user.email.toLowerCase() && app.pin) {
        // Same person on the same device: keep their PIN and settings.
        await sync();
        setUnlocked(true); reset('home'); showToast('Welcome back, ' + firstName(user.name));
      } else {
        // New device or another account: choose a PIN for this device first.
        setSignup({ ...user, pin: '', relogin: true, income });
        go('pin', { mode: 'new' });
      }
    } catch (x) {
      setErr(x instanceof ApiError && x.status === 401 ? 'That email or password is not right.' : (x as Error).message);
    } finally { setBusy(false); }
  };
  return (
    <Screen>
      <TopBar fallback="welcome" />
      <h1 className="font-display text-[28px] font-extrabold tracking-tight">Log in</h1>
      {route.params.expired && <Hint icon={<BellRing size={18} />}>For your safety you were logged out. Please log in again.</Hint>}
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Email" type="email" autoComplete="email" placeholder="you@example.com" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <PasswordField autoComplete="current-password" value={f.password} onChange={(v) => setF({ ...f, password: v })} />
        {err && <p role="alert" className="text-[13px] font-semibold text-danger">{err}</p>}
        <Button type="submit" loading={busy}>Log in</Button>
      </form>
      <LinkButton className="self-center" onClick={() => go('signup')}>New here? Create an account</LinkButton>
    </Screen>
  );
}

export function Prefs() {
  const { route, signup, reset, back, showToast, setUnlocked, setSignup } = useUi();
  const app = useApp();
  const onboarding = !!route.params.onb;
  const [income, setIncome] = useState<Income>(app.prefs.income);
  const [freq, setFreq] = useState<Freq>(app.prefs.freq);
  const [busy, setBusy] = useState(false);
  const done = async () => {
    if (onboarding && signup) {
      setBusy(true);
      try {
        await startSession({ name: signup.name, email: signup.email, phone: signup.phone }, signup.pin, { ...app.prefs, income, freq });
        setSignup(null); setUnlocked(true); reset('home'); showToast('Your account is ready');
      } catch (x) { showToast((x as Error).message); } finally { setBusy(false); }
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
      <Button className="mt-auto" loading={busy} onClick={() => void done()}>{onboarding ? 'Go to my dashboard' : 'Save preferences'}</Button>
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
