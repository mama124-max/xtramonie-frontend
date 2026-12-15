// Everything about the screen that is NOT saved: which screen is open, the session lock,
// the bottom sheet, toasts and form drafts that must survive a re-render.
import { create } from 'zustand';
import type { ReactNode } from 'react';

export type ScreenName =
  | 'welcome' | 'signup' | 'verify' | 'pin' | 'prefs' | 'processing'
  | 'home' | 'pockets' | 'insights' | 'profile'
  | 'pocket' | 'goalNew' | 'smart' | 'save' | 'withdraw' | 'income' | 'spend'
  | 'receipt' | 'activity' | 'rewards' | 'notes' | 'editProfile';

export type PinMode = 'new' | 'confirm' | 'login' | 'auth' | 'old' | 'change' | 'change2';

export interface Route { name: ScreenName; params: Record<string, string | boolean | undefined> }

export const TABS: ScreenName[] = ['home', 'pockets', 'insights', 'profile'];

interface Ui {
  route: Route;
  stack: Route[];
  dir: 1 | -1 | 0;
  unlocked: boolean;
  sheet: ReactNode | null;
  toast: { id: number; text: string } | null;
  /** Approve-with-PIN: what to do after the right PIN. */
  pending: (() => void) | null;
  /** Sign-up details kept while the person moves through onboarding. */
  signup: { name: string; email: string; phone: string; pin: string } | null;
  go: (name: ScreenName, params?: Route['params']) => void;
  back: (fallback?: ScreenName) => void;
  reset: (name: ScreenName, params?: Route['params']) => void;
  setUnlocked: (v: boolean) => void;
  openSheet: (n: ReactNode) => void;
  closeSheet: () => void;
  showToast: (text: string) => void;
  auth: (fn: () => void, why: string) => void;
  setSignup: (s: Ui['signup']) => void;
}

const isTab = (n: ScreenName) => TABS.includes(n);

export const useUi = create<Ui>()((set, get) => ({
  route: { name: 'welcome', params: {} },
  stack: [],
  dir: 0,
  unlocked: false,
  sheet: null,
  toast: null,
  pending: null,
  signup: null,
  go: (name, params = {}) => {
    const { route, stack } = get();
    // Switching tabs replaces the history; anything else is pushed on top of it.
    if (isTab(name)) set({ route: { name, params }, stack: [], dir: 0, sheet: null });
    else set({ route: { name, params }, stack: [...stack, route], dir: 1, sheet: null });
  },
  back: (fallback = 'home') => {
    const { stack } = get();
    const prev = stack[stack.length - 1];
    if (prev) set({ route: prev, stack: stack.slice(0, -1), dir: -1, sheet: null });
    else set({ route: { name: fallback, params: {} }, stack: [], dir: -1, sheet: null });
  },
  reset: (name, params = {}) => set({ route: { name, params }, stack: [], dir: 0, sheet: null }),
  setUnlocked: (v) => set({ unlocked: v }),
  openSheet: (n) => set({ sheet: n }),
  closeSheet: () => set({ sheet: null }),
  showToast: (text) => set({ toast: { id: Date.now(), text } }),
  auth: (fn, why) => { set({ pending: fn }); get().go('pin', { mode: 'auth', why }); },
  setSignup: (s) => set({ signup: s }),
}));
