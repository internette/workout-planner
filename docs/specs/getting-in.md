# Getting in

_Last checked against the code: 2026-12-12._

## What it's for

Everything around reaching the app: the landing page and sign-in, staying signed in, the first-time welcome (customizing and the tour), installing it like an app, and working with no signal.

## Where you find it

- The landing page at `/welcome` for anyone signed out.
- The welcome, tour and install prompt the first time a new account opens the app.
- **Profile → Settings → Getting started** (Customize your experience, Take the tour) and **This device** (install) any time.
- The **Offline** pill at the top of every screen when there's no signal.

## How it works

### Landing and sign-in

1. The landing page explains the app (calendar, quests, ranks, the Chronicle) and offers **Google** and **Apple** sign-in (which ones are on is a server switch). "We only ever read your name and email." "Continuing accepts the terms and the privacy policy."
2. Sign-in errors say plainly what happened: "Sign-in was cancelled. Try again when you are ready.", "Sign-in did not finish. Try again."
3. Everything but the landing page, sign-in routes and shared program links needs sign-in.
4. **Staying signed in:** the session lasts 30 days without use and a year at most. A passing problem refreshing sign-in doesn't sign anyone out; the page retries.
5. If the sign-in really ends, a dialog says so and offers to sign back in; the plan and Chronicle stay where they were.

### First time

6. A new account gets a **welcome** once (per browser): **Customize your experience**, the **tour**, or neither.
7. **Customize your experience** is five questions, one step at a time, each with **Use defaults**: who they are and their color (**Who answers the call?**), **What will you train?**, **What do you have on hand?**, **When does training fit?**, and **Here's where to begin** (a built-in program picked from the answers, **Start this program**, or **Start with one workout**, with **Build with the coach** when no built-in fits and the coach is on; see the Coach spec). Then a send-off showing the first quest. Gold and Peach colors are only offered once their boss is beaten. The answers are saved as the profile; leaving with the defaults puts the color back.
8. **The tour:** seven stops lit up on the calendar and the nav, each explained in a bubble, then a send-off. Tapping what's lit up uses it and ends the tour. Escape leaves it. A stop whose thing isn't on screen is skipped.
9. A brand-new calendar shows **Plan your first workout** and **Start a program** (see the Calendar spec).

### Installing

10. After the plan has loaded, an **Install Moonshot** sheet may offer to add the app to the home screen ("Open it like an app: full screen, no browser bar, one tap away."). **Not now** waits before asking again; **Don't ask me again** is final ("We won't ask again. You can add Moonshot back from Profile → Settings.").
11. If the app was installed on this phone and then removed, it asks **Add Moonshot back?** once.
12. Profile → Settings → **This device** always offers to install, whatever was answered.
13. **The phone's own bars:** the status bar at the top is always the page color. While the phone tab bar is on screen, the page's body takes the tab bar's color (white in light, the card color in dark) and the screens on top keep the page color. On Android, Chrome paints the strip behind the gesture handle from the page's background, so it matches the tab bar instead of showing as a band of page color.

### No signal

14. The app opens with no signal, showing the last plan saved on this device.
15. Ticks, sets, Finish, "I did it", rides marked done, Chronicle entries Edit's saves of a workout on the calendar and the set sheet's "Use in later workouts too" (see the workout editor and live workout specs) wait on the phone and save when the connection is back. Last write wins.
16. A pill at the top of every screen says **"Offline · 4 waiting"**, then **"Saved"** for a moment once everything is saved.
17. Things that need the server (the coach, sharing, photos) say **"This needs a connection"**.
18. **A weak signal isn't offline.** The pill says Offline only when the phone itself says it has no connection, or something actually failed to get through. A plan that's just slow to load (a bar or two) shows the plan saved on this device for the moment, with no pill, and the real plan replaces it when it arrives.
19. While something couldn't get through but the phone still has a signal, the app tries again on its own: after 5 seconds, then 10, 20, 40, and every minute after that. The pill goes as soon as one gets through, without leaving and coming back to the app.
20. A save that gets through proves the connection works: the plan shown after it is the real one, with that change in it, never the older plan saved on this device.
21. A save that doesn't get through while the phone still has a signal says **"Your signal dropped before this could save. Try again in a moment."** What you were editing stays on screen to save again. With no connection at all it says "This needs a connection" as before.

### The phone app (coming)

22. The phone app signs in with the same **Google** and **Apple** accounts as the web app, so it shows the same plan. Signing in opens the provider's page in the phone's browser and comes back to the app.
23. It stays signed in by the same rule as the web app: 30 days without opening it, a year at most.
24. The server's own features (the coach, reading a photo of equipment, deleting the account) work from the phone app with its sign-in, the same as from the web app. A phone sign-in that has run out, or that isn't from Moonshot's phone app, is treated as signed out.
25. Until the phone app is set up in the sign-in settings, the server turns every phone sign-in away, and the web app is unchanged.

## Words on screen

| Where | Words |
|-------|-------|
| Landing | "First transformation", "Begin your ritual", "Plan your workouts, follow them set by set, and level up as you train.", "First time here?", "Get started", "Already sworn in?", "Sign in", "Welcome back" |
| Setup | "Customize your experience", "Use defaults", "Who answers the call?", "What will you train?", "What do you have on hand?", "When does training fit?", "Your first program", "Here's where to begin", "Start this program", "Start with one workout", "Build with the coach" |
| Tour | "Or follow a program", "Every exercise you finish moves it on. Settings are behind the gear." |
| Setup, last step | "Every exercise you finish moves you toward …" |
| Install | "Install Moonshot", "Not now", "Add Moonshot back?", "Add it back" |
| Offline | "Offline · 4 waiting", "Saved", "This needs a connection", "Your signal dropped before this could save. Try again in a moment." |

## Decisions and why

- **2026-11-08, PR #255:** stay signed in 30 days idle, a year at most; a passing refresh failure isn't a sign-out. Auth0's refresh-token settings are in place.
- **2026-12-10, PRs #303–#304:** offline support in the web app (no native app), with the header pill (option B).
- **2026-12-12:** the strip under the tab bar on Android showed as a pink band, because Chrome paints it in the page color and won't let an installed app draw there. Picked the phone's bars in the tab bar's color while it shows (option B) over a tab bar in the page color (A). A native wrapper wouldn't give a native tab bar either.
- **2026-12-12, after PR #368:** coloring the phone's bars through the browser's theme color turned the top bar white (not wanted) and didn't reach the bottom strip. Changed to: the top stays the page color, and the body takes the tab bar's color while it shows and the screens keep the pink page color (the user's call).
- **2026-12-29:** with two bars the app said Offline mid-workout. A plan slow to load, or a mistake in the app, counted as "offline", and after one dropped request nothing tried again until the app was left and reopened. Now only a real failure to get through counts, and it retries on its own. A sign-in check that gets no answer is tried again too, rather than throwing away ticks still waiting.
- **2026-12-31:** a native phone app (Expo, Android first) for widgets, better offline and the Garmin watch, in the same repository as the web app. The plan was approved on 2027-01-01.
- **2027-01-01:** the phone app sends its own sign-in (the Auth0 ID token, the same one Supabase already accepts) with each request to the server, rather than a new kind of token. The server checks that it was signed by Moonshot's Auth0, is for the phone app, and hasn't run out. No database change.

## Not doing

- A wrapper around the web app: the phone app is built natively instead (see the decision of 2026-12-31). The web app stays either way.

## Not yet checked

- Phone-tested through PR #313 (2026-12-10), which covers offline.
- The phone's bars matching the tab bar: not phone-tested.

## For developers

- Sign-in: `src/middleware.ts`, `src/backend/auth0/` (session lengths in `client.ts`; the phone app's sign-in in `phone.ts` and `caller.ts`, token checks in `jwt.ts`), `/api/token`; providers in `vendors.config.ts` and `src/shared/auth.ts`. Landing: `features/auth/`.
- Setup and tour: `features/setup/` (`packages/core/src/setup/suggest.ts` picks the program), `features/tour/` (seen flag in localStorage).
- Install: `features/install/` (`installOffer.ts` keeps the answer in localStorage).
- The phone's bars: `planner/TabBar.tsx` sets `data-tabbar` on `<html>` while it's shown; `html[data-tabbar] body` in `src/app/planner.css` paints the body in the surface color; `PlannerView`'s page wrapper paints the canvas.
- Offline: service worker, plan rows in IndexedDB, waiting queue in `planner/store` (`queueWaiting` / `flushWaiting`), `planner/SyncPill.tsx`.
