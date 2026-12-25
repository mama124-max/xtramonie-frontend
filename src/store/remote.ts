// Every server action the app uses, one function each. Screens call these; each one talks to the
// server through api() and then refreshes the app's data with sync().
// Server shapes are translated to app shapes here, so the screens never deal with kobo or server field names.
import { ApiError, api, fromKobo, newKey, toKobo, token } from '../lib/api';
import { CATS } from '../lib/constants';
import { naira, phoneParts } from '../lib/format';
import { useApp } from './app';
import type { Freq, Income, Note, NoteKind, Pocket, PocketCat, Prefs, Rule, Source, Tx, User } from './types';

/* ---------- What the server sends (see the backend's FRONTEND_GUIDE.md) ---------- */
interface SPocket {
  _id: string; name: string; category: string; balance: number; createdAt: string;
  goal?: { targetAmount: number; deadline: string; frequency: Freq; suggestedAmount?: number } | null;
  lockedUntil: string | null; milestonesReached: number[];
}
interface STx {
  _id: string; pocket: string; type: 'contribution' | 'withdrawal'; source: 'manual' | 'smartsave';
  amount: number; fee: number; status: 'success' | 'failed'; reference: string; method?: string; createdAt: string;
}
interface SNote { _id: string; type: 'contribution' | 'withdrawal' | 'milestone' | 'missed_saving' | 'smartsave'; title: string; message: string; read: boolean; createdAt: string }
interface SRule {
  _id: string; pocket: { _id: string; name: string } | null; amount: number; frequency: Freq;
  status: 'active' | 'paused' | 'cancelled'; nextRunAt: string; fundingSource?: 'card' | 'bank_transfer' | 'wallet';
}
interface SUser { _id?: string; id?: string; fullName: string; email: string; phone?: string; incomePattern?: 'fixed' | 'irregular' | 'daily_sales'; monthlyIncome?: number | null }

/* ---------- Translators ---------- */
const INCOME_TO_SERVER: Record<Income, 'fixed' | 'irregular' | 'daily_sales'> = { salary: 'fixed', irregular: 'irregular', sales: 'daily_sales', allowance: 'irregular' };
const INCOME_FROM_SERVER = { fixed: 'salary', irregular: 'irregular', daily_sales: 'sales' } as const;
const SOURCE_TO_SERVER: Record<Source, 'card' | 'bank_transfer' | 'wallet'> = { bank: 'bank_transfer', card: 'card', wallet: 'wallet' };
const SOURCE_FROM_SERVER: Record<string, Source> = { bank_transfer: 'bank', card: 'card', wallet: 'wallet' };
const SOURCE_LABEL: Record<string, string> = { bank_transfer: 'Bank transfer', card: 'Debit card', wallet: 'Wallet' };
const NOTE_KIND: Record<SNote['type'], NoteKind> = { contribution: 'info', withdrawal: 'info', milestone: 'win', missed_saving: 'alert', smartsave: 'smart' };

const day = (iso: string | null | undefined) => (iso ? iso.slice(0, 10) : '');
const shortRef = (r: string) => { const [p, rest = ''] = r.split('-'); return `${p}-${rest.slice(0, 8).toUpperCase()}`; };
/** Keep the full international number the server stores. */
const phoneFromServer = (p = '') => {
  if (!p) return '';
  const { country, digits } = phoneParts(p);
  return country.dialCode + digits;
};
function toPocket(p: SPocket, rules: SRule[]): Pocket {
  const cat: PocketCat = p.category in CATS ? (p.category as PocketCat) : 'other';
  const r = rules.find((x) => x.pocket?._id === p._id && x.status === 'active') ?? rules.find((x) => x.pocket?._id === p._id);
  const rule: Rule | null = r
    ? { type: 'amount', id: r._id, amount: fromKobo(r.amount), freq: r.frequency, next: Date.parse(r.nextRunAt), source: SOURCE_FROM_SERVER[r.fundingSource ?? 'card'] ?? 'card', active: r.status === 'active' }
    : null;
  return {
    id: p._id, name: p.name, cat,
    target: p.goal ? fromKobo(p.goal.targetAmount) : 0,
    date: day(p.goal?.deadline ?? p.lockedUntil),
    freq: p.goal?.frequency ?? 'weekly',
    lock: p.lockedUntil && Date.parse(p.lockedUntil) > Date.now() ? 'locked' : 'flex',
    saved: fromKobo(p.balance), created: Date.parse(p.createdAt), rule, ms: p.milestonesReached ?? [],
  };
}

function toTx(t: STx, names: Map<string, string>): Tx {
  const title = names.get(String(t.pocket)) ?? 'Closed pocket';
  const method = SOURCE_LABEL[t.method ?? ''] ?? 'Card';
  const base = { id: t._id, ts: Date.parse(t.createdAt), ref: shortRef(t.reference), title, amt: fromKobo(t.amount), pocket: String(t.pocket), status: t.status === 'success' ? 'successful' : 'failed' } as const;
  if (t.type === 'withdrawal') {
    return { ...base, kind: 'withdraw', sub: 'Withdrawal to bank', rows: [['To', 'Your bank account'], ['Fee', t.fee ? naira(fromKobo(t.fee)) : 'Free'], ['You receive', naira(fromKobo(t.amount - t.fee))]] };
  }
  if (t.source === 'smartsave') return { ...base, kind: 'smart', sub: 'SmartSave', rows: [['Funding', method]] };
  return { ...base, kind: 'deposit', sub: 'Deposit · ' + method, rows: [['Paid with', method], ['Fee', 'Free']] };
}

const toNote = (n: SNote): Note => ({ id: n._id, ts: Date.parse(n.createdAt), text: `${n.title} ${n.message}`, kind: NOTE_KIND[n.type] ?? 'info', read: n.read });

/* ---------- Sync: fetch everything and refresh the app ---------- */
let latest = 0; // numbers each sync, so an older, slower answer never overwrites a newer one
let celebrateNext = false; // a deposit asked to show milestones: keep that wish if a newer sync wins

/** Fetch pockets, SmartSave rules, history and notifications, then refresh the app. */
export async function sync(celebrate = false): Promise<void> {
  const mine = ++latest;
  if (celebrate) celebrateNext = true;
  const [pockets, rules, txns, notes] = await Promise.all([
    api<SPocket[]>('/pockets'),
    api<SRule[]>('/smartsave'),
    api<{ data: STx[] }>('/transactions?limit=100'),
    api<SNote[]>('/notifications?limit=50'),
  ]);
  if (mine !== latest) return; // a newer sync started meanwhile: let it win
  const names = new Map(pockets.map((p) => [p._id, p.name]));
  useApp.getState().applyServer({
    pockets: pockets.map((p) => toPocket(p, rules)),
    txns: txns.data.map((t) => toTx(t, names)),
    notes: notes.map(toNote),
  }, celebrateNext);
  celebrateNext = false;
}

/* ---------- Accounts ---------- */
/** Step 1 of sign-up. Returns the test code the server sends back while there is no SMS provider. */
export async function register(f: { name: string; email: string; phone: string; password: string }, income: Income) {
  const r = await api<{ devOtp?: string }>('/auth/register', {
    method: 'POST',
    body: { fullName: f.name, email: f.email, phone: f.phone, password: f.password, incomePattern: INCOME_TO_SERVER[income] },
  });
  return r.devOtp ?? '';
}

/** Step 2 of sign-up: check the 6-digit code. Logs the person in. */
export async function verify(email: string, otp: string) {
  const r = await api<{ accessToken: string }>('/auth/verify', { method: 'POST', body: { email, otp } });
  token.set(r.accessToken);
}

/** Log in with email and password. Returns the person's details from the server. */
export async function login(email: string, password: string): Promise<{ user: User; income: Income }> {
  const r = await api<{ accessToken: string }>('/auth/login', { method: 'POST', body: { email, password } });
  token.set(r.accessToken);
  const me = await api<SUser>('/auth/me');
  return {
    user: { name: me.fullName, email: me.email, phone: phoneFromServer(me.phone) },
    income: INCOME_FROM_SERVER[me.incomePattern ?? 'irregular'] ?? 'irregular',
  };
}

/** Ask for a new verification code. Returns the test code the server sends back while there is no SMS provider. */
export async function resendOtp(email: string) {
  const r = await api<{ devOtp?: string }>('/auth/resend-otp', { method: 'POST', body: { email } });
  return r.devOtp ?? '';
}

/** Forgot password, step 1: the server sends a reset code (shown on screen in this test version). */
export async function forgotPassword(email: string) {
  const r = await api<{ devOtp?: string }>('/auth/forgot-password', { method: 'POST', body: { email } });
  return r.devOtp ?? '';
}

/** Forgot password, step 2: set a new password with the code. Every old login is signed out by the server. */
export async function resetPassword(email: string, code: string, newPassword: string) {
  await api('/auth/reset-password', { method: 'POST', body: { email, code, newPassword } });
  token.clear();
}

/** The saved profile settings (name, income pattern, monthly income in naira or null). */
export async function getProfile(): Promise<{ name: string; income: Income; monthlyIncome: number | null }> {
  const me = await api<SUser>('/auth/me');
  return {
    name: me.fullName,
    income: INCOME_FROM_SERVER[me.incomePattern ?? 'irregular'] ?? 'irregular',
    monthlyIncome: me.monthlyIncome == null ? null : fromKobo(me.monthlyIncome),
  };
}

export async function getPhoneNumber(): Promise<string> {
  const me = await api<SUser>('/auth/me');
  if (!me.phone) throw new Error('Your phone number is not available on your account.');
  return phoneFromServer(me.phone);
}

export interface DashboardAccount {
  number: string;
  type: string;
  status: string;
}

export async function getDashboardAccount(): Promise<DashboardAccount> {
  const dashboard = await api<{ account: DashboardAccount }>('/dashboard');
  return dashboard.account;
}

/** Save profile settings. Send only what changed. Email and phone can't be changed (the server refuses). */
export async function updateProfile(c: { name?: string; income?: Income; monthlyIncome?: number | null }) {
  const body: Record<string, unknown> = {};
  if (c.name !== undefined) body.fullName = c.name;
  if (c.income !== undefined) body.incomePattern = INCOME_TO_SERVER[c.income];
  if (c.monthlyIncome !== undefined) body.monthlyIncome = c.monthlyIncome === null ? null : toKobo(c.monthlyIncome);
  await api('/auth/me', { method: 'PATCH', body });
}

/** The server checks this PIN for withdrawals. */
export const savePin = (pin: string) => api('/auth/pin', { method: 'POST', body: { pin } });

/** Make sure the person has a Flex pocket (a pocket without a goal). */
export async function ensureFlex() {
  const pockets = await api<SPocket[]>('/pockets');
  if (!pockets.some((p) => p.category === 'flex')) {
    await api('/pockets', { method: 'POST', body: { name: 'Flex pocket', category: 'flex' } });
  }
}

/** Set up the app after sign-up or log-in: local profile, Flex pocket, then the server data. */
export async function startSession(user: User, pin: string, prefs: Prefs) {
  useApp.getState().createAccount(user, pin, prefs);
  await ensureFlex();
  await sync();
}

/* ---------- Pockets and goals (PRD Flow 2) ---------- */
export async function createGoal(g: { name: string; cat: PocketCat; target: number; date: string; freq: Freq; lock: 'flex' | 'locked' }) {
  const p = await api<SPocket>('/pockets', {
    method: 'POST',
    body: {
      name: g.name, category: g.cat,
      goal: { targetAmount: toKobo(g.target), deadline: g.date, frequency: g.freq },
      ...(g.lock === 'locked' ? { lockedUntil: g.date } : {}),
    },
  });
  await sync();
  return p._id;
}

/** The server only closes empty pockets. */
export async function deletePocket(id: string) {
  await api(`/pockets/${id}`, { method: 'DELETE' });
  await sync();
}

/* ---------- Money (PRD Flows 3 and 5) ---------- */
export type DepositPayment =
  | { method: 'bank_transfer'; bankName: string; accountNumber: string; accountName: string }
  | { method: 'card'; cardholderName: string; cardNumber: string; expiry: string; cvv: string }
  | { method: 'wallet'; walletProvider: string; phone: string };

export interface DepositReviewPayment {
  method: 'bank_transfer' | 'card' | 'wallet';
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
  cardholderName?: string;
  brand?: string;
  last4?: string;
  expiry?: string;
  walletProvider?: string;
  phone?: string;
  label?: string;
}

export interface DepositReview {
  amount: number;
  pocket: { _id: string; name: string };
  payment: DepositReviewPayment;
}

/** Review a contribution without moving money. */
export async function reviewDeposit(pocketId: string, amount: number, payment: DepositPayment): Promise<DepositReview> {
  const r = await api<{ amount: number; pocket: DepositReview['pocket']; payment: DepositReviewPayment }>(`/pockets/${pocketId}/deposit-review`, {
    method: 'POST',
    body: { amount: toKobo(amount), payment },
  });
  return { ...r, amount: fromKobo(r.amount) };
}

/** Save money into a pocket. `key` must be the same if the person retries, so they are never charged twice. */
export async function deposit(pocketId: string, amount: number, payment: DepositPayment, key = newKey()) {
  const r = await api<{ transaction: STx }>(`/pockets/${pocketId}/contributions`, {
    method: 'POST', key, body: { amount: toKobo(amount), payment },
  });
  await sync(true);
  return r.transaction._id;
}

export interface Preview {
  amount: number;
  fee: number;
  net: number;
  earlyWithdrawal: boolean;
  feePct?: number;
  locked: boolean;
  lockedUntil?: string | null;
  rules: string[];
  bank?: WithdrawalBank;
}
export interface WithdrawalBank { bankName: string; accountNumber: string; accountName: string }
/** Ask the server for the fee and rules before the person confirms a withdrawal. */
export async function reviewWithdrawal(pocketId: string, amount: number, bank: WithdrawalBank): Promise<Preview> {
  const r = await api<{
    amount: number; fee: number; net: number; earlyWithdrawal: boolean; feePct?: number;
    locked: boolean; lockedUntil?: string | null; rules: string[]; bank: WithdrawalBank;
  }>(`/pockets/${pocketId}/withdrawal-review`, {
    method: 'POST',
    body: { amount: toKobo(amount), bank },
  });
  return {
    amount: fromKobo(r.amount), fee: fromKobo(r.fee), net: fromKobo(r.net),
    earlyWithdrawal: r.earlyWithdrawal, feePct: r.feePct, locked: r.locked,
    lockedUntil: r.lockedUntil, rules: r.rules, bank: r.bank,
  };
}

export async function withdraw(pocketId: string, amount: number, pin: string, bank: WithdrawalBank, key = newKey()) {
  try {
    const r = await api<{ transaction: STx }>(`/pockets/${pocketId}/withdrawals`, {
      method: 'POST', key, body: { amount: toKobo(amount), pin, bank }, keepSession: true,
    });
    return r.transaction._id;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) throw new ApiError(401, "That PIN doesn't match the one on your account.");
    if (e instanceof ApiError && e.status === 403 && /PIN not set/i.test(e.message)) throw new ApiError(403, 'Set your PIN again in Profile → Change PIN, then retry.');
    throw e;
  }
}

/* ---------- SmartSave (PRD Flow 4) ---------- */
/** Turn on or change a fixed-amount SmartSave. Percentage rules stay on this device. */
export async function saveRule(pocketId: string, rule: Rule) {
  const current = useApp.getState().pockets.find((p) => p.id === pocketId)?.rule;
  if (rule.type === 'percent') {
    if (current?.type === 'amount') await api(`/smartsave/${current.id}`, { method: 'DELETE' });
    useApp.getState().setLocalRule(pocketId, rule);
  } else if (current?.type === 'amount') {
    await api(`/smartsave/${current.id}`, { method: 'PATCH', body: { status: 'active', amount: toKobo(rule.amount), frequency: rule.freq } });
  } else {
    useApp.getState().setLocalRule(pocketId, null);
    await api('/smartsave', {
      method: 'POST',
      body: { pocketId, amount: toKobo(rule.amount), frequency: rule.freq, startDate: new Date(rule.next + 9 * 3_600_000).toISOString(), fundingSource: SOURCE_TO_SERVER[rule.source] },
    });
  }
  await sync();
}

/** Pause or resume a pocket's SmartSave. */
export async function toggleRule(pocketId: string) {
  const r = useApp.getState().pockets.find((p) => p.id === pocketId)?.rule;
  if (!r) return;
  if (r.type === 'percent') { useApp.getState().setLocalRule(pocketId, { ...r, active: !r.active }); return; }
  await api(`/smartsave/${r.id}`, { method: 'PATCH', body: { status: r.active ? 'paused' : 'active' } });
  await sync();
}

/* ---------- Income and round-ups: logged on this device, the money they save goes to the server ---------- */
/** Log income; percentage SmartSaves deposit their share. Returns a message per pocket. */
export async function logIncome(amount: number, type: string) {
  const S = useApp.getState();
  S.logIncome(amount, type);
  const out: string[] = [];
  for (const p of S.pockets) {
    if (p.rule?.type !== 'percent' || !p.rule.active) continue;
    const share = Math.floor((amount * p.rule.percent) / 100);
    if (share < 1000) { out.push(`${naira(share)} for ${p.name} is below the ₦1,000 minimum, so it was skipped`); continue; }
    out.push(`Automatic saving for ${p.name} needs payment details. Make a deposit manually to continue.`);
  }
  return out;
}

/** When enough spare change has built up, deposit it into the round-up pocket. */
export async function depositRoundup(_amount: number) {
  const S = useApp.getState();
  const pid = S.prefs.roundup.pocket ?? S.pockets.find((p) => p.cat === 'flex')?.id;
  if (!pid) return '';
  throw new Error('Round-up deposits need payment details. Make a deposit manually to continue.');
}

/* ---------- Notifications ---------- */
export async function markAllRead() {
  useApp.getState().readNotes();
  await api('/notifications/read-all', { method: 'POST' });
}
