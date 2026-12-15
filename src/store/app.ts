// The app's data. Pockets, transactions and notifications come from the server: store/remote.ts
// fetches them and hands them to applyServer(). Income, spending, budgets, round-up change and
// badges are only kept on this device (the server doesn't have them yet).
import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import { firstName, monthKey, naira, round2, uid, ymd } from '../lib/format';
import { SPEND } from '../lib/constants';
import { CHALLENGES, isDeposit, monthSpend } from '../lib/savings';
import type { Celebration, NoteKind, Persisted, Pocket, Prefs, Rule, SpendCat, Tx, User, Note } from './types';

export const STORAGE_KEY = 'xtramonie-v4';

const fresh = (): Persisted => ({
  user: null, pin: '',
  prefs: { income: 'irregular', freq: 'weekly', mode: 'system', biometrics: false, roundup: { on: false, to: 100, pocket: null, pending: 0 } },
  pockets: [], txns: [], budgets: {}, badges: [], alerts: {}, notes: [], unread: 0, firstDone: false, roundups: [],
});

// localStorage can be missing or throw (private mode, sandboxed frames): never let that crash the app.
const safeStorage: StateStorage = {
  getItem: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  setItem: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
  removeItem: (k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

/** What the server sent, already turned into app shapes by store/remote.ts. */
export interface ServerData { pockets: Pocket[]; txns: Tx[]; notes: Note[] }

interface Actions {
  now: () => number;
  /** Celebrations waiting to be shown (not saved). */
  queue: Celebration[];
  takeQueue: () => Celebration[];
  createAccount: (user: User, pin: string, prefs: Prefs) => void;
  updateUser: (u: User) => void;
  setPin: (pin: string) => void;
  setPrefs: (p: Partial<Prefs>) => void;
  /** Replace server data with a fresh copy. celebrate: show milestones and badges reached since the last copy. */
  applyServer: (d: ServerData, celebrate: boolean) => void;
  /** Percentage SmartSave rules live on this device (the server only has fixed amounts). */
  setLocalRule: (pocketId: string, rule: Rule | null) => void;
  snooze: (id: string) => void;
  logIncome: (amt: number, type: string) => void;
  /** Logs spending. Returns messages to show, and how much spare change is ready to deposit (0 if not enough yet). */
  logSpend: (cat: SpendCat, amt: number, memo: string) => { msgs: string[]; roundupReady: number };
  /** After the round-up deposit went through: take it off the pending change and remember the transaction. */
  roundupDone: (amount: number, txId: string) => void;
  setBudgets: (b: Partial<Record<SpendCat, number>>) => void;
  readNotes: () => void;
  wipe: () => void;
}

type State = Persisted & Actions;

const countUnread = (notes: Note[]) => notes.filter((n) => !n.read).length;

export const useApp = create<State>()(
  persist(
    (set, get) => {
      const now = () => Date.now();

      const note = (S: Persisted, text: string, kind: NoteKind = 'info') => {
        S.notes = [{ id: uid(), ts: now(), text, kind, read: false, local: true }, ...S.notes].slice(0, 120);
        S.unread = countUnread(S.notes);
      };
      const draft = (): Persisted => {
        const s = get();
        return {
          user: s.user, pin: s.pin, prefs: { ...s.prefs, roundup: { ...s.prefs.roundup } },
          pockets: s.pockets, txns: s.txns, budgets: { ...s.budgets }, badges: [...s.badges], alerts: { ...s.alerts },
          notes: s.notes, unread: s.unread, firstDone: s.firstDone, roundups: [...s.roundups],
        };
      };
      const queued: Celebration[] = [];
      const checkBadges = (S: Persisted, celebrate = true) => {
        for (const c of CHALLENGES) {
          if (!S.badges.includes(c.id) && c.val(S, now()) >= c.goal) {
            S.badges = [...S.badges, c.id];
            if (celebrate) { queued.push({ type: 'badge', id: c.id }); note(S, `Badge earned: ${c.name}.`, 'win'); }
          }
        }
      };
      const commit = (S: Persisted, celebrate = true) => {
        checkBadges(S, celebrate);
        set({ ...S, queue: [...get().queue, ...queued.splice(0)] });
      };

      return {
        ...fresh(),
        queue: [],
        now,
        takeQueue: () => { const q = get().queue; set({ queue: [] }); return q; },

        createAccount: (user, pin, prefs) => {
          const S = { ...fresh(), user, pin, prefs: { ...prefs, biometrics: prefs.biometrics ?? false, roundup: { ...fresh().prefs.roundup } } };
          note(S, `Welcome to Xtramonie, ${firstName(user.name)}! Create a goal and make your first deposit to start your streak.`);
          set({ ...S, queue: [] });
        },
        updateUser: (u) => set({ user: u }),
        setPin: (pin) => set({ pin }),
        setPrefs: (p) => { const S = draft(); S.prefs = { ...S.prefs, ...p }; commit(S); },

        applyServer: (d, celebrate) => {
          const S = draft();
          const old = new Map(S.pockets.map((p) => [p.id, p]));
          // Keep what only this device knows: snoozed reminders and percentage rules.
          S.pockets = d.pockets.map((p) => {
            const o = old.get(p.id);
            if (!o) return p;
            return { ...p, snooze: o.snooze, rule: p.rule ?? (o.rule?.type === 'percent' ? o.rule : null) };
          });
          if (celebrate) {
            for (const p of S.pockets) {
              const o = old.get(p.id);
              const fresh = p.ms.filter((m) => o && !o.ms.includes(m));
              if (fresh.length) queued.push({ type: 'milestone', name: p.name, m: Math.max(...fresh) });
            }
          }
          const tagged = new Set(S.roundups);
          const serverTx = d.txns.map((t) => (tagged.has(t.id) ? { ...t, kind: 'roundup' as const, sub: 'Round-up · spare change' } : t));
          const localTx = S.txns.filter((t) => t.kind === 'income' || t.kind === 'spend');
          S.txns = [...serverTx, ...localTx].sort((a, b) => b.ts - a.ts);
          // Server notes keep their read state; this device's own notes stay too.
          S.notes = [...d.notes, ...S.notes.filter((n) => n.local)].sort((a, b) => b.ts - a.ts).slice(0, 120);
          S.unread = countUnread(S.notes);
          S.firstDone = S.txns.some(isDeposit);
          if (S.prefs.roundup.pocket && !S.pockets.some((p) => p.id === S.prefs.roundup.pocket)) {
            S.prefs.roundup.pocket = S.pockets.find((p) => p.cat === 'flex')?.id ?? null;
          }
          commit(S, celebrate);
        },
        setLocalRule: (pocketId, rule) => {
          const S = draft();
          S.pockets = S.pockets.map((p) => (p.id === pocketId ? { ...p, rule } : p));
          commit(S);
        },
        snooze: (id) => { const S = draft(); S.pockets = S.pockets.map((p) => (p.id === id ? { ...p, snooze: ymd(now()) } : p)); commit(S); },

        logIncome: (amt, type) => {
          const S = draft();
          S.txns = [{ id: uid(), ref: 'On this device', ts: now(), kind: 'income', title: type, sub: 'Income logged', amt, pocket: null } as Tx, ...S.txns];
          commit(S);
        },
        logSpend: (cat, amt, memo) => {
          const S = draft(); const msgs: string[] = [];
          S.txns = [{ id: uid(), ref: 'On this device', ts: now(), kind: 'spend', cat, title: SPEND[cat].label, sub: memo || 'Spending', amt, pocket: null } as Tx, ...S.txns];
          let roundupReady = 0;
          const r = S.prefs.roundup;
          if (r.on) {
            const diff = round2(Math.ceil(amt / r.to) * r.to - amt);
            if (diff > 0) {
              r.pending = round2((r.pending ?? 0) + diff);
              msgs.push(`${naira(diff)} spare change put aside (${naira(r.pending)} so far)`);
              if (r.pending >= 1000) roundupReady = Math.floor(r.pending);
            }
          }
          const lim = S.budgets[cat];
          if (lim) {
            const m = monthSpend(S, now(), cat), k = monthKey(now()) + ':' + cat, label = SPEND[cat].label.toLowerCase();
            if (m > lim && !S.alerts[k + ':100']) { S.alerts[k + ':100'] = true; const t = `Over your ${label} limit: ${naira(m)} of ${naira(lim)} this month.`; note(S, t, 'alert'); msgs.push(t); }
            else if (m >= lim * 0.8 && m <= lim && !S.alerts[k + ':80']) { S.alerts[k + ':80'] = true; const t = `Heads up: ${Math.round((m / lim) * 100)}% of your ${label} limit is used.`; note(S, t, 'alert'); msgs.push(t); }
          }
          commit(S);
          return { msgs, roundupReady };
        },
        roundupDone: (amount, txId) => {
          const S = draft();
          S.prefs.roundup.pending = round2(Math.max(0, (S.prefs.roundup.pending ?? 0) - amount));
          S.roundups = [...S.roundups, txId];
          S.txns = S.txns.map((t) => (t.id === txId ? { ...t, kind: 'roundup', sub: 'Round-up · spare change' } : t));
          commit(S);
        },
        setBudgets: (b) => {
          const S = draft();
          for (const k of Object.keys(SPEND) as SpendCat[]) {
            if (b[k] !== S.budgets[k]) for (const a of Object.keys(S.alerts)) if (a.includes(':' + k + ':')) delete S.alerts[a];
          }
          S.budgets = b; commit(S);
        },
        readNotes: () => { const notes = get().notes.map((n) => (n.read ? n : { ...n, read: true })); set({ notes, unread: 0 }); },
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
