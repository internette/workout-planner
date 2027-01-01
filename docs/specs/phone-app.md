# Phone app

_Last checked against the code: 2027-01-01._

## What it's for

Moonshot as an Android app (Android first), next to the web app. It adds what the web app can't do: home screen widgets, workouts that work fully without signal, and the Garmin watch. The web app stays as it is.

## Where you find it

- Installed on the phone from a test build for now. Not in Google Play yet.

## How it works

### Signing in

1. The app opens on the front door when signed out. It has the web's card: **Welcome back**, **Step back through**, "Your plan and your Chronicle are right where you left them.", then **Continue with Google** and **Continue with Apple** (outlined), and "No password to lose. We only ever read your name and email." under them.
2. Tapping a provider says **Opening Google…** (or Apple) and opens its sign-in page in the phone's browser. Signing in comes back to the app, signed in with the same account as the web app, so it shows the same plan.
3. A failed sign-in says what happened in the web's words: "Sign-in was cancelled. Try again when you are ready." or "Sign-in did not finish. Try again."
4. If the app isn't set up for sign-in yet, the front door says "Sign-in is not set up yet." in place of the buttons.
5. The app stays signed in by the web's rule: 30 days without opening it, a year at most. Its sign-in is kept in the phone's secure storage and renewed when it has under a minute left.
6. No signal while renewing isn't a sign-out: the app stays signed in and tries again later. Only a sign-in that's really over (refused, or gone) goes back to the front door.
7. The app reaches your data and the server's features (the coach, deleting the account) as you, with the same rules as the web (getting-in spec, rules 22–25).

### Signed in (for now)

8. The first screen greets you (**Welcome back, Sailor**, your first name from your sign-in; never your email), says **Signed in as** your email, and "Your plan comes to the phone app in the next update." **Sign out** (outlined) is at the bottom. It's there to prove sign-in end to end; the plan and the gym screens replace it in the next steps.
9. **Sign out** signs out of the app and clears its saved sign-in, even without signal.

### Looks

10. Everything is drawn from the design system's phone tokens: the same colors, spacing, corners and type sizes as the web. It follows the phone's light or dark setting, in pink until the color picked in Settings reaches the phone.
11. Buttons follow the web's levels: one solid button at most for the main action, outlined for the rest. Touch targets are at least 48 px tall.

### Same as the web app

12. For now the phone app matches the web app one to one: the same screens, words, buttons and flows, laid out for the phone. A screen comes to the phone as the web has it, not redrawn (see Decisions, 2027-01-01).
13. The phone builds your plan from your data with the web's own loading rules (shared, not copied), so both show the same workouts, ticks, programs and Chronicle, and the same fixes to old data are saved back.

## Words on screen

| Where | Words |
|-------|-------|
| Front door | "Welcome back", "Step back through", "Your plan and your Chronicle are right where you left them.", "Continue with Google", "Continue with Apple", "Opening Google…", "No password to lose. We only ever read your name and email." |
| Sign-in errors | "Sign-in was cancelled. Try again when you are ready.", "Sign-in did not finish. Try again.", "Sign-in is not set up yet." |
| First screen | "Welcome back, Sailor", "Signed in as …", "Your plan comes to the phone app in the next update.", "Sign out" |

## Decisions and why

- **2026-12-31:** a native app with Expo (TypeScript), Android first, for widgets, offline and the Garmin watch, in the same repository as the web app. Plan approved 2027-01-01.
- **2027-01-01:** widgets option B (Today and the week, turning into the current set during a workout) and watch option B (data plus sets on the watch, one buzz when rest ends) picked from the mockup.
- **2027-01-01:** the Android app is `app.moonshot.planner`. The phone's sign-in page opens in the phone's browser (not inside the app), which Google requires.
- **2027-01-01:** the app needs Android 8 or newer, because Auth0's Android sign-in library does.
- **2027-01-01:** the first screens mirror the web's front door and words; the phone's own screens get mockups before they're built.
- **2027-01-01:** Today, the live workout and Finish: option A, "same as the web app", picked from the mockup. Antoinette: for now the web app and the phone app should be 1:1. Over B (a full-screen set card with Done set at the bottom) and C (B plus swiping between exercises).

## Not doing

- A wrapper around the web app (see the getting-in spec).
- A workout notification that updates every second: it buzzed the watch (removed.md).

## Not yet checked

- Signing in with Google was tried on a Pixel on 2027-01-01 and works. Apple and signing out aren't phone-tested yet.
- iPhone: not planned yet.

## For developers

- The app: `apps/native` (Expo, Expo Router). It keeps its own install (`cd apps/native && npm ci`), because it uses a newer React than the web app. Metro reads `@moonshot/core/*` and `@moonshot/design-system/native` straight from `packages/` (`metro.config.js`).
- Sign-in: `react-native-auth0` (`src/auth/useSession.ts`; the rules in `src/auth/session.ts`, tested by the root `npm test`). Data and server calls: `src/api.ts` (Supabase with the ID token; the server with `Authorization: Bearer`).
- Settings (`app.config.ts`): on your computer in `.env.expo` at the repo's root (git ignores it; copy `.env.expo.example`), and in the Expo project's environment variables for cloud builds. Never in the repo: `AUTH0_DOMAIN`, `EXPO_PUBLIC_AUTH0_CLIENT_ID`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_API_URL`.
- The plan: which tables and columns are read (`PLAN_READS`) and how their rows become the plan (`planFromRows`) are in `packages/core/src/plan/`, used by the web app, its server and the phone. Each runs the reads with its own database client (`src/shared/planRows.ts` for the web and server, `apps/native/src/data/plan.ts` for the phone) and saves back the fixes `planFromRows` returns.
- Builds: `eas.json` (`preview` makes an installable APK). Checks: `npm run typecheck` in `apps/native`, and `npx expo export --platform android` bundles it.
