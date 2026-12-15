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
    Profile.tsx        Profile, appearance, personal details, notifications, demo tools
```

## How things connect

1. A **screen** reads data with `useApp()` and the current route with `useUi()`.
2. It changes data only by calling an **action** in `store/app.ts` (for example `S.deposit(pocketId, amount, 'bank')`).
3. It moves between screens with `useUi().go('pocket', { id })`, `back()` or `reset('home')`.
4. Money actions that need approval go through `useUi().auth(fn, why)`, which shows the PIN screen first.
5. Actions queue milestone and badge celebrations; `App.tsx` shows them when you are back on a normal screen.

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

## Testing helpers (Profile screen)

- **Demo: move time forward** — +1 day / week / month, to see SmartSave runs, missed-saving reminders and streaks.
- **Demo: fill with a sample month** — adds income, spending, deposits and two limits so Insights has data.
- Demo verification code: `482913`.

## Moving to the real product

- Replace the actions in `store/app.ts` with API calls of the same names; `processDue` (SmartSave) becomes a server job.
- Keep money as integers (kobo) on the server.
- Never store a PIN in the browser; use the real auth service.
