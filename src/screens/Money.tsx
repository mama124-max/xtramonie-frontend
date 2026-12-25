// PRD Flow 3 (contribution) and Flow 5 (withdraw), plus income, spending, receipts and history.
import clsx from 'clsx';
import { motion } from 'motion/react';
import { Check, Copy, Lock, LockOpen, Repeat, Search, X, Zap } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '../components/ui/Button';
import { AmountInput, Field } from '../components/ui/Field';
import { Chip, OptionCard } from '../components/ui/Choice';
import { Card, Empty, Hint, Rows, Screen, Steps, TopBar } from '../components/ui/Layout';
import { TxList } from '../components/TxList';
import { FIRST_MIN, MAX, MIN, SOURCES, SPEND } from '../lib/constants';
import { naira, readNum } from '../lib/format';
import { isDeposit, pct, rulesText, suggest } from '../lib/savings';
import { newKey } from '../lib/api';
import { deposit, depositRoundup, getPhoneNumber, logIncome, reviewDeposit, reviewWithdrawal, sync, withdraw, type DepositPayment, type Preview, type WithdrawalBank } from '../store/remote';
import { useApp } from '../store/app';
import { useUi } from '../store/ui';
import type { Source, SpendCat, TxKind } from '../store/types';

const quick = (list: number[], set: (v: string) => void, sug = 0) => (
  <div className="no-scrollbar -mx-5 flex justify-center gap-2 overflow-x-auto px-5">
    {list.map((a) => <Chip key={a} onClick={() => set(String(a))}>{a === sug ? 'Suggested ' : ''}{naira(a)}</Chip>)}
  </div>
);

const BANK_OPTIONS = [
  'Access Bank', 'Citibank Nigeria', 'Ecobank Nigeria', 'Fidelity Bank', 'First Bank of Nigeria',
  'First City Monument Bank', 'Guaranty Trust Bank', 'Jaiz Bank', 'Keystone Bank', 'Moniepoint',
  'OPay', 'PalmPay', 'Polaris Bank', 'PremiumTrust Bank', 'Providus Bank', 'Stanbic IBTC Bank',
  'Standard Chartered Bank', 'Sterling Bank', 'SunTrust Bank', 'TAJBank', 'Union Bank of Nigeria',
  'United Bank for Africa', 'Unity Bank', 'Wema Bank', 'Zenith Bank',
];
const WALLET_BANKS = ['opay', 'moniepoint', 'palmpay'];

function validCardNumber(value: string) {
  const digits = value.replace(/\s/g, '');
  if (!/^\d{13,19}$/.test(digits)) return false;
  let sum = 0, double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = Number(digits[i]);
    if (double) { digit *= 2; if (digit > 9) digit -= 9; }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

function validExpiry(value: string) {
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(value);
  if (!match) return false;
  const endOfMonth = new Date(2000 + Number(match[2]), Number(match[1]), 0, 23, 59, 59);
  return endOfMonth >= new Date();
}

export function Save() {
  const S = useApp(), ui = useUi(), now = S.now();
  const first = S.pockets.find((p) => p.cat !== 'flex') ?? S.pockets[0];
  const [pid, setPid] = useState(String(ui.route.params.pocket ?? first?.id));
  const [amt, setAmt] = useState(String(ui.route.params.amt ?? '')), [src, setSrc] = useState<Source>('bank'), [err, setErr] = useState('');
  const [busy, setBusy] = useState(false), [key, setKey] = useState(() => newKey());
  const [bankName, setBankName] = useState(''), [bankAccountNumber, setBankAccountNumber] = useState(''), [bankAccountName, setBankAccountName] = useState('');
  const [cardholderName, setCardholderName] = useState(''), [cardNumber, setCardNumber] = useState(''), [expiry, setExpiry] = useState(''), [cvv, setCvv] = useState('');
  const [walletProvider, setWalletProvider] = useState(''), [walletPhone, setWalletPhone] = useState('');
  const [confirming, setConfirming] = useState(false);
  const p = S.pockets.find((x) => x.id === pid) ?? first;
  if (!p) return null;
  const sug = p.target ? suggest(p.target, p.saved, p.date, p.freq, now) : 0;
  const list = [2000, 5000, 10000]; if (sug && !list.includes(sug)) list.unshift(sug);
  const min = S.firstDone ? MIN : FIRST_MIN;
  const updateKey = () => setKey(newKey());
  const changeAmount = (value: string) => { setAmt(value); setErr(''); updateKey(); };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const v = readNum(amt);
    let payment: DepositPayment;
    let E = !(v > 0) ? 'Enter an amount' : v < min ? 'The minimum is ' + naira(min) : v > MAX ? `The most at once is ${naira(MAX)}` : '';
    if (src === 'bank') {
      payment = { method: 'bank_transfer', bankName: bankName.trim(), accountNumber: bankAccountNumber, accountName: bankAccountName.trim() };
      if (!E && !payment.bankName) E = 'Enter your bank name';
      else if (!E && !/^\d{10}$/.test(payment.accountNumber)) E = 'Enter a valid 10-digit account number';
      else if (!E && !/^[\p{L} .'-]+$/u.test(payment.accountName)) E = 'Enter a valid account name';
    } else if (src === 'card') {
      payment = { method: 'card', cardholderName: cardholderName.trim(), cardNumber, expiry, cvv };
      if (!E && !payment.cardholderName) E = 'Enter the cardholder name';
      else if (!E && !validCardNumber(payment.cardNumber)) E = 'Enter a valid card number';
      else if (!E && !validExpiry(payment.expiry)) E = 'Enter a valid future expiry date (MM/YY)';
      else if (!E && !/^\d{3,4}$/.test(payment.cvv)) E = 'Enter a 3 or 4-digit CVV';
    } else {
      payment = { method: 'wallet', walletProvider: walletProvider.trim(), phone: walletPhone.trim() };
      if (!E && !payment.walletProvider) E = 'Choose a wallet provider';
      else if (!E && !/^(?:0\d{10}|\+234\d{10})$/.test(payment.phone)) E = 'Enter the 11-digit wallet phone number';
    }
    setErr(E);
    if (E || busy || confirming) return;
    const after = p.target ? Math.min(100, Math.floor(((p.saved + v) / p.target) * 100)) : null;
    const actionKey = key;
    setBusy(true);
    try {
      const review = await reviewDeposit(p.id, v, payment);
      const paymentRows: [string, string][] = review.payment.method === 'bank_transfer'
        ? [['Bank', review.payment.bankName ?? ''], ['Account number', review.payment.accountNumber ?? ''], ['Account name', review.payment.accountName ?? '']]
        : review.payment.method === 'card'
          ? [['Payment', review.payment.label ?? `${review.payment.brand ?? 'Card'} ending ${review.payment.last4 ?? ''}`], ...(review.payment.expiry ? [['Expiry', review.payment.expiry] as [string, string]] : [])]
          : [['Payment', review.payment.label ?? review.payment.walletProvider ?? 'Wallet'], ['Phone', review.payment.phone ?? '']];
      ui.openSheet(
        <>
          <h2 className="font-display text-xl font-extrabold">Confirm deposit</h2>
          <Rows rows={[
            ['Pocket', review.pocket.name],
            ['Amount', naira(review.amount)],
            ...paymentRows,
            ...(after !== null ? [['Progress', `${pct(p)}% → ${after}%`] as [string, string]] : []),
          ]} />
          <div className="flex items-baseline justify-between"><b className="font-display">Total</b><span className="num text-3xl">{naira(review.amount)}</span></div>
          <Button icon={<Check size={18} />} loading={confirming} onClick={async () => {
            if (confirming) return;
            setConfirming(true);
            try {
              const id = await deposit(p.id, review.amount, payment, actionKey);
              setBankName(''); setBankAccountNumber(''); setBankAccountName('');
              setCardholderName(''); setCardNumber(''); setExpiry(''); setCvv('');
              setWalletProvider(''); setWalletPhone('');
              ui.reset('home');
              ui.go('receipt', { id, fresh: true, msg: 'Payment verified', sub: `${naira(review.amount)} added to ${review.pocket.name}` });
            } catch (x) {
              setConfirming(false);
              ui.showToast((x as Error).message);
            }
          }}>Confirm and save</Button>
          <Button variant="secondary" disabled={confirming} onClick={ui.closeSheet}>Edit details</Button>
        </>,
      );
    } catch (x) { setErr((x as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <Screen>
      <TopBar title="Save money" />
      <span className="font-display text-sm font-bold">Into which pocket?</span>
      <div className="no-scrollbar -mx-5 -mt-3 flex gap-2 overflow-x-auto px-5">{S.pockets.map((x) => <Chip key={x.id} on={x.id === p.id} onClick={() => { setPid(x.id); updateKey(); }}>{x.name}{x.target ? ` · ${pct(x)}%` : ''}</Chip>)}</div>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <AmountInput value={amt} onChange={changeAmount} error={err} />
        <p className="-mt-3 text-center text-xs text-muted">{`Minimum ${naira(min)}`}</p>
        {quick(list, changeAmount, sug)}
        <span className="font-display text-sm font-bold">Pay with</span>
        <div role="radiogroup" className="-mt-2 flex flex-col gap-2">{(Object.keys(SOURCES) as Source[]).map((k) => <OptionCard key={k} on={src === k} icon={SOURCES[k].icon} title={SOURCES[k].label} sub={SOURCES[k].sub} onClick={() => { setSrc(k); setErr(''); updateKey(); }} />)}</div>
        {src === 'bank' && <>
          <Field label="Bank name" autoComplete="off" placeholder="e.g. Access Bank" value={bankName} onChange={(e) => { setBankName(e.target.value); setErr(''); updateKey(); }} />
          <Field label="Account number" inputMode="numeric" autoComplete="off" maxLength={10} placeholder="10-digit account number" value={bankAccountNumber} onChange={(e) => { setBankAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 10)); setErr(''); updateKey(); }} />
          <Field label="Account name" autoComplete="name" placeholder="Name on the account" value={bankAccountName} onChange={(e) => { setBankAccountName(e.target.value); setErr(''); updateKey(); }} />
        </>}
        {src === 'card' && <>
          <Field label="Cardholder name" autoComplete="cc-name" placeholder="Name on the card" value={cardholderName} onChange={(e) => { setCardholderName(e.target.value); setErr(''); updateKey(); }} />
          <Field label="Card number" inputMode="numeric" autoComplete="cc-number" maxLength={23} placeholder="13 to 19 digits" value={cardNumber} onChange={(e) => { setCardNumber(e.target.value.replace(/[^\d ]/g, '')); setErr(''); updateKey(); }} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Expiry (MM/YY)" autoComplete="cc-exp" placeholder="MM/YY" maxLength={5} value={expiry} onChange={(e) => { setExpiry(e.target.value); setErr(''); updateKey(); }} />
            <Field label="CVV" inputMode="numeric" autoComplete="cc-csc" maxLength={4} value={cvv} onChange={(e) => { setCvv(e.target.value.replace(/\D/g, '').slice(0, 4)); setErr(''); updateKey(); }} />
          </div>
        </>}
        {src === 'wallet' && <>
          <Field label="Wallet provider" autoComplete="off" placeholder="e.g. OPay" value={walletProvider} onChange={(e) => { setWalletProvider(e.target.value); setErr(''); updateKey(); }} />
          <Field label="Wallet phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="08012345678 or +2348012345678" value={walletPhone} onChange={(e) => { setWalletPhone(e.target.value); setErr(''); updateKey(); }} />
        </>}
        {err && <p role="alert" className="text-[13px] font-semibold text-danger">{err}</p>}
        <Button type="submit" loading={busy}>Review deposit</Button>
      </form>
    </Screen>
  );
}

export function Withdraw() {
  const S = useApp(), ui = useUi(), now = S.now();
  const withMoney = S.pockets.filter((p) => p.saved > 0).sort((a, b) => b.saved - a.saved);
  const [pid, setPid] = useState(String(ui.route.params.pocket ?? withMoney[0]?.id ?? ''));
  const [amt, setAmt] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const [bankName, setBankName] = useState(''), [accountNumber, setAccountNumber] = useState(''), [accountName, setAccountName] = useState('');
  const [phoneLoading, setPhoneLoading] = useState(false);
  const [step, setStep] = useState<'form' | 'confirm'>('form'), [preview, setPreview] = useState<Preview | null>(null);
  const [key, setKey] = useState(() => newKey());
  const p = S.pockets.find((x) => x.id === pid) ?? withMoney[0];
  if (!p) return <Screen><TopBar title="Withdraw" /><Empty>Nothing to withdraw yet. Save first!</Empty></Screen>;
  const bank: WithdrawalBank = { bankName: bankName.trim(), accountNumber, accountName: accountName.trim() };
  const acceptedBank = preview?.bank ?? bank;
  const walletBank = WALLET_BANKS.includes(bankName.trim().toLowerCase());
  const validBankNumber = walletBank
    ? /^(?:\d{10}|0\d{10}|\+234\d{10}|234\d{10})$/.test(accountNumber)
    : /^\d{10}$/.test(accountNumber);
  const amountError = err === 'Enter an amount' || err.startsWith('This pocket only has');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const v = readNum(amt);
    const E = !(v > 0) ? 'Enter an amount'
      : v > p.saved ? `This pocket only has ${naira(p.saved)}`
      : !bank.bankName ? 'Enter your bank name'
      : !validBankNumber ? walletBank ? 'Enter a valid account number or wallet phone number' : 'Enter a valid 10-digit account number'
      : !bank.accountName ? 'Enter the account name'
      : !/^[\p{L} .,'-]+$/u.test(bank.accountName) ? 'Enter a valid account name' : '';
    setErr(E); if (E) return;
    setBusy(true);
    try {
      setPreview(await reviewWithdrawal(p.id, v, bank));
      setKey(newKey());
      setStep('confirm');
    }
    catch (x) { setErr((x as Error).message); }
    finally { setBusy(false); }
  };
  const confirm = () => {
    if (!preview || preview.locked === true) return;
    const amount = preview.amount;
    const last4 = acceptedBank.accountNumber.slice(-4);
    ui.auth(async (pin) => {
      ui.go('processing', { label: 'Processing withdrawal…' });
      try {
        const id = await withdraw(p.id, amount, pin, acceptedBank, key);
        setAccountNumber('');
        setAccountName('');
        setBankName('');
        setPreview(null);
        void sync(true).catch((x: Error) => ui.showToast(`Withdrawal sent, but your activity could not refresh: ${x.message}`));
        ui.reset('home');
        ui.go('receipt', {
          id, fresh: true, msg: `Your withdrawal was sent to ${acceptedBank.bankName} account ending ${last4}.`,
          sub: `${naira(preview.net)} sent from ${p.name}`,
        });
      } catch (x) {
        if (useUi.getState().route.name !== 'login') ui.backTo('withdraw');
        ui.showToast((x as Error).message);
      }
    }, `Approve your ${naira(amount)} withdrawal.`);
  };
  return (
    <Screen>
      <TopBar title={step === 'form' ? 'Withdraw' : 'Confirm withdrawal'} />
      {step === 'form' ? (
        <>
          <Steps n={1} />
          <span className="font-display text-sm font-bold">From which pocket?</span>
          <div className="no-scrollbar -mx-5 -mt-3 flex gap-2 overflow-x-auto px-5">{withMoney.map((x) => <Chip key={x.id} on={x.id === p.id} onClick={() => { setPid(x.id); setAmt(''); }}>{x.name} · {naira(x.saved)}</Chip>)}</div>
          <Hint tone="warn" icon={p.lock === 'locked' ? <Lock size={18} /> : <LockOpen size={18} />}><b>Read before you withdraw.</b> {rulesText(p, now)}</Hint>
          <form onSubmit={submit} noValidate className="flex flex-col gap-4">
            <AmountInput value={amt} onChange={(v) => { setAmt(v); setErr(''); }} error={amountError ? err : undefined} />
            <p className="-mt-3 text-center text-xs text-muted">Available in {p.name}: {naira(p.saved)}</p>
            <div className="flex justify-center gap-2"><Chip onClick={() => setAmt(String(Math.floor(p.saved / 2)))}>Half · {naira(Math.floor(p.saved / 2))}</Chip><Chip onClick={() => setAmt(String(p.saved))}>All · {naira(p.saved)}</Chip></div>
            <Field label="Bank name" autoComplete="off" list="withdrawal-bank-options" placeholder="Search or enter a bank" value={bankName} error={err === 'Enter your bank name' ? err : undefined} onChange={(e) => { setBankName(e.target.value); setErr(''); }} />
            <datalist id="withdrawal-bank-options">{BANK_OPTIONS.map((name) => <option key={name} value={name} />)}</datalist>
            {walletBank && <button type="button" className="self-start font-display text-sm font-bold underline underline-offset-4" disabled={phoneLoading} onClick={async () => {
              setPhoneLoading(true); setErr('');
              try { setAccountNumber(await getPhoneNumber()); }
              catch (error) { setErr((error as Error).message); }
              finally { setPhoneLoading(false); }
            }}>{phoneLoading ? 'Loading phone number…' : 'Use my phone number'}</button>}
            <Field label="Account number" type="text" inputMode={walletBank ? 'tel' : 'numeric'} autoComplete="off" maxLength={walletBank ? 14 : 10} placeholder={walletBank ? '10-digit number or phone number' : '10-digit account number'} value={accountNumber}
              error={err === 'Enter a valid 10-digit account number' || err === 'Enter a valid account number or wallet phone number' ? err : undefined}
              onChange={(e) => { setAccountNumber(walletBank ? e.target.value.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '') : e.target.value.replace(/\D/g, '').slice(0, 10)); setErr(''); }} />
            <Field label="Account name" autoComplete="off" placeholder="Name on the account" value={accountName} error={err === 'Enter the account name' || err === 'Enter a valid account name' ? err : undefined} onChange={(e) => { setAccountName(e.target.value); setErr(''); }} />
            {err && !amountError && !['Enter your bank name', 'Enter a valid 10-digit account number', 'Enter a valid account number or wallet phone number', 'Enter the account name', 'Enter a valid account name'].includes(err) && <p role="alert" className="text-[13px] font-semibold text-danger">{err}</p>}
            <Card><Rows rows={[['Arrives', 'Instantly']]} /></Card>
            <Button type="submit" loading={busy}>Review withdrawal</Button>
          </form>
        </>
      ) : preview ? (
        <>
          <Steps n={3} />
          <Hint tone="warn" icon={<Lock size={18} />}>Check these details carefully. Transfers sent to the wrong account may not be recoverable.</Hint>
          <Card>
            <Rows rows={[
              ['Pocket', p.name],
              ['Amount withdrawn', naira(preview.amount)],
            ]} />
            {preview.fee !== 0 && (
              <div className="flex justify-between gap-4 rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">
                <span>Early withdrawal fee ({preview.feePct ?? 2.5}%)</span>
                <span className="text-right font-semibold [overflow-wrap:anywhere]">{naira(preview.fee)}</span>
              </div>
            )}
            <Rows rows={[
              ['You receive', naira(preview.net)],
              ['Bank', acceptedBank.bankName],
              ['Account number', acceptedBank.accountNumber],
              ['Account name', acceptedBank.accountName],
            ]} />
          </Card>
          <Button variant="secondary" icon={<Copy size={18} />} onClick={async () => {
            try { await navigator.clipboard.writeText(acceptedBank.accountNumber); ui.showToast('Account number copied'); }
            catch { ui.showToast('Copy is blocked here.'); }
          }}>Copy account number</Button>
          {(preview.earlyWithdrawal || preview.fee > 0) && (
            <Hint tone="warn">
              <b>Withdrawal rules:</b> {preview.rules.join(' · ') || 'No additional rules'}{' '}
              Wait until your goal date to avoid this fee.
            </Hint>
          )}
          <Button icon={<Lock size={18} />} disabled={preview.locked === true} onClick={confirm}>Confirm and enter PIN</Button>
          <Button variant="secondary" onClick={() => { setStep('form'); setPreview(null); }}>Edit details</Button>
        </>
      ) : null}
    </Screen>
  );
}

export function Income() {
  const S = useApp(), ui = useUi();
  const [amt, setAmt] = useState(''), [type, setType] = useState('Client payment'), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const rules = S.pockets.filter((p) => p.rule?.active && p.rule.type === 'percent');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const v = readNum(amt);
    if (!(v > 0)) return setErr('Enter an amount');
    if (v > 100_000_000) return setErr('That amount is too large');
    setBusy(true);
    try {
      const moved = await logIncome(v, type);
      ui.reset('home'); ui.showToast(moved.length ? 'SmartSave: ' + moved.join(', ') : 'Income logged');
    } catch (x) { ui.reset('home'); ui.showToast('Income logged, but SmartSave could not save: ' + (x as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <Screen>
      <TopBar title="Log income" />
      <p className="text-muted">Got paid? Log it and your percentage SmartSaves move their share into your pockets right away.</p>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <AmountInput value={amt} onChange={(v) => { setAmt(v); setErr(''); }} error={err} autoFocus />
        <span className="font-display text-sm font-bold">What was it?</span>
        <div className="-mt-2 flex flex-wrap gap-2">{['Client payment', 'Salary', 'Sales', 'Allowance', 'Other'].map((k) => <Chip key={k} on={type === k} onClick={() => setType(k)}>{k}</Chip>)}</div>
        <Hint tone={rules.length ? 'pos' : 'warn'} icon={<Zap size={18} />}>{rules.length ? <>This will trigger {rules.map((p) => <b key={p.id}>{p.rule?.type === 'percent' ? p.rule.percent : 0}% → {p.name} </b>)}</> : 'No percentage SmartSave yet. Open a goal and set one up to save from each payment automatically.'}</Hint>
        <Button type="submit" loading={busy}>Log income</Button>
      </form>
    </Screen>
  );
}

export function Spend() {
  const S = useApp(), ui = useUi();
  const [amt, setAmt] = useState(''), [cat, setCat] = useState<SpendCat>('food'), [memo, setMemo] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const r = S.prefs.roundup, rp = S.pockets.find((p) => p.id === r.pocket) ?? S.pockets.find((p) => p.cat === 'flex');
  const v = readNum(amt), diff = v > 0 ? Math.ceil(v / r.to) * r.to - v : 0;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!(v > 0)) return setErr('Enter an amount');
    if (v > 100_000_000) return setErr('That amount is too large');
    const { msgs, roundupReady } = S.logSpend(cat, v, memo.trim());
    if (roundupReady) {
      // Enough spare change for one deposit: send it to the server.
      setBusy(true);
      try { const name = await depositRoundup(roundupReady); msgs.push(`${naira(roundupReady)} of spare change saved to ${name}`); }
      catch (x) { msgs.push('Spare change kept for later: ' + (x as Error).message); }
      finally { setBusy(false); }
    }
    ui.back('home'); ui.showToast(msgs.length ? msgs.join(' · ') : 'Spending logged');
  };
  return (
    <Screen>
      <TopBar title="Log spending" />
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <AmountInput value={amt} onChange={(x) => { setAmt(x); setErr(''); }} error={err} autoFocus />
        <span className="font-display text-sm font-bold">Category</span>
        <div className="-mt-2 grid grid-cols-4 gap-2">
          {(Object.keys(SPEND) as SpendCat[]).map((k) => {
            const I = SPEND[k].icon;
            return (
              <button key={k} type="button" aria-pressed={cat === k} onClick={() => setCat(k)}
                className={clsx('flex flex-col items-center gap-1.5 rounded-2xl border-[1.5px] px-1 py-3 text-center text-[11.5px] font-bold leading-tight transition', cat === k ? 'border-primary bg-primary text-on-primary' : 'border-line bg-surface-2')}>
                <I size={22} />{SPEND[k].label}
              </button>
            );
          })}
        </div>
        <label className="flex flex-col gap-2 font-display text-sm font-bold">Note <span className="sr-only">optional</span>
          <input maxLength={40} placeholder="e.g. Lunch at work (optional)" value={memo} onChange={(e) => setMemo(e.target.value)} className="h-14 rounded-2xl border-[1.5px] border-line bg-surface-2 px-4 font-sans text-base font-normal outline-none focus:border-ink dark:focus:border-primary" />
        </label>
        <Hint tone={r.on ? 'pos' : 'warn'} icon={<Repeat size={18} />}>
          {r.on ? <>Round-ups are on: {diff > 0 ? <><b>{naira(diff)}</b> is</> : 'the change is'} put aside. It goes to <b>{rp?.name}</b> once you have ₦1,000 ({naira(r.pending ?? 0)} so far).</> : 'Round-ups are off. Turn them on in Insights to save your spare change automatically.'}
        </Hint>
        <Button type="submit" loading={busy}>Log spending</Button>
      </form>
    </Screen>
  );
}

export function Receipt() {
  const S = useApp(), ui = useUi();
  const t = S.txns.find((x) => x.id === ui.route.params.id);
  const [copied, setCopied] = useState(false);
  if (!t) return <Screen><TopBar /><Empty>This transaction was not found.</Empty></Screen>;
  const fresh = !!ui.route.params.fresh, plus = isDeposit(t);
  const status = t.status ?? 'successful';
  const statusLabel = status === 'pending' ? 'Pending' : status === 'failed' ? 'Failed' : 'Successful';
  // The server sends each payment's status: successful or failed.
  const receiptTitle = status === 'failed' ? (t.kind === 'withdraw' ? 'Withdrawal failed' : 'Payment failed') : String(ui.route.params.msg ?? 'Done');
  const receiptSub = status === 'failed' ? (t.kind === 'withdraw' ? `Your money is still in ${t.title}.` : 'No money was taken.') : String(ui.route.params.sub ?? '');
  const head: Record<TxKind, string> = { deposit: 'Deposit', smart: 'SmartSave', roundup: 'Round-up', withdraw: 'Withdrawal', income: 'Income logged', spend: 'Spending' };
  const rows: [string, string][] = [['Type', head[t.kind]], ...(t.pocket || t.kind === 'withdraw' ? [['Pocket', t.title] as [string, string]] : []), ...(t.kind === 'spend' && t.cat ? [['Category', SPEND[t.cat].label], ['Note', t.sub]] as [string, string][] : []),
    ...(t.rows ?? []), ['Date', new Date(t.ts).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })], ['Reference', t.ref], ['Status', statusLabel]];
  const copy = async () => {
    try { await navigator.clipboard.writeText(`Xtramonie receipt\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\nAmount: ${naira(t.amt)}`); setCopied(true); ui.showToast('Receipt copied'); }
    catch { ui.showToast('Copy is blocked here.'); }
  };
  return (
    <Screen>
      {fresh ? (
        <div className="flex flex-col items-center gap-3 pt-6 text-center">
          <motion.span initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}
            className={clsx('grid size-24 place-items-center rounded-full text-on-accent shadow-[0_0_0_12px]',
              status === 'failed' ? 'bg-danger text-white shadow-danger/20' : 'bg-accent shadow-accent/25 dark:bg-primary dark:text-on-primary dark:shadow-primary/20')}>
            {status === 'failed' ? <X size={46} strokeWidth={2.6} /> : <Check size={46} strokeWidth={2.6} />}
          </motion.span>
          <h1 className="font-display text-[28px] font-extrabold">{receiptTitle}</h1>
          <p className="text-muted">{receiptSub}</p>
        </div>
      ) : <TopBar title="Details" fallback="activity" />}
      <Card className="!p-5">
        <Rows rows={rows} />
        <div className="-mx-5 my-1 border-t-2 border-dashed border-line" />
        <div className="flex items-baseline justify-between"><span className="text-muted">Amount</span><span className={clsx('num text-3xl', plus && 'text-pos')}>{plus ? '+ ' : t.kind === 'income' ? '' : '− '}{naira(t.amt)}</span></div>
      </Card>
      <div className="mt-auto flex flex-col gap-2.5">
        <Button variant="secondary" icon={copied ? <Check size={18} /> : <Copy size={18} />} onClick={copy}>{copied ? 'Copied' : 'Copy receipt'}</Button>
        {t.pocket && S.pockets.some((p) => p.id === t.pocket) && <Button variant="secondary" onClick={() => { const id = t.pocket!; if (fresh) ui.reset('home'); ui.go('pocket', { id }); }}>View pocket</Button>}
        <Button onClick={() => ui.reset('home')}>Done</Button>
      </div>
    </Screen>
  );
}

export function Activity() {
  const S = useApp(), ui = useUi();
  const [q, setQ] = useState(''), [f, setF] = useState<'all' | 'saved' | 'withdraw' | 'spend' | 'income'>('all');
  const kinds: Record<typeof f, TxKind[] | null> = { all: null, saved: ['deposit', 'smart', 'roundup'], withdraw: ['withdraw'], spend: ['spend'], income: ['income'] };
  const list = S.txns.filter((t) => (!kinds[f] || kinds[f]!.includes(t.kind)) && (!q || `${t.title} ${t.sub} ${t.amt}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <Screen>
      <TopBar title="Activity" />
      <label className="flex h-14 items-center gap-2 rounded-2xl border-[1.5px] border-line bg-surface-2 px-4 focus-within:border-ink dark:focus-within:border-primary">
        <Search size={20} className="text-muted" />
        <input type="search" aria-label="Search activity" placeholder="Search by pocket, note or amount" value={q} onChange={(e) => setQ(e.target.value)} className="h-full flex-1 bg-transparent outline-none" />
      </label>
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5" role="group" aria-label="Filter">
        {([['all', 'All'], ['saved', 'Saved'], ['withdraw', 'Withdrawals'], ['spend', 'Spending'], ['income', 'Income']] as const).map(([id, l]) => <Chip key={id} on={f === id} onClick={() => setF(id)}>{l}</Chip>)}
      </div>
      {list.length ? <TxList list={list} onOpen={(t) => ui.go('receipt', { id: t.id })} /> : <Empty>Nothing here yet.</Empty>}
    </Screen>
  );
}
