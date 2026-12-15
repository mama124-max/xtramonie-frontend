// One PIN pad for every case: create, confirm, log in, approve a payment, change PIN.
import clsx from 'clsx';
import { motion } from 'motion/react';
import { Delete, Fingerprint, Lock } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { IconButton, LinkButton } from '../components/ui/Button';
import { Button } from '../components/ui/Button';
import { Screen, Steps } from '../components/ui/Layout';
import { firstName, initials } from '../lib/format';
import { useApp } from '../store/app';
import { useUi, type PinMode } from '../store/ui';
import { ChevronLeft } from 'lucide-react';

const COPY: Record<PinMode, [string, string]> = {
  new: ['Create a 4-digit PIN', 'You will use it to log in and approve payments.'],
  confirm: ['Confirm your PIN', 'Enter the same 4 digits again.'],
  login: ['Welcome back', 'Enter your PIN to continue.'],
  auth: ['Approve with your PIN', 'Confirm this action.'],
  old: ['Current PIN', 'Enter your current PIN first.'],
  change: ['New PIN', 'Choose 4 new digits.'],
  change2: ['Confirm new PIN', 'Enter the new PIN again.'],
};
const weak = (c: string) => /^(\d)\1{3}$/.test(c) || ['1234', '4321', '0123', '9876'].includes(c);
let tries = 0, lockUntil = 0;
let changeDraft = '';

export function Pin() {
  const ui = useUi(), app = useApp();
  const mode = (ui.route.params.mode as PinMode) ?? 'login';
  const [buf, setBuf] = useState(''), [err, setErr] = useState(String(ui.route.params.err ?? ''));
  const busy = useRef(false);

  const fail = (msg: string) => { setErr(msg); setBuf(''); try { navigator.vibrate?.(120); } catch { /* not supported */ } };
  const done = useCallback((code: string) => {
    const S = app;
    switch (mode) {
      case 'new':
        if (weak(code)) return fail('Too easy to guess. Try different digits.');
        ui.setSignup({ ...ui.signup!, pin: code }); return ui.go('pin', { mode: 'confirm' });
      case 'confirm':
        if (code !== ui.signup?.pin) return ui.go('pin', { mode: 'new', err: 'The PINs did not match. Try again.' });
        return ui.go('prefs', { onb: true });
      case 'change':
        changeDraft = code; return ui.go('pin', { mode: 'change2' });
      case 'change2':
        if (code !== changeDraft) return ui.go('pin', { mode: 'change', err: 'The PINs did not match. Try again.' });
        S.setPin(code); ui.reset('profile'); return ui.showToast('PIN changed');
      default: {
        if (code !== S.pin) {
          tries++;
          if (tries >= 5) { tries = 0; lockUntil = Date.now() + 30_000; return fail('Too many tries. Wait 30 seconds.'); }
          return fail(`Wrong PIN. ${5 - tries} tries left.`);
        }
        tries = 0;
        if (mode === 'login') {
          ui.setUnlocked(true); const ran = S.processDue(); ui.reset('home');
          if (ran) ui.showToast(`SmartSave ran ${ran} time${ran > 1 ? 's' : ''} while you were away`);
        } else if (mode === 'old') ui.go('pin', { mode: 'change' });
        else { const fn = useUi.getState().pending; useUi.setState({ pending: null }); fn?.(); }
      }
    }
  }, [mode, app, ui]);

  const press = useCallback((k: string) => {
    if (busy.current) return;
    if (Date.now() < lockUntil) { setErr(`Too many tries. Wait ${Math.ceil((lockUntil - Date.now()) / 1000)} seconds.`); return; }
    setErr('');
    const next = k === 'del' ? buf.slice(0, -1) : buf.length < 4 ? buf + k : buf;
    setBuf(next);
    if (next.length === 4 && buf.length === 3) {
      busy.current = true;
      setTimeout(() => { busy.current = false; done(next); }, 160);
    }
  }, [buf, done]);

  const useBiometrics = () => {
    if (busy.current) return;
    if (Date.now() < lockUntil) { setErr(`Too many tries. Wait ${Math.ceil((lockUntil - Date.now()) / 1000)} seconds.`); return; }
    // Demo only: a real app would use WebAuthn or the phone's biometrics.
    busy.current = true;
    setBuf(app.pin);
    setTimeout(() => { busy.current = false; setBuf(''); done(app.pin); }, 160);
  };

  useEffect(() => { setBuf(''); setErr(String(ui.route.params.err ?? '')); }, [mode, ui.route.params.err]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (ui.sheet || e.target instanceof HTMLInputElement) return; if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('del'); };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [press, ui.sheet]);

  const [title, sub] = COPY[mode];
  const why = mode === 'auth' && ui.route.params.why ? String(ui.route.params.why) : sub;
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
  const showBiometrics = (mode === 'login' || mode === 'auth') && (app.prefs.biometrics ?? false);
  return (
    <Screen>
      <div className="flex items-center gap-3">
        <IconButton label="Back" onClick={() => ui.back(mode === 'login' ? 'welcome' : 'home')}><ChevronLeft size={22} /></IconButton>
        {(mode === 'new' || mode === 'confirm') && <Steps n={3} />}
      </div>
      <div className="flex flex-col items-center gap-3 pt-2 text-center">
        <span className="grid size-[72px] place-items-center rounded-full bg-ink font-display text-2xl font-extrabold text-bg dark:bg-primary dark:text-white">
          {mode === 'login' && app.user ? initials(app.user.name) : <Lock size={28} />}
        </span>
        <h1 className="font-display text-[26px] font-extrabold tracking-tight">{mode === 'login' && app.user ? `${title}, ${firstName(app.user.name)}` : title}</h1>
        <p className="text-muted">{why}</p>
        <motion.div key={err} animate={err ? { x: [0, -8, 8, -8, 8, 0] } : {}} transition={{ duration: 0.4 }} className="flex gap-[18px] py-3" aria-label={`${buf.length} of 4 digits entered`}>
          {[0, 1, 2, 3].map((i) => <span key={i} className={clsx('size-4 rounded-full border-2 transition', err ? 'border-danger' : 'border-ink dark:border-primary', i < buf.length && (err ? 'bg-danger' : 'scale-110 bg-ink dark:bg-primary'))} />)}
        </motion.div>
        <p role="alert" className="min-h-5 text-[13px] font-semibold text-danger">{err}</p>
      </div>
      <div className="mt-auto grid grid-cols-3 gap-2.5">
        {keys.map((k, i) => k === '' ? (showBiometrics ? (
          <button key={i} onClick={useBiometrics} aria-label="Use fingerprint or Face ID"
            className="grid h-16 place-items-center rounded-2xl text-muted transition active:scale-95 active:bg-accent active:text-on-accent dark:active:bg-primary dark:active:text-white">
            <Fingerprint size={24} />
          </button>
        ) : <span key={i} />) : (
          <button key={i} onClick={() => press(k)} aria-label={k === 'del' ? 'Delete' : k}
            className={clsx('grid h-16 place-items-center rounded-2xl font-display text-2xl font-bold transition active:scale-95', k === 'del' ? 'text-muted' : 'bg-surface active:bg-accent active:text-on-accent dark:active:bg-primary dark:active:text-white')}>
            {k === 'del' ? <Delete size={24} /> : k}
          </button>
        ))}
      </div>
      {mode === 'login' && <LinkButton className="self-center" onClick={() => ui.openSheet(<ForgotPin />)}>Forgot PIN?</LinkButton>}
    </Screen>
  );
}

function ForgotPin() {
  const wipe = useApp((s) => s.wipe), ui = useUi();
  return (
    <>
      <h2 className="font-display text-xl font-extrabold">Forgot your PIN?</h2>
      <p className="text-muted">This demo has no server, so a forgotten PIN can only be fixed by starting over. That deletes everything saved in this browser.</p>
      <Button variant="danger" onClick={() => { wipe(); ui.setUnlocked(false); ui.reset('welcome'); ui.showToast('All data deleted'); }}>Delete and start over</Button>
      <Button variant="secondary" onClick={ui.closeSheet}>Cancel</Button>
    </>
  );
}
