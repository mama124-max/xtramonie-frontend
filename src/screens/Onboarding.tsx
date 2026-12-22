// PRD Flow 1: Welcome → Create account → Verify → PIN → Preferences → Dashboard.
import { motion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import { BellRing, Check, ChevronDown, Eye, EyeOff, Flame, Search, Zap } from 'lucide-react';
import { isPossiblePhoneNumber } from 'libphonenumber-js/min';
import { Button, LinkButton } from '../components/ui/Button';
import { Field } from '../components/ui/Field';
import { Chip, OptionCard } from '../components/ui/Choice';
import { Hint, Screen, Steps, TopBar } from '../components/ui/Layout';
import { ProgressBar } from '../components/ui/Progress';
import { FREQ, INCOME } from '../lib/constants';
import { ApiError, token } from '../lib/api';
import { forgotPassword, login, register, resendOtp, resetPassword, startSession, sync, updateProfile, verify } from '../store/remote';
import { Logo } from '../components/Logo';
import { DEFAULT_PHONE_COUNTRY, firstName, maskPhone, PHONE_COUNTRIES, phoneParts, type PhoneCountry } from '../lib/format';
import { useApp } from '../store/app';
import { useUi } from '../store/ui';
import type { Freq, Income } from '../store/types';

export function Wordmark() {
  return <span className="font-display text-xl font-extrabold tracking-tight">xtramonie<span className="text-accent dark:text-primary">.</span></span>;
}

/** Counts down from `from` seconds to 0. Call the second value to start it again (used by "Send again" buttons). */
function useCountdown(from: number) {
  const [left, setLeft] = useState(from);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return [left, () => setLeft(from)] as const;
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
      <Logo className="-mb-3 h-[clamp(96px,20dvh,150px)] w-full rounded-3xl" />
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
/** Remove formatting and the trunk zero used in local phone numbers. */
export const normPhone = (v: string, country: PhoneCountry = DEFAULT_PHONE_COUNTRY) => {
  let d = v.replace(/\D/g, '');
  if (country.code === 'NG' && d[0] === '0') d = d.slice(1);
  return d;
};
export const validPhone = (d: string, country: PhoneCountry = DEFAULT_PHONE_COUNTRY) => {
  const totalDigits = country.dialCode.slice(1).length + d.length;
  return totalDigits >= 10 && totalDigits <= 15 && isPossiblePhoneNumber(d, country.code);
};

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

function CountryPicker({ selectedCode, onSelect }: { selectedCode: string; onSelect: (country: PhoneCountry) => void }) {
  const [query, setQuery] = useState('');
  const normalizedQuery = query.trim().toLocaleLowerCase('en');
  const filtered = PHONE_COUNTRIES.filter((country) =>
    country.name.toLocaleLowerCase('en').includes(normalizedQuery) ||
    country.dialCode.includes(query.trim().replace(/\s/g, '')),
  );
  const groups = new Map<string, PhoneCountry[]>();
  for (const country of filtered) {
    const letter = country.name.normalize('NFD').replace(/\p{Diacritic}/gu, '').charAt(0).toLocaleUpperCase('en');
    const countries = groups.get(letter) ?? [];
    countries.push(country);
    groups.set(letter, countries);
  }

  return (
    <div className="flex min-h-0 flex-col gap-4">
      <h2 className="font-display text-xl font-extrabold">Select country</h2>
      <label className="flex h-14 shrink-0 items-center gap-2 rounded-2xl border-[1.5px] border-line bg-surface-2 px-4 transition focus-within:border-ink dark:focus-within:border-primary">
        <Search size={20} className="shrink-0 text-muted" aria-hidden="true" />
        <input
          type="search"
          autoComplete="off"
          placeholder="Search countries or codes"
          aria-label="Search countries or dial codes"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent text-base outline-none"
        />
      </label>
      <div aria-label="Countries" role="group" className="h-[55dvh] min-h-[120px] flex-1 overflow-y-auto overscroll-contain">
        {Array.from(groups, ([letter, countries]) => (
          <section key={letter}>
            <h3 className="sticky top-0 z-10 bg-bg py-1 text-xs font-bold uppercase tracking-wider text-muted">{letter}</h3>
            {countries.map((country) => (
              <button
                key={country.code}
                type="button"
                aria-pressed={country.code === selectedCode}
                onClick={() => onSelect(country)}
                className="flex min-h-12 w-full items-center gap-3 border-b border-line px-1 py-3 text-left text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink"
              >
                <span className="min-w-0 flex-1 truncate font-medium">{country.name}</span>
                <span className="flex shrink-0 items-center gap-2 text-muted">
                  {country.dialCode}
                  {country.code === selectedCode && <Check size={18} className="text-ink dark:text-primary" aria-label="Selected" />}
                </span>
              </button>
            ))}
          </section>
        ))}
        {filtered.length === 0 && <p className="py-5 text-center text-sm text-muted">No countries found</p>}
      </div>
    </div>
  );
}

export function SignUp() {
  const { go, signup, setSignup, showToast, openSheet, closeSheet } = useUi();
  const income = useApp((s) => s.prefs.income);
  const savedPhone = signup?.phone ?? '';
  const savedParts = phoneParts(savedPhone);
  const [country, setCountry] = useState<PhoneCountry>(savedParts.country);
  const [f, setF] = useState({ name: signup?.name ?? '', email: signup?.email ?? '', phone: savedPhone ? savedParts.digits : '', password: '', agree: !!signup });
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false), [exists, setExists] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setExists(false);
    const digits = normPhone(f.phone, country);
    const E: Record<string, string> = {};
    if (!validName(f.name)) E.name = 'Enter your first and last name';
    if (!validEmail(f.email)) E.email = 'Enter a valid email address';
    if (!validPhone(digits, country)) E.phone = `Enter a valid number for ${country.name}`;
    if (f.password.length < 8) E.password = 'Use at least 8 characters';
    if (!f.agree) E.agree = 'Please tick the box to continue';
    setErr(E);
    if (Object.keys(E).length) return;
    const phone = country.dialCode + digits;
    const details = { name: f.name.trim().replace(/\s+/g, ' '), email: f.email.trim().toLowerCase(), phone };
    setBusy(true);
    try {
      const devOtp = await register({ ...details, password: f.password }, income);
      setSignup({ ...details, pin: '', devOtp });
      go('verify'); showToast('Code sent to ' + maskPhone(phone));
    } catch (x) {
      const m = x instanceof Error ? x.message : 'Something went wrong. Please try again.';
      if (x instanceof ApiError && x.status === 409) setExists(true);
      setErr(x instanceof ApiError && x.status === 409 ? { email: 'This email or phone number already has an account. Log in instead.' } : { form: m });
    } finally { setBusy(false); }
  };
  /** The account may exist but never got verified: send a new code and go to the code screen. */
  const sendNewCode = async () => {
    if (busy) return;
    const email = f.email.trim().toLowerCase(), phone = country.dialCode + normPhone(f.phone, country);
    setBusy(true);
    try {
      const devOtp = await resendOtp(email);
      setSignup({ name: f.name.trim().replace(/\s+/g, ' '), email, phone, pin: '', devOtp });
      go('verify'); showToast('If this account is waiting for a code, a new one was sent');
    } catch (x) { setErr({ form: (x as Error).message }); } finally { setBusy(false); }
  };
  return (
    <Screen>
      <TopBar fallback="welcome" />
      <Steps n={1} />
      <Logo className="mx-auto mb-4 h-10 w-auto" />
      <h1 className="font-display text-[28px] font-extrabold tracking-tight">Create your account</h1>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Full name" autoComplete="name" placeholder="e.g. Chidinma Okafor" value={f.name} error={err.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Field label="Email" type="email" autoComplete="email" placeholder="you@example.com" value={f.email} error={err.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <div className="flex flex-col gap-2">
          <label id="country-label" className="font-display text-sm font-bold">Country</label>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-labelledby="country-label country-value"
            onClick={() => openSheet(
              <CountryPicker
                selectedCode={country.code}
                onSelect={(selected) => { setCountry(selected); setErr({}); closeSheet(); }}
              />,
            )}
            className="flex h-14 w-full items-center gap-2 rounded-2xl border-[1.5px] border-line bg-surface-2 px-4 text-left transition focus-visible:border-ink dark:focus-visible:border-primary"
          >
            <span id="country-value" className="min-w-0 flex-1 truncate font-medium">{country.name} <span className="text-muted">{country.dialCode}</span></span>
            <ChevronDown size={20} className="shrink-0 text-muted" aria-hidden="true" />
          </button>
        </div>
        <Field label="Phone number" prefix={country.dialCode} inputMode="tel" autoComplete="tel-national" placeholder="Enter your number"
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
      {exists && <LinkButton className="self-center text-center" onClick={() => void sendNewCode()}>Signed up before but never entered the code? Send me a new code</LinkButton>}
      <LinkButton className="self-center" onClick={() => go('login')}>I already have an account</LinkButton>
    </Screen>
  );
}

export function Verify() {
  const { go, signup, showToast, setSignup } = useUi();
  const [code, setCode] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const [wait, restartWait] = useCountdown(60); // the server allows a new code once a minute
  const resend = async () => {
    if (wait > 0 || busy || !signup) return;
    setBusy(true); setErr('');
    try { const devOtp = await resendOtp(signup.email); setSignup({ ...signup, devOtp }); setCode(''); showToast('A new code was sent'); }
    catch (x) { setErr((x as Error).message); }
    finally { setBusy(false); restartWait(); }
  };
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
      <Logo className="mx-auto mb-4 h-10 w-auto" />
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
      <p className="text-center text-sm text-muted">
        Didn't get a code?{' '}
        <button type="button" disabled={wait > 0 || busy} onClick={() => void resend()}
          className="min-h-11 font-bold text-ink underline disabled:no-underline disabled:opacity-60 dark:text-accent">
          {wait > 0 ? `Send again in ${wait}s` : 'Send a new code'}
        </button>
      </p>
    </Screen>
  );
}

/** Log in with email and password (a new device, a new browser, or after the 8-hour session ends). */
export function Login() {
  const { reset, go, route, setSignup, setUnlocked, showToast } = useUi();
  const app = useApp();
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [unverified, setUnverified] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setUnverified(false);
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
      if (x instanceof ApiError && x.status === 403) setUnverified(true);
      setErr(x instanceof ApiError && x.status === 401 ? 'That email or password is not right.' : (x as Error).message);
    } finally { setBusy(false); }
  };
  /** The account exists but was never verified: send a new code and go to the code screen. */
  const verifyNow = async () => {
    if (busy) return;
    const email = f.email.trim().toLowerCase();
    setBusy(true);
    try {
      const devOtp = await resendOtp(email);
      setSignup({ name: '', email, phone: '', pin: '', devOtp });
      go('verify'); showToast('A new code was sent');
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <Screen>
      <TopBar fallback="welcome" />
      <Logo className="h-24 w-full max-w-[240px] self-center rounded-3xl" />
      <h1 className="font-display text-[28px] font-extrabold tracking-tight">Log in</h1>
      {route.params.expired && <Hint icon={<BellRing size={18} />}>For your safety you were logged out. Please log in again.</Hint>}
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Email" type="email" autoComplete="email" placeholder="you@example.com" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <PasswordField autoComplete="current-password" value={f.password} onChange={(v) => setF({ ...f, password: v })} />
        {err && <p role="alert" className="text-[13px] font-semibold text-danger">{err}</p>}
        <Button type="submit" loading={busy}>Log in</Button>
      </form>
      {unverified && <LinkButton className="self-center text-center" onClick={() => void verifyNow()}>Send me a new verification code</LinkButton>}
      <LinkButton className="self-center" onClick={() => go('forgot', { email: f.email.trim() })}>Forgot password?</LinkButton>
      <LinkButton className="self-center" onClick={() => go('signup')}>New here? Create an account</LinkButton>
    </Screen>
  );
}

/** Forgot password, step 1: type your email; the server sends a reset code. */
export function ForgotPassword() {
  const { go, route, showToast } = useUi();
  const [email, setEmail] = useState(String(route.params.email ?? ''));
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!validEmail(email)) { setErr('Enter the email you signed up with'); return; }
    setBusy(true); setErr('');
    try {
      const addr = email.trim().toLowerCase();
      const devOtp = await forgotPassword(addr);
      go('reset', { email: addr, devOtp: devOtp || undefined });
      showToast('If this email has an account, a reset code was sent');
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <Screen>
      <TopBar fallback="login" />
      <h1 className="font-display text-[28px] font-extrabold tracking-tight">Forgot your password?</h1>
      <p className="-mt-2 text-muted">Enter your email and we will send you a code to choose a new password.</p>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => { setEmail(e.target.value); setErr(''); }} />
        {err && <p role="alert" className="text-[13px] font-semibold text-danger">{err}</p>}
        <Button type="submit" loading={busy}>Send reset code</Button>
      </form>
    </Screen>
  );
}

/** Forgot password, step 2: the 6-digit code and a new password. Then back to Log in. */
export function ResetPassword() {
  const { reset: goReset, route, showToast } = useUi();
  const email = String(route.params.email ?? '');
  const [devOtp, setDevOtp] = useState(String(route.params.devOtp ?? ''));
  const [f, setF] = useState({ code: '', password: '' });
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const [wait, restartWait] = useCountdown(60); // asking again within a minute sends no new code
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (f.code.length < 6) { setErr('Enter all 6 digits of the code'); return; }
    if (f.password.length < 8) { setErr('Use at least 8 characters for the new password'); return; }
    setBusy(true); setErr('');
    try {
      await resetPassword(email, f.code, f.password);
      goReset('login'); showToast('Password updated. Please log in with your new password.');
    } catch (x) {
      setErr(x instanceof ApiError && x.status === 400 ? 'That code is wrong or has expired. Check it, or ask for a new one.' : (x as Error).message);
    } finally { setBusy(false); }
  };
  const again = async () => {
    if (wait > 0 || busy) return;
    setBusy(true); setErr('');
    try { setDevOtp(await forgotPassword(email)); showToast('If a new code was due, it was sent. Your earlier code still works for 10 minutes.'); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); restartWait(); }
  };
  if (!email) return null;
  return (
    <Screen>
      <TopBar fallback="forgot" />
      <h1 className="font-display text-[28px] font-extrabold tracking-tight">Choose a new password</h1>
      <p className="-mt-2 text-muted">Enter the 6-digit code sent to <b className="text-ink [overflow-wrap:anywhere]">{email}</b>. It works for 10 minutes.</p>
      {devOtp && (
        <Hint icon={<BellRing size={18} />}>
          Test version: no email is sent yet. Your code is <b>{devOtp}</b>.{' '}
          <button type="button" className="font-bold underline" onClick={() => setF({ ...f, code: devOtp })}>Fill it in</button>
        </Hint>
      )}
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" value={f.code}
          onChange={(e) => { setF({ ...f, code: e.target.value.replace(/\D/g, '') }); setErr(''); }} />
        <PasswordField label="New password" hint="at least 8 characters" value={f.password} onChange={(v) => { setF({ ...f, password: v }); setErr(''); }} />
        {err && <p role="alert" className="text-[13px] font-semibold text-danger">{err}</p>}
        <Button type="submit" loading={busy}>Update password</Button>
      </form>
      <p className="text-center text-sm text-muted">
        Didn't get a code?{' '}
        <button type="button" disabled={wait > 0 || busy} onClick={() => void again()}
          className="min-h-11 font-bold text-ink underline disabled:no-underline disabled:opacity-60 dark:text-accent">
          {wait > 0 ? `Send again in ${wait}s` : 'Send a new code'}
        </button>
      </p>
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
    } else {
      setBusy(true);
      try {
        if (income !== app.prefs.income) await updateProfile({ income }); // the server keeps the income pattern too
        app.setPrefs({ income, freq }); back('profile'); showToast('Preferences saved');
      } catch (x) { showToast((x as Error).message); } finally { setBusy(false); }
    }
  };
  return (
    <Screen>
      <TopBar fallback={onboarding ? 'welcome' : 'profile'} />
      {onboarding && <Steps n={4} />}
      <Logo className="mx-auto mb-4 h-10 w-auto" />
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
