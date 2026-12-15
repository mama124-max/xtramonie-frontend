// The shape of everything Xtramonie keeps in the app. Pockets, transactions and notifications
// come from the server (see store/remote.ts); income, spending and badges stay on this device.

export type Freq = 'daily' | 'weekly' | 'monthly';
export type PocketCat = 'emergency' | 'rent' | 'education' | 'gadget' | 'travel' | 'business' | 'other' | 'flex';
export type SpendCat = 'food' | 'transport' | 'data' | 'bills' | 'shopping' | 'fun' | 'family' | 'other';
export type Source = 'bank' | 'card' | 'wallet';
export type Income = 'salary' | 'irregular' | 'sales' | 'allowance';
export type Mode = 'system' | 'light' | 'dark';
export type TxKind = 'deposit' | 'smart' | 'roundup' | 'withdraw' | 'income' | 'spend';
export type NoteKind = 'info' | 'win' | 'smart' | 'alert';

export interface User { name: string; email: string; phone: string }

export type Rule =
  | { type: 'amount'; id: string; amount: number; freq: Freq; next: number; source: Source; active: boolean } // id: the server's rule id
  | { type: 'percent'; percent: number; source: Source; active: boolean }; // kept on this device

export interface Pocket {
  id: string;
  name: string;
  cat: PocketCat;
  target: number;        // 0 for the Flex pocket
  date: string;          // yyyy-mm-dd, '' for none
  freq: Freq;
  lock: 'flex' | 'locked';
  saved: number;
  created: number;
  rule: Rule | null;
  ms: number[];          // milestones already celebrated (25, 50, 75, 100)
  snooze?: string;       // yyyy-mm-dd the missed-saving nudge was dismissed
}

export interface Tx {
  id: string;
  ts: number;
  ref: string;
  kind: TxKind;
  title: string;
  sub: string;
  amt: number;           // always positive; kind says the direction
  pocket: string | null;
  cat?: SpendCat;
  rows?: [string, string][];
  status?: 'pending' | 'successful' | 'failed';
}

export interface Note { id: string; ts: number; text: string; kind: NoteKind; read?: boolean; local?: boolean }

export interface Prefs {
  income: Income;
  freq: Freq;
  mode: Mode;
  biometrics: boolean;
  /** Round-ups collect spare change here until there is enough for one deposit (the server minimum). */
  roundup: { on: boolean; to: number; pocket: string | null; pending: number };
}

export interface Persisted {
  user: User | null;
  pin: string;
  prefs: Prefs;
  pockets: Pocket[];
  txns: Tx[];
  budgets: Partial<Record<SpendCat, number>>;
  badges: string[];
  alerts: Record<string, true>;
  notes: Note[];
  unread: number;
  firstDone: boolean;
  roundups: string[];     // ids of server deposits that were round-ups
}

export type Celebration = { type: 'milestone'; name: string; m: number } | { type: 'badge'; id: string };
