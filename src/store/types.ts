// The shape of everything Xtramonie stores. In the real product these become API models.

export type Freq = 'daily' | 'weekly' | 'monthly';
export type PocketCat = 'emergency' | 'rent' | 'education' | 'gadget' | 'travel' | 'business' | 'other' | 'flex';
export type SpendCat = 'food' | 'transport' | 'data' | 'bills' | 'shopping' | 'fun' | 'family' | 'other';
export type Source = 'bank' | 'card' | 'ussd';
export type Income = 'salary' | 'irregular' | 'sales' | 'allowance';
export type Mode = 'system' | 'light' | 'dark';
export type TxKind = 'deposit' | 'smart' | 'roundup' | 'withdraw' | 'income' | 'spend';
export type NoteKind = 'info' | 'win' | 'smart' | 'alert';

export interface User { name: string; email: string; phone: string }

export type Rule =
  | { type: 'amount'; amount: number; freq: Freq; next: number; source: Source; active: boolean }
  | { type: 'percent'; percent: number; source: Source; active: boolean };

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

export interface Note { id: string; ts: number; text: string; kind: NoteKind }

export interface Prefs {
  income: Income;
  freq: Freq;
  mode: Mode;
  biometrics: boolean;
  roundup: { on: boolean; to: number; pocket: string | null };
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
  offset: number;        // demo time travel, in days
  firstDone: boolean;
  wd: Record<string, number>; // withdrawals per month
}

export type Celebration = { type: 'milestone'; name: string; m: number } | { type: 'badge'; id: string };
