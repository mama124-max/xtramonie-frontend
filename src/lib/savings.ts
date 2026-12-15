// Savings maths. Pure functions of the stored data and "now", so they are easy to test.
import { DAY, fromYmd, monthKey, round2, sod, weekStart, ymd } from './format';
import { FREE_WITHDRAWALS, FREQ } from './constants';
import type { Freq, Persisted, Pocket, SpendCat, Tx } from '../store/types';

export const DEPOSIT_KINDS = ['deposit', 'smart', 'roundup'] as const;
export const isDeposit = (t: Tx) => (DEPOSIT_KINDS as readonly string[]).includes(t.kind);

export const pct = (p: Pocket) => (p.target > 0 ? Math.min(100, Math.floor((p.saved / p.target) * 100)) : 0);
export const total = (S: Persisted) => round2(S.pockets.reduce((a, p) => a + p.saved, 0));

/** How much to save each period to hit the target on time, rounded up to ₦50. */
export function suggest(target: number, saved: number, date: string, freq: Freq, now: number) {
  if (!target || !date) return 0;
  const days = (fromYmd(date) - sod(now)) / DAY;
  if (days <= 0) return Math.max(0, target - saved);
  const periods = Math.max(1, Math.ceil(days / FREQ[freq].days));
  return Math.ceil(Math.max(0, target - saved) / periods / 50) * 50;
}
export const amountRuleOn = (p: Pocket) => !!(p.rule && p.rule.active && p.rule.type === 'amount');

export function perWeek(p: Pocket, now: number) {
  if (p.rule && p.rule.active && p.rule.type === 'amount') return (p.rule.amount * 7) / FREQ[p.rule.freq].days;
  if (p.target && p.date && p.saved < p.target) return (suggest(p.target, p.saved, p.date, p.freq, now) * 7) / FREQ[p.freq].days;
  return 0;
}
export const plannedWeek = (S: Persisted, now: number) => Math.round(S.pockets.reduce((a, p) => a + perWeek(p, now), 0));

export function projection(p: Pocket, now: number) {
  if (!p.target || p.saved >= p.target) return null;
  const rate = perWeek(p, now) / 7;
  if (rate <= 0) return null;
  const at = sod(now) + Math.ceil((p.target - p.saved) / rate) * DAY;
  return { at, late: p.date ? at > fromYmd(p.date) + DAY : false };
}

export const savedBetween = (S: Persisted, a: number, b: number) => round2(S.txns.filter((t) => isDeposit(t) && t.ts >= a && t.ts < b).reduce((s, t) => s + t.amt, 0));
export const monthSaved = (S: Persisted, now: number) => round2(S.txns.filter((t) => isDeposit(t) && monthKey(t.ts) === monthKey(now)).reduce((s, t) => s + t.amt, 0));
export const monthIncome = (S: Persisted, now: number) => round2(S.txns.filter((t) => t.kind === 'income' && monthKey(t.ts) === monthKey(now)).reduce((s, t) => s + t.amt, 0));
export const monthSpend = (S: Persisted, now: number, cat?: SpendCat) =>
  round2(S.txns.filter((t) => t.kind === 'spend' && (!cat || t.cat === cat) && monthKey(t.ts) === monthKey(now)).reduce((s, t) => s + t.amt, 0));

/** Weeks in a row (Mon–Sun) with at least one deposit. This week counts once you save. */
export function streak(S: Persisted, now: number) {
  const weeks = new Set(S.txns.filter(isDeposit).map((t) => weekStart(t.ts)));
  let w = weekStart(now), n = 0;
  if (!weeks.has(w)) w -= 7 * DAY;
  while (weeks.has(w)) { n++; w -= 7 * DAY; }
  return n;
}
export function weekHistory(S: Persisted, now: number, n = 12) {
  const w0 = weekStart(now);
  return Array.from({ length: n }, (_, i) => { const start = w0 - (n - 1 - i) * 7 * DAY; const saved = savedBetween(S, start, start + 7 * DAY); return { start, saved, hit: saved > 0 }; });
}
export function missed(S: Persisted, now: number) {
  return S.pockets.filter((p) => {
    if (!p.target || p.saved >= p.target || amountRuleOn(p) || !p.date || p.snooze === ymd(now)) return false;
    const last = Math.max(p.created, ...S.txns.filter((t) => t.pocket === p.id && isDeposit(t)).map((t) => t.ts));
    return now - last > FREQ[p.freq].days * DAY;
  });
}

/* Withdrawal rules — always shown to the user BEFORE they confirm. */
const lockedNow = (p: Pocket, now: number) => p.lock === 'locked' && !!p.date && sod(now) < fromYmd(p.date);
export const freeLeft = (S: Persisted, now: number) => {
  const month = monthKey(now);
  const usedByTransactions = S.txns.filter((t) => t.kind === 'withdraw' && monthKey(t.ts) === month && (t.status ?? 'successful') !== 'failed').length;
  const used = Math.max(S.wd[month] ?? 0, usedByTransactions);
  return Math.max(0, FREE_WITHDRAWALS - used);
};
export const feeFor = (S: Persisted, p: Pocket, amt: number, now: number) =>
  lockedNow(p, now) ? Math.max(100, Math.round(amt * 0.025)) : freeLeft(S, now) > 0 ? 0 : 100;
export const rulesText = (S: Persisted, p: Pocket, now: number) =>
  lockedNow(p, now)
    ? `Locked until ${new Date(fromYmd(p.date)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}. You can still withdraw early, but it costs 2.5% of the amount (at least ₦100). Withdrawals under ₦100,000 are instant; larger ones can take up to 24 hours.`
    : `Withdrawals under ₦100,000 are instant and larger ones can take up to 24 hours. You get ${FREE_WITHDRAWALS} free withdrawals a month (${freeLeft(S, now)} left this month); after that each costs ₦100. No hidden charges.`;
export const isEarly = (p: Pocket, now: number) => lockedNow(p, now);

/* Badges: each is a goal with a live progress value. */
export interface Challenge { id: string; name: string; desc: string; goal: number; money?: boolean; val: (S: Persisted, now: number) => number }
export const CHALLENGES: Challenge[] = [
  { id: 'first', name: 'First step', desc: 'Make your first deposit', goal: 1, val: (S) => (S.txns.some(isDeposit) ? 1 : 0) },
  { id: 'days7', name: 'Seven saving days', desc: 'Save on 7 different days', goal: 7, val: (S) => new Set(S.txns.filter(isDeposit).map((t) => ymd(t.ts))).size },
  { id: 'streak4', name: 'Habit formed', desc: 'Keep a 4-week saving streak', goal: 4, val: (S, now) => streak(S, now) },
  { id: 'smart', name: 'Set and forget', desc: 'Turn on SmartSave for a pocket', goal: 1, val: (S) => (S.pockets.some((p) => p.rule?.active) ? 1 : 0) },
  { id: 'round10', name: 'Spare change hero', desc: 'Make 10 round-ups', goal: 10, val: (S) => S.txns.filter((t) => t.kind === 'roundup').length },
  { id: 'budget3', name: 'Budget boss', desc: 'Set limits on 3 spending categories', goal: 3, val: (S) => Object.keys(S.budgets).length },
  { id: 'month50', name: 'Big month', desc: 'Save ₦50,000 in one month', goal: 50000, money: true, val: (S, now) => monthSaved(S, now) },
  { id: 'goal', name: 'Goal getter', desc: 'Complete a savings goal', goal: 1, val: (S) => (S.pockets.some((p) => p.ms.includes(100)) ? 1 : 0) },
];
