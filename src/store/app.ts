// The app's data and every rule that changes it. Screens call these actions; they never edit state directly.
// In the real product each action becomes an API call with the same name.
import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import { DAY, addPeriod, firstName, makeRef, monthKey, naira, round2, sod, uid, ymd } from '../lib/format';
import { FREQ, SOURCES, SPEND } from '../lib/constants';
import { CHALLENGES, amountRuleOn, monthSpend, pct } from '../lib/savings';
import type { Celebration, Freq, NoteKind, Persisted, Pocket, PocketCat, Prefs, Rule, SpendCat, Tx, User } from './types';

export const STORAGE_KEY = 'xtramonie-v3';

const fresh = (): Persisted => ({
  user: null, pin: '',
  prefs: { income: 'irregular', freq: 'weekly', mode: 'system', biometrics: false, roundup: { on: false, to: 100, pocket: null } },
  pockets: [], txns: [], budgets: {}, badges: [], alerts: {}, notes: [], unread: 0, offset: 0, firstDone: false, wd: {},
});

// localStorage can be missing or throw (private mode, sandboxed frames): never let that crash the app.
const safeStorage: StateStorage = {
  getItem: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  setItem: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
  removeItem: (k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

interface Actions {
  now: () => number;
  /** Celebrations waiting to be shown (not saved). */
  queue: Celebration[];
  takeQueue: () => Celebration[];
  createAccount: (user: User, pin: string, prefs: Prefs) => void;
  updateUser: (u: User) => void;
  setPin: (pin: string) => void;
  setPrefs: (p: Partial<Prefs>) => void;
  createGoal: (g: { name: string; cat: PocketCat; target: number; date: string; freq: Freq; lock: 'flex' | 'locked' }) => Pocket;
  deletePocket: (id: string) => void;
  snooze: (id: string) => void;
  deposit: (pocketId: string, amt: number, source: keyof typeof SOURCES) => Tx;
  withdraw: (pocketId: string, amt: number, fee: number) => Tx;
  settleWithdrawal: (id: string, ok: boolean) => void;
  setRule: (pocketId: string, rule: Rule | null) => number;
  toggleRule: (pocketId: string) => void;
  runNow: (pocketId: string) => void;
  logIncome: (amt: number, type: string) => string[];
  logSpend: (cat: SpendCat, amt: number, memo: string) => string[];
  setBudgets: (b: Partial<Record<SpendCat, number>>) => void;
  processDue: () => number;
  readNotes: () => void;
  jump: (days: number) => number;
  seedMonth: () => void;
  wipe: () => void;
}

type State = Persisted & Actions;

export const useApp = create<State>()(
  persist(
    (set, get) => {
      const now = () => Date.now() + (get().offset || 0) * DAY;

      // Small helpers that mutate a draft copy, then commit once.
      const note = (S: Persisted, text: string, kind: NoteKind = 'info') => {
        S.notes = [{ id: uid(), ts: now(), text, kind }, ...S.notes].slice(0, 80);
        S.unread += 1;
      };
      const addTx = (S: Persisted, t: Omit<Tx, 'id' | 'ref' | 'ts'> & { ts?: number }) => {
        const tx: Tx = { id: uid(), ref: makeRef(), ts: t.ts ?? now(), ...t } as Tx;
        S.txns = [tx, ...S.txns];
        return tx;
      };
      const draft = (): Persisted => {
        const s = get();
        return {
          user: s.user, pin: s.pin, prefs: { ...s.prefs, roundup: { ...s.prefs.roundup } },
          pockets: s.pockets.map((p) => ({ ...p, ms: [...p.ms], rule: p.rule ? { ...p.rule } : null })),
          txns: s.txns, budgets: { ...s.budgets }, badges: [...s.badges], alerts: { ...s.alerts }, notes: s.notes,
          unread: s.unread, offset: s.offset, firstDone: s.firstDone, wd: { ...s.wd },
        };
      };
      const queued: Celebration[] = [];
      const checkBadges = (S: Persisted) => {
        for (const c of CHALLENGES) {
          if (!S.badges.includes(c.id) && c.val(S, now()) >= c.goal) {
            S.badges = [...S.badges, c.id];
            queued.push({ type: 'badge', id: c.id });
            note(S, `Badge earned: ${c.name}.`, 'win');
          }
        }
      };
      const commit = (S: Persisted) => { checkBadges(S); set({ ...S, queue: [...get().queue, ...queued.splice(0)] }); };

      /** Add money to a pocket and queue any milestone it crosses. */
      const contribute = (S: Persisted, p: Pocket, amt: number, kind: Tx['kind'], extra: Partial<Tx> = {}) => {
        const before = pct(p);
        p.saved = round2(p.saved + amt);
        const tx = addTx(S, { kind, pocket: p.id, title: p.name, amt, sub: '', ...extra });
        if (p.target) {
          const after = pct(p);
          for (const m of [25, 50, 75, 100]) {
            if (before < m && after >= m && !p.ms.includes(m)) {
              p.ms.push(m);
              queued.push({ type: 'milestone', name: p.name, m });
              note(S, m === 100 ? `Goal reached: ${p.name}! You saved ${naira(p.target)}.` : `Milestone: ${p.name} is ${m}% done. Keep going!`, 'win');
            }
          }
          if (after >= 100 && amountRuleOn(p) && p.rule) { p.rule.active = false; note(S, `SmartSave for ${p.name} is paused because the goal is complete.`, 'smart'); }
        }
        S.firstDone = true;
        return tx;
      };
      const runDue = (S: Persisted) => {
        if (!S.user) return 0;
        const today = sod(now());
        let ran = 0;
        for (const p of S.pockets) {
          let n = 0;
          while (p.rule && p.rule.type === 'amount' && p.rule.active && p.rule.next <= today && n < 120) {
            const r = p.rule;
            contribute(S, p, r.amount, 'smart', { ts: r.next + 9 * 3_600_000, sub: `SmartSave · ${FREQ[r.freq].label.toLowerCase()}`, rows: [['Funding', SOURCES[r.source].label]] });
            note(S, `SmartSave put ${naira(r.amount)} into ${p.name}.`, 'smart');
            r.next = addPeriod(r.next, r.freq); n++; ran++;
          }
        }
        if (ran) S.txns = [...S.txns].sort((a, b) => b.ts - a.ts);
        return ran;
      };

      return {
        ...fresh(),
        queue: [],
        now,
        takeQueue: () => { const q = get().queue; set({ queue: [] }); return q; },

        createAccount: (user, pin, prefs) => {
          const S = { ...fresh(), user, pin, prefs: { ...prefs, biometrics: prefs.biometrics ?? false, roundup: { ...prefs.roundup } } };
          const flex: Pocket = { id: uid(), name: 'Flex pocket', cat: 'flex', target: 0, date: '', freq: prefs.freq, lock: 'flex', saved: 0, created: now(), rule: null, ms: [] };
          S.pockets = [flex];
          S.prefs.roundup.pocket = flex.id;
          note(S, `Welcome to Xtramonie, ${firstName(user.name)}! Create a goal and make your first deposit to start your streak.`);
          set({ ...S, queue: [] });
        },
        updateUser: (u) => set({ user: u }),
        setPin: (pin) => { const S = draft(); S.pin = pin; note(S, 'Your PIN was changed.'); commit(S); },
        setPrefs: (p) => { const S = draft(); S.prefs = { ...S.prefs, ...p }; commit(S); },

        createGoal: (g) => {
          const S = draft();
          const p: Pocket = { id: uid(), ...g, saved: 0, created: now(), rule: null, ms: [] };
          S.pockets.push(p);
          note(S, `New goal: ${p.name}. You can turn on SmartSave so it fills itself.`);
          commit(S);
          return p;
        },
        deletePocket: (id) => {
          const S = draft();
          const p = S.pockets.find((x) => x.id === id)!, flex = S.pockets.find((x) => x.cat === 'flex')!;
          if (p.saved > 0) { flex.saved = round2(flex.saved + p.saved); addTx(S, { kind: 'deposit', pocket: flex.id, title: flex.name, amt: p.saved, sub: 'Moved from ' + p.name }); }
          S.txns = S.txns.map((t) => (t.pocket === id ? { ...t, pocket: null } : t));
          if (S.prefs.roundup.pocket === id) S.prefs.roundup.pocket = flex.id;
          S.pockets = S.pockets.filter((x) => x.id !== id);
          commit(S);
        },
        snooze: (id) => { const S = draft(); const p = S.pockets.find((x) => x.id === id); if (p) p.snooze = ymd(now()); commit(S); },

        deposit: (pocketId, amt, source) => {
          const S = draft(); const p = S.pockets.find((x) => x.id === pocketId)!;
          const tx = contribute(S, p, amt, 'deposit', { sub: 'Deposit · ' + SOURCES[source].label, rows: [['Paid with', SOURCES[source].label], ['Fee', 'Free']] });
          note(S, `You saved ${naira(amt)} into ${p.name}.`);
          commit(S); return tx;
        },
        withdraw: (pocketId, amt, fee) => {
          const S = draft(); const p = S.pockets.find((x) => x.id === pocketId)!;
          p.saved = round2(p.saved - amt);
          const k = monthKey(now()); S.wd[k] = (S.wd[k] ?? 0) + 1;
          note(S, `${naira(amt - fee)} is on its way to your bank from ${p.name}.`);
          const tx = addTx(S, { kind: 'withdraw', pocket: p.id, title: p.name, amt, sub: 'Withdrawal to bank', status: amt >= 100_000 ? 'pending' : 'successful', rows: [['To', 'Your bank account (demo)'], ['Fee', fee ? naira(fee) : 'Free'], ['You receive', naira(amt - fee)]] });
          commit(S); return tx;
        },
        settleWithdrawal: (id, ok) => {
          const S = draft(); const tx = S.txns.find((x) => x.id === id);
          if (!tx || tx.kind !== 'withdraw' || tx.status !== 'pending') return;
          if (ok) {
            tx.status = 'successful';
            note(S, `${naira(tx.amt)} arrived in your bank account.`, 'win');
          } else {
            tx.status = 'failed';
            const p = S.pockets.find((x) => x.id === tx.pocket);
            if (p) {
              S.pockets = S.pockets.map((x) => x.id === p.id
                ? { ...x, saved: round2(x.saved + tx.amt) }
                : x);
            }
            const k = monthKey(tx.ts);
            S.wd[k] = Math.max(0, (S.wd[k] ?? 0) - 1);
            note(S, `${naira(tx.amt)} withdrawal failed. The full amount was returned to ${tx.title}.`, 'alert');
          }
          commit(S);
        },

        setRule: (pocketId, rule) => {
          const S = draft(); const p = S.pockets.find((x) => x.id === pocketId)!;
          p.rule = rule;
          if (rule) note(S, `SmartSave is on for ${p.name}: ${rule.type === 'amount' ? naira(rule.amount) + ' ' + FREQ[rule.freq].label.toLowerCase() : rule.percent + '% of each income'}. Pause or edit it any time.`, 'smart');
          const ran = runDue(S); commit(S); return ran;
        },
        toggleRule: (pocketId) => {
          const S = draft(); const p = S.pockets.find((x) => x.id === pocketId)!;
          if (!p.rule) return;
          p.rule.active = !p.rule.active;
          if (p.rule.active && p.rule.type === 'amount' && p.rule.next < sod(now())) p.rule.next = sod(now());
          note(S, `SmartSave for ${p.name} ${p.rule.active ? 'resumed' : 'paused'}.`, 'smart');
          runDue(S); commit(S);
        },
        runNow: (pocketId) => {
          const S = draft(); const p = S.pockets.find((x) => x.id === pocketId)!;
          if (p.rule?.type === 'amount') { p.rule.next = sod(now()); runDue(S); commit(S); }
        },

        logIncome: (amt, type) => {
          const S = draft(); const moved: string[] = [];
          addTx(S, { kind: 'income', title: type, sub: 'Income logged', amt, pocket: null });
          for (const p of S.pockets) {
            if (p.rule && p.rule.active && p.rule.type === 'percent') {
              const s = round2((amt * p.rule.percent) / 100);
              if (s > 0) { contribute(S, p, s, 'smart', { sub: `SmartSave · ${p.rule.percent}% of ${type.toLowerCase()}`, rows: [['From income', naira(amt)], ['Rule', p.rule.percent + '%']] }); moved.push(`${naira(s)} → ${p.name}`); }
            }
          }
          if (moved.length) note(S, `SmartSave moved ${moved.join(', ')} from your ${naira(amt)} ${type.toLowerCase()}.`, 'smart');
          commit(S); return moved;
        },
        logSpend: (cat, amt, memo) => {
          const S = draft(); const msgs: string[] = [];
          addTx(S, { kind: 'spend', cat, title: SPEND[cat].label, sub: memo || 'Spending', amt, pocket: null });
          const r = S.prefs.roundup;
          if (r.on) {
            const p = S.pockets.find((x) => x.id === r.pocket) ?? S.pockets.find((x) => x.cat === 'flex')!;
            const diff = round2(Math.ceil(amt / r.to) * r.to - amt);
            if (diff > 0) { contribute(S, p, diff, 'roundup', { sub: 'Round-up · ' + SPEND[cat].label.toLowerCase(), rows: [['Spent', naira(amt)], ['Rounded to', naira(amt + diff)]] }); msgs.push(`Round-up saved ${naira(diff)} to ${p.name}`); }
          }
          const lim = S.budgets[cat];
          if (lim) {
            const m = monthSpend(S, now(), cat), k = monthKey(now()) + ':' + cat, label = SPEND[cat].label.toLowerCase();
            if (m > lim && !S.alerts[k + ':100']) { S.alerts[k + ':100'] = true; const t = `Over your ${label} limit: ${naira(m)} of ${naira(lim)} this month.`; note(S, t, 'alert'); msgs.push(t); }
            else if (m >= lim * 0.8 && m <= lim && !S.alerts[k + ':80']) { S.alerts[k + ':80'] = true; const t = `Heads up: ${Math.round((m / lim) * 100)}% of your ${label} limit is used.`; note(S, t, 'alert'); msgs.push(t); }
          }
          commit(S); return msgs;
        },
        setBudgets: (b) => {
          const S = draft();
          for (const k of Object.keys(SPEND) as SpendCat[]) {
            if (b[k] !== S.budgets[k]) for (const a of Object.keys(S.alerts)) if (a.includes(':' + k + ':')) delete S.alerts[a];
          }
          S.budgets = b; commit(S);
        },

        processDue: () => { const S = draft(); const ran = runDue(S); commit(S); return ran; },
        readNotes: () => set({ unread: 0 }),
        jump: (days) => { const S = draft(); S.offset = days === 0 ? 0 : S.offset + days; set({ offset: S.offset }); const T = draft(); const ran = runDue(T); commit(T); return ran; },

        seedMonth: () => {
          const S = draft(), t0 = sod(now()), H = 3_600_000, at = (d: number, h: number) => t0 - d * DAY + h * H;
          let goal = S.pockets.find((p) => p.cat !== 'flex');
          if (!goal) { goal = { id: uid(), name: 'Emergency fund', cat: 'emergency', target: 150000, date: ymd(t0 + 150 * DAY), freq: 'weekly', lock: 'flex', saved: 0, created: t0 - 30 * DAY, rule: null, ms: [] }; S.pockets.push(goal); }
          goal.created = Math.min(goal.created, t0 - 30 * DAY);
          ([[28, 180000, 'Client payment'], [14, 65000, 'Client payment'], [3, 40000, 'Sales']] as const).forEach(([d, a, k]) => addTx(S, { kind: 'income', title: k, sub: 'Income logged', amt: a, pocket: null, ts: at(d, 10) }));
          ([['food', 3500, 'Lunch'], ['transport', 1800, 'Ride'], ['data', 2500, 'Data bundle'], ['food', 6200, 'Groceries'], ['fun', 8000, 'Cinema'], ['transport', 1200, 'Bus'], ['bills', 15000, 'Electricity'], ['food', 2800, 'Suya'], ['shopping', 12500, 'Shoes'], ['family', 10000, 'Mum'], ['food', 4100, 'Dinner'], ['transport', 2500, 'Keke']] as const)
            .forEach(([c, a, m], i) => addTx(S, { kind: 'spend', cat: c, title: SPEND[c].label, sub: m, amt: a, pocket: null, ts: at(27 - i * 2, 13) }));
          [[27, 20000], [20, 8000], [13, 15000], [6, 6000], [1, 5000]].forEach(([d, a]) => contribute(S, goal!, a, 'deposit', { ts: at(d, 18), sub: 'Deposit · Bank transfer', rows: [['Paid with', 'Bank transfer']] }));
          S.budgets = { food: 20000, transport: 10000, ...S.budgets };
          S.txns = [...S.txns].sort((a, b) => b.ts - a.ts);
          checkBadges(S); queued.splice(0);
          set({ ...S, queue: [] });
        },
        wipe: () => { safeStorage.removeItem(STORAGE_KEY); set({ ...fresh(), queue: [] }); },
      };
    },
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s) => { const { queue: _q, ...rest } = s; void _q; return Object.fromEntries(Object.entries(rest).filter(([, v]) => typeof v !== 'function')) as unknown as Persisted; },
    },
  ),
);
