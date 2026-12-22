// The app shell: theme, screen switching with slide transitions, bottom nav, sheets, toasts and celebrations.
import clsx from 'clsx';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Award, ChartColumn, Coins, House, List, Plus, ReceiptText, Star, Target, User, Wallet } from 'lucide-react';
import { useEffect, useState, type ComponentType } from 'react';
import { Button } from './components/ui/Button';
import { Logo } from './components/Logo';
import { Confetti, Sheet, Toast } from './components/ui/Overlays';
import { CHALLENGES } from './lib/savings';
import { setOnUnauthorized, token, wakeServer } from './lib/api';
import { sync } from './store/remote';
import { useApp } from './store/app';
import { TABS, useUi, type ScreenName } from './store/ui';
import { ForgotPassword, Login, Prefs, ResetPassword, Processing, SignUp, Verify, Welcome } from './screens/Onboarding';
import { Pin } from './screens/Pin';
import { Home } from './screens/Home';
import { GoalNew, PocketDetail, Pockets, SmartSave } from './screens/Pockets';
import { Activity, Income, Receipt, Save, Spend, Withdraw } from './screens/Money';
import { Insights, Rewards } from './screens/Insights';
import { EditProfile, Notes, Profile } from './screens/Profile';

const SCREENS: Record<ScreenName, ComponentType> = {
  welcome: Welcome, signup: SignUp, verify: Verify, login: Login, forgot: ForgotPassword, reset: ResetPassword, pin: Pin, prefs: Prefs, processing: Processing,
  home: Home, pockets: Pockets, insights: Insights, profile: Profile,
  pocket: PocketDetail, goalNew: GoalNew, smart: SmartSave, save: Save, withdraw: Withdraw, income: Income, spend: Spend,
  receipt: Receipt, activity: Activity, rewards: Rewards, notes: Notes, editProfile: EditProfile,
};
const PUBLIC: ScreenName[] = ['welcome', 'signup', 'verify', 'login', 'forgot', 'reset', 'pin', 'prefs', 'processing'];

function useTheme() {
  const mode = useApp((s) => s.prefs.mode);
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = mode === 'dark' || (mode === 'system' && mq.matches);
      document.documentElement.dataset.theme = dark ? 'midnight' : 'clean';
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#07120D' : '#D0F4E0');
    };
    apply(); mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [mode]);
}

function BottomNav() {
  const { route, go, openSheet } = useUi();
  const tab = (name: ScreenName, label: string, Icon: typeof House) => (
    <button onClick={() => go(name)} aria-current={route.name === name ? 'page' : undefined}
      className={clsx('relative flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition', route.name === name ? 'text-ink dark:text-accent' : 'text-muted')}>
      {route.name === name && <motion.span layoutId="tab-dot" className="absolute -top-px h-[3px] w-7 rounded-b bg-ink dark:bg-primary" />}
      <Icon size={22} strokeWidth={route.name === name ? 2.4 : 1.9} />{label}
    </button>
  );
  return (
    <nav aria-label="Main" className="desk:hidden grid h-20 shrink-0 grid-cols-5 items-center border-t border-line bg-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
      {tab('home', 'Home', House)}
      {tab('pockets', 'Goals', Wallet)}
      <button aria-label="Quick actions" onClick={() => openSheet(<QuickActions />)}
        className="mx-auto -mt-7 grid size-[60px] place-items-center rounded-full border-[5px] border-bg bg-ink text-bg shadow-xl transition hover:rotate-90 dark:bg-primary dark:text-on-primary"><Plus size={28} /></button>
      {tab('insights', 'Insights', ChartColumn)}
      {tab('profile', 'Profile', User)}
    </nav>
  );
}

/** The desktop menu: replaces the bottom bar on wide screens (1024px and up). */
function Sidebar() {
  const { route, go, openSheet } = useUi();
  const item = (name: ScreenName, label: string, Icon: typeof House) => {
    const on = route.name === name;
    return (
      <button key={name} onClick={() => go(name)} aria-current={on ? 'page' : undefined}
        className={clsx('flex h-12 items-center gap-3 rounded-2xl px-4 font-display text-[15px] font-bold transition', on ? 'bg-surface text-ink dark:text-accent' : 'text-muted hover:bg-surface')}>
        <Icon size={21} strokeWidth={on ? 2.4 : 1.9} />{label}
      </button>
    );
  };
  return (
    <aside aria-label="Main" className="hidden w-64 shrink-0 flex-col gap-1.5 overflow-y-auto border-r border-line bg-bg px-4 py-6 desk:flex">
      <Logo className="mb-5 h-24 w-28 rounded-2xl object-left" />
      {item('home', 'Home', House)}
      {item('pockets', 'Goals', Wallet)}
      {item('insights', 'Insights', ChartColumn)}
      {item('profile', 'Profile', User)}
      <button onClick={() => openSheet(<QuickActions />)}
        className="mt-4 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink px-4 font-display text-[15px] font-bold text-bg transition hover:opacity-90 dark:bg-primary dark:text-on-primary">
        <Plus size={20} />Quick actions
      </button>
    </aside>
  );
}

function QuickActions() {
  const go = useUi((s) => s.go);
  const items: [ScreenName, typeof Plus, string, string][] = [
    ['save', Plus, 'Save money', 'Into any pocket'], ['goalNew', Target, 'New goal', 'With a suggested plan'],
    ['spend', ReceiptText, 'Log spending', 'Round-ups and limits'], ['income', Coins, 'Log income', 'Runs % SmartSaves'],
    ['withdraw', ArrowUpRight, 'Withdraw', 'Rules shown first'], ['activity', List, 'Activity', 'Search everything'],
  ];
  return (
    <>
      <h2 className="font-display text-xl font-extrabold">What would you like to do?</h2>
      <div className="grid grid-cols-2 gap-2.5">
        {items.map(([to, I, t, s]) => (
          <button key={to} onClick={() => go(to)} className="card items-start gap-1 p-4 text-left transition hover:-translate-y-0.5">
            <span className="mb-1 grid size-10 place-items-center rounded-xl bg-accent text-on-accent dark:bg-primary/20 dark:text-accent"><I size={20} /></span>
            <b className="font-display">{t}</b><small className="text-xs text-muted">{s}</small>
          </button>
        ))}
      </div>
    </>
  );
}

/** Shows milestone and badge celebrations once the person is back on a normal screen. */
function useCelebrations(setBurst: (n: number) => void) {
  const queue = useApp((s) => s.queue), routeName = useUi((s) => s.route.name);
  useEffect(() => {
    if (!queue.length || routeName === 'processing' || routeName === 'pin') return;
    const q = useApp.getState().takeQueue();
    const ms = q.filter((x) => x.type === 'milestone').sort((a, b) => (b.type === 'milestone' ? b.m : 0) - (a.type === 'milestone' ? a.m : 0))[0];
    const badges = q.filter((x) => x.type === 'badge').map((x) => CHALLENGES.find((c) => x.type === 'badge' && c.id === x.id)!).filter(Boolean);
    setBurst(Date.now()); try { navigator.vibrate?.(60); } catch { /* not supported */ }
    const { openSheet, closeSheet, go } = useUi.getState();
    openSheet(
      <>
        <motion.span initial={{ scale: 0.3 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 12 }}
          className="mx-auto mt-2 grid size-24 place-items-center rounded-full bg-accent text-on-accent shadow-[0_0_0_12px] shadow-accent/25 dark:bg-primary dark:text-on-primary">
          {ms ? <Star size={44} /> : <Award size={44} />}
        </motion.span>
        {ms && ms.type === 'milestone' ? (
          <>
            <h2 className="text-center font-display text-[28px] font-extrabold">{ms.m === 100 ? 'Goal reached!' : `${ms.m}% milestone!`}</h2>
            <p className="text-center text-muted">{ms.m === 100 ? `You did it: ${ms.name} is fully funded.` : `${ms.name} is ${ms.m}% of the way there. Showing up is what counts.`}</p>
            {badges.length > 0 && <p className="text-center text-sm"><b>Also earned:</b> {badges.map((b) => b.name).join(', ')}</p>}
            <Button onClick={closeSheet}>Keep going</Button>
          </>
        ) : (
          <>
            <h2 className="text-center font-display text-[28px] font-extrabold">Badge earned</h2>
            <p className="text-center"><b>{badges[0]?.name}</b></p>
            <p className="text-center text-muted">{badges[0]?.desc}.{badges.length > 1 ? ` Plus ${badges.length - 1} more.` : ''}</p>
            <div className="grid grid-cols-2 gap-2"><Button variant="secondary" onClick={() => go('rewards')}>See badges</Button><Button onClick={closeSheet}>Nice</Button></div>
          </>
        )}
      </>,
    );
  }, [queue, routeName, setBurst]);
}

/** The free server sleeps after 15 minutes. Wake it as soon as the app opens and tell the person if it is slow. */
function useServer() {
  const { setServer, unlocked } = useUi();
  useEffect(() => {
    let done = false;
    const slow = setTimeout(() => { if (!done) setServer('waking'); }, 2500);
    wakeServer().then((ok) => { done = true; clearTimeout(slow); setServer(ok ? 'ok' : 'down'); });
    // When the login expires (after 8 hours), send the person to log in again.
    setOnUnauthorized(() => { const ui = useUi.getState(); ui.setUnlocked(false); ui.reset('login', { expired: true }); });
    return () => clearTimeout(slow);
  }, [setServer]);
  // While the app is open: refresh every minute and whenever the person comes back to the tab.
  useEffect(() => {
    if (!unlocked) return;
    const refresh = () => { if (document.visibilityState === 'visible') sync().catch(() => { /* shown on the next action */ }); };
    const t = setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', refresh); };
  }, [unlocked]);
}

function ServerBanner() {
  const { server, setServer } = useUi();
  if (server === 'ok') return null;
  const retry = () => { setServer('waking'); wakeServer().then((ok) => setServer(ok ? 'ok' : 'down')); };
  return (
    <div role="status" className={clsx('flex shrink-0 items-center justify-center gap-2 px-4 py-2 text-center text-xs font-bold', server === 'down' ? 'bg-danger-soft text-danger' : 'bg-accent text-on-accent dark:bg-primary dark:text-on-primary')}>
      {server === 'waking'
        ? <><span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />Waking up the server… the first load can take up to a minute.</>
        : <>Can't reach the server. <button className="underline" onClick={retry}>Try again</button></>}
    </div>
  );
}

export default function App() {
  useTheme();
  useServer();
  const { route, dir, unlocked, reset } = useUi();
  const user = useApp((s) => s.user);
  const [burst, setBurst] = useState(0);
  useCelebrations(setBurst);

  // On first load: someone still logged in goes to the PIN, everyone else to the welcome screen.
  useEffect(() => { if (useApp.getState().user && token.get()) reset('pin', { mode: 'login' }); }, [reset]);

  // Guard: private screens need an account, a login token and an unlocked session.
  const needsLogin = !PUBLIC.includes(route.name) || (route.name === 'prefs' && !route.params.onb) || (route.name === 'pin' && ['auth', 'old', 'change', 'change2'].includes(String(route.params.mode)));
  const blocked = needsLogin && (!user || !unlocked);
  useEffect(() => { if (blocked) reset(user && token.get() ? 'pin' : 'welcome', user && token.get() ? { mode: 'login' } : {}); }, [blocked, user, reset]);

  const showNav = unlocked && !blocked && !PUBLIC.includes(route.name); // the desktop side menu
  const Current = SCREENS[route.name];
  const key = route.name + JSON.stringify(route.params);
  return (
    <div className="relative mx-auto flex h-dvh max-w-[440px] flex-col overflow-hidden bg-bg text-ink transition-colors framed:mt-5 framed:h-[min(920px,calc(100dvh-40px))] framed:max-w-[480px] framed:rounded-[40px] framed:border framed:border-line framed:shadow-[0_40px_90px_-30px_rgba(0,0,0,.35)] desk:h-dvh desk:max-w-none desk:flex-row">
      {showNav && <Sidebar />}
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      <ServerBanner />
      <main className="no-scrollbar relative flex-1 overflow-y-auto overflow-x-hidden">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div key={key} custom={dir} className={clsx('mx-auto min-h-full w-full', showNav ? 'desk:max-w-[720px]' : 'desk:max-w-[480px]')}
            initial={dir === 0 ? { opacity: 0, y: 8 } : { opacity: 0, x: dir * 36 }} animate={{ opacity: 1, x: 0, y: 0 }} exit={{ opacity: 0, x: dir * -24 }}
            transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
            onAnimationStart={() => document.querySelector('main')?.scrollTo({ top: 0 })}>
            {!blocked && <Current />}
          </motion.div>
        </AnimatePresence>
      </main>
      {TABS.includes(route.name) && unlocked && <BottomNav />}
      </div>
      <Toast />
      <Sheet />
      <Confetti burst={burst} />
    </div>
  );
}
