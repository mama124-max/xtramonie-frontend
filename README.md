# Xtramonie: Front-end

**Make saving a habit, not a struggle.**

Xtramonie is a savings app that helps people in Nigeria build a steady saving habit: small amounts, clear goals,
automatic saving and visible progress. This repository is the **front-end** (the app people use), built for the
BeTechified capstone (Advanced Class, Group 3, Sep '26).

| | |
|---|---|
| **Live app** | https://xtramonie.vercel.app |
| **Front-end repo** | https://github.com/mama124-max/xtramonie-frontend |
| **Backend repo** | https://github.com/umarmusisi/xtramonie-api |
| **Front-end developer** | Mama S. Ceesay |
| **Backend developers** | Umar Musisi, Momodu Unique Rekiya |
| **Product manager** | Chioma Ezeuba |

> This is a test version. Payments are simulated by the server, so no real money moves.
> Real deposits need a licensed custody and payments partner first (PRD §4.0).

---

## Screenshots

| Welcome | Dashboard | Dashboard (Midnight theme) |
|---|---|---|
| ![Welcome](docs/screenshots/01-welcome.png) | ![Dashboard](docs/screenshots/02-home.png) | ![Dashboard, dark](docs/screenshots/02-home-dark.png) |

| Goals | Goal detail and SmartSave | Review a deposit | Review a withdrawal |
|---|---|---|---|
| ![Goals](docs/screenshots/03-goals.png) | ![Goal detail](docs/screenshots/04-goal-detail.png) | ![Save](docs/screenshots/05-save-review.png) | ![Withdraw](docs/screenshots/06-withdraw-review.png) |

---

## Tech stack

| Tool | What it does here |
|---|---|
| **React 19 + TypeScript** | The screens, built from small reusable components. TypeScript catches mistakes before the app runs. |
| **Vite** | Fast development server and production build. |
| **Tailwind CSS v4** | Styling. Every colour is a design token in `src/index.css`, using the Xtramonie green brand palette (`#1A4D3A` `#3A6D5A` `#5A8D7A` `#7ACDA9` `#A5E6CC` `#D0F4E0`), in two themes: **Clean** (light) and **Midnight** (dark). |
| **zustand** | App state: what's on screen and the data from the server. |
| **motion** | Screen transitions, progress animations, celebrations. |
| **lucide-react** | Icons. |
| **Fetch API** | Talks to the backend REST API (`src/lib/api.ts`). |
| **Vercel** | Hosting. Every push to `main` updates the live app automatically. |

---

## Key features implemented

Mapped to the PRD's user flows (§5.0) and user stories.

**Flow 1: Onboarding**
- Sign up with name, email, country from an A to Z list with dial codes (for example Nigeria +234 or The Gambia +220), phone number and password, with checks on every field.
- 6-digit verification code (shown on screen in this test version, since no SMS is sent yet), with a **Send a new code** button (60-second wait, as the server requires). If sign-up or log-in finds an account that was never verified, the app offers a new code too.
- Create a 4-digit PIN (it also approves withdrawals on the server), then choose an income pattern and saving rhythm.
- Log in with email and password; the PIN unlocks the app; fingerprint/Face ID option (demo).
- **Forgot password**: enter your email, then the 6-digit code and a new password; after the reset the person logs in again (the server signs out every old session).
- **Profile settings**: change your name and monthly income (optional), and your income pattern in Saving preferences. These are saved on the server (`PATCH /auth/me`). Email and phone are shown but locked, because changing them needs a new verification.

**Flow 2: Savings goals**
- Create a goal: category, name, target amount, target date, frequency, flexible or locked.
- The app suggests how much to save each day, week or month to reach the goal on time.
- Goal page: progress ring, 25 / 50 / 75 / 100% milestones, projected finish date, on-track or behind.

**Flow 3: Save money**
- Choose a pocket, amount and payment method (bank transfer, debit card, wallet), review, then confirm with PIN.
- Minimum ₦1,000. Receipt with reference number. Milestone and badge celebrations.

**Flow 4: SmartSave (automatic saving)**
- A fixed amount daily, weekly or monthly (run by the server), with pause, resume and edit.
- A percentage of each income you log, for irregular pay (for freelancers and small business owners).

**Flow 5: Withdraw**
- Rules, lock period and fee shown *before* confirming (from the server's withdrawal preview).
- Confirm with PIN; locked goals can't be withdrawn before their date.

**Progress and motivation (Epics C–E)**
- Dashboard with total savings, weekly plan, saving streak and goal progress.
- Notifications from the server (saved, milestone reached, withdrawal, missed saving).
- Spending log, monthly spending limits with 80% and 100% alerts, round-ups that save spare change.
- Insights: spending by category, saved vs planned (last 4 weeks), badges.
- Transaction history with search and filters.

**Quality**
- **Responsive**: small phones (320px) to large desktops. Phones use the full screen; tablets show the app as a phone-shaped card; desktops (1024px and wider) get a side menu and a wider content column. The PIN pad, money amount and forms resize to fit short and narrow screens. Can be installed to the home screen.
- The Xtramonie brand logo is on the welcome, log-in, PIN and home screens, and is the browser tab icon.
- Clear loading and error states, including a "Waking up the server" banner (the free server sleeps).
- Every deposit and withdrawal sends an `Idempotency-Key`, so a retry or double tap can never charge twice.
- Logins expire after 8 hours; the app then asks the person to log in again and keeps their data.

---

## How it works

```
  Screens (src/screens)          what people see and tap
        │ call
        ▼
  store/remote.ts                one function per server action (login, deposit, withdraw, saveRule…)
        │ uses
        ▼
  lib/api.ts                     sends the request, adds the login token, turns naira into kobo,
        │                        and turns server errors into messages people understand
        ▼
  Xtramonie API (Node.js, Express, MongoDB on Render)
        │ answers
        ▼
  sync() → store/app.ts          saves the fresh data; every screen updates on its own
```

- **Money**: the server counts in kobo (₦1 = 100 kobo); the screens always show naira.
- **On the server**: accounts (sign-up, codes, log-in, password reset, profile), pockets and goals, deposits, withdrawals, SmartSave rules, history, notifications.
- **On the device only**: income and spending logs, limits, round-up change and badges (not in the backend MVP yet).
  The money they save (percentage SmartSave, round-ups) is sent to the server as normal deposits.

### Folder map

```
src/
  lib/api.ts          The one place that talks to the server
  components/Logo.tsx The brand logo comes from public/xtramonie-logo.png (light theme) and public/xtramonie-logo-dark.png (Midnight theme)
  lib/savings.ts      Savings maths: suggestions, projections, streaks, badges (pure functions)
  lib/format.ts       Money and date formatting
  lib/constants.ts    Categories, frequencies, payment methods, limits
  store/remote.ts     Server actions + sync()
  store/app.ts        App data (useApp)
  store/ui.ts         Navigation, PIN approval, sheets, toasts (useUi)
  store/types.ts      Data shapes
  components/ui/      Design system: Button, Field, AmountInput, Chip, Card, ProgressRing, Sheet, Toast…
  screens/            Onboarding, Pin, Home, Pockets (goals + SmartSave), Money (save, withdraw, receipts),
                      Insights, Profile
  index.css           Design tokens for the Clean and Midnight themes
```

---

## Run it locally

```bash
npm install
npm run dev        # open http://localhost:5173
npm run build      # type-check and build to dist/
```

The app uses the live backend by default. To use another server (for example the backend running on your own
computer), copy `.env.example` to `.env.local`, set `VITE_API_URL`, and restart `npm run dev`.

**Testing tips**: use a new email and phone number for each test account; the 6-digit code appears on screen;
the first request after a quiet period can take about a minute while the free server wakes up.

---

## Next steps

- Change email or phone with re-verification, once the backend supports it.
- Show the "people like you" savings comparison (`GET /insights/benchmark`), which the backend already offers.
- Real SMS codes and a licensed payments partner (Paystack / Flutterwave) before real money.
- Move income, spending and round-ups to the server so they follow the person across devices.
- Analytics for the PRD's success metrics (weekly active savers, activation, SmartSave adoption).
