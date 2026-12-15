# Xtramonie (React + Vite + TypeScript + Tailwind)

The front-end prototype of Xtramonie, built from PRD v1.0. Two themes from the design canvas:

- **Clean** (light): white, black type, one yellow accent
- **Midnight** (dark): near-black, electric blue, mint for gains

Users switch in **Profile → Appearance** (Auto follows the phone).

> Prototype only: data is saved in the browser (localStorage). OTP, PIN, bank and payments are simulated.
> Real deposits need a licensed custody and payments partner first (PRD §4.0).

## Stack

| Tool | Why |
|---|---|
| React 19 + TypeScript | Components with types that catch mistakes early |
| Vite | Fast dev server and build |
| Tailwind CSS v4 | Styling with utility classes; theme colours come from CSS variables |
| zustand | Small, simple global state (with `persist` for localStorage) |
| motion (Framer Motion) | Screen transitions, progress animations, sheets, confetti |
| lucide-react | Icons |

## Run it

```bash
npm install
npm run dev        # open the URL it prints (usually http://localhost:5173)
npm run build      # type-checks, then builds to dist/
npm run preview    # serves dist/ to check the build
```

## Folder map

```
src/
  index.css            Design tokens for Clean and Midnight + Tailwind theme. Start here for any colour change.
  main.tsx             Mounts the app
  App.tsx              Shell: theme, screen switching + slide transitions, bottom nav, sheets, toasts, celebrations
  lib/
    format.ts          Money (naira), dates, small helpers. Pure functions.
    constants.ts       Categories, frequencies, payment sources, limits (₦2,000 first deposit, OTP…)
    savings.ts         Savings maths: suggested amounts, projections, streaks, fees, badges. Pure functions.
  store/
    types.ts           Data model (User, Pocket, Rule, Tx, Note, Prefs…)
    app.ts             useApp: all saved data + every action that changes it (deposit, withdraw, logSpend…)
    ui.ts              useUi: current screen, back stack, session lock, sheet, toast
  components/
    ui/                Design-system pieces: Button, Field, AmountInput, Chip, OptionCard, Switch,
                       Screen, TopBar, Card, Rows, Hint, ProgressBar, ProgressRing, Sparkline, Sheet, Toast, Confetti
    PocketCard.tsx     A goal/pocket summary card
    TxList.tsx         Transaction row and day-grouped list
  screens/
    Onboarding.tsx     PRD Flow 1: Welcome, SignUp, Verify, Prefs (+ Processing)
    Pin.tsx            PIN pad for create / confirm / login / approve / change
    Home.tsx           Dashboard (Epic C)
    Pockets.tsx        Goals list, goal detail, PRD Flow 2 (new goal) and Flow 4 (SmartSave)
    Money.tsx          PRD Flow 3 (save), Flow 5 (withdraw), income, spending, receipt, activity
    Insights.tsx       Spending by category, limits, saved vs planned, round-ups, streaks and badges
    Profile.tsx        Profile, appearance, personal details, notifications, log out
```

## How things connect

1. A **screen** reads data with `useApp()` and the current route with `useUi()`.
2. To change server data it calls a function in **`store/remote.ts`** (for example `await deposit(pocketId, 5000, 'bank', key)`).
   Each function calls the server through `lib/api.ts`, then runs `sync()`, which fetches pockets, SmartSave rules,
   history and notifications and hands them to `applyServer()` in `store/app.ts`.
3. Things the server doesn't have yet (income, spending, budgets, round-up change, percentage SmartSave, badges) are
   **actions in `store/app.ts`** and stay on the device.
4. It moves between screens with `useUi().go('pocket', { id })`, `back()` or `reset('home')`.
5. Money actions that need approval go through `useUi().auth(fn, why)`, which shows the PIN screen first and passes the PIN to `fn`.
6. Milestones (from the server) and badges queue celebrations; `App.tsx` shows them when you are back on a normal screen.

To add a screen: make the component in `screens/`, add its name to `ScreenName` in `store/ui.ts`, and register it in `SCREENS` in `App.tsx`.

## Theming

Every colour is a semantic token (`bg`, `surface`, `ink`, `muted`, `primary`, `accent`, `pos`, `warn`, `danger`…) defined twice in `index.css`: once for `[data-theme=clean]`, once for `[data-theme=midnight]`. Use the Tailwind classes (`bg-surface`, `text-muted`, `bg-primary`…) and never hard-code a hex in a component. For a one-off difference between themes use the `dark:` variant.

## Splitting the work

| Person | Owns |
|---|---|
| Onboarding and security | `screens/Onboarding.tsx`, `screens/Pin.tsx` |
| Goals and SmartSave | `screens/Pockets.tsx`, goal/rule actions in `store/app.ts` |
| Money movement | `screens/Money.tsx`, deposit/withdraw actions |
| Insights and motivation | `screens/Home.tsx`, `screens/Insights.tsx`, `lib/savings.ts` |
| Design system | `index.css`, `components/ui/*` |

## The backend

- Server: https://github.com/umarmusisi/xtramonie-api (guide: `docs/FRONTEND_GUIDE.md`). Live: https://xtramonie-api.onrender.com/health
- The app uses the live server by default. To use another one (for example the backend running on your laptop),
  create a file `.env.local` with `VITE_API_URL=http://localhost:3000/api/v1` and restart `npm run dev`.
- Money is sent in **kobo** (`toKobo` / `fromKobo` in `lib/api.ts`); screens always work in naira.
- Deposits and withdrawals send an `Idempotency-Key`, made once per review screen, so a retry never charges twice.
- The free server sleeps after 15 minutes: the app wakes it on start and shows a banner while it does.
- Logins last 8 hours; after that the app sends the person to **Log in** and keeps their data.
- Sign-up: the test server returns the 6-digit code (`devOtp`) and the Verify screen shows it, because no SMS is sent yet.

## Testing tips

- Use a new email and phone number for each test account (the server rejects duplicates).
- Payments are simulated by the server and always succeed.
