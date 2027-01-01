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

### Calendar (Day view)

8. Signed in, the app opens on the Calendar's Day view, as the web has it (calendar spec, Day view): the dates row (the day as the title, arrows that step a day; away from today the title goes back to today), the week strip (Sunday to Saturday, each day with its status mark), the day's quest, the day's workouts and **+ Add workout**.
9. The workouts follow the calendar spec's rules 2, 4–8 with the same rules as the web (shared, not copied): one card open at a time, the others folded to rows with **Done**, **Under way** or **Not done**; each program's sessions under its name and place; the main button by where the workout stands (**Start workout**, **Open workout**, **Keep going** with **Start over**, **Write about it**, **View Chronicle entry**); **Do it today instead** on a day ahead or a missed day; up to three exercises with "+ N more". A rest day says "The city is quiet" and "No quest today. Rest is how the power comes back — or add a workout if you're feeling it." with **+ Add workout**.
10. Pulling down reloads the plan. If it can't be read, the screen says "Your workouts couldn’t be read just now. Try again in a moment." with **Try again**.
11. Today's lifting workout opens on the phone: its name, **Start workout** (which starts its clock, as on the web), **Keep going** (which carries the clock on) and **Open workout**. Until the phone has the screen any other button leads to (a ride or run, a day gone by or ahead, the Day view's Start over, Write about it, the Chronicle, adding a workout, a program), it opens the web app's Calendar in the phone's browser.
12. **Sign out** is a quiet link at the foot of the Day view until Profile comes to the phone. It signs out of the app and clears its saved sign-in, even without signal.

### Looks

13. Everything is drawn from the design system's phone tokens: the same colors, spacing, corners and type sizes as the web. It follows the phone's light or dark setting, in pink until the color picked in Settings reaches the phone.
14. Buttons follow the web's levels: one solid button at most for the main action, outlined for the rest. Touch targets are at least 48 px tall.

### Same as the web app

15. For now the phone app matches the web app one to one: the same screens, words, buttons and flows, laid out for the phone. A screen comes to the phone as the web has it, not redrawn (see Decisions, 2027-01-01).
16. The phone builds your plan from your data with the web's own loading rules (shared, not copied), so both show the same workouts, ticks, programs and Chronicle, and the same fixes to old data are saved back.
17. A workout's saves (ticks, each set's log, Finish, the Chronicle entry) write the same rows and columns as the web, built by the same shared rules, and **Done set** counts a set, logs it, ticks the exercise off with its last set and starts the rest with the web's own step, so a set done on either counts the same on both.
18. Today's workout page works out what it shows the way the web's does, from shared rules: the clock with Start, Pause and Resume, "2 of 5 done" and its line, the set card with Done set, Start set or Resume, the rest and a timed set counting down with +30 sec, "Just done" with Undo, ticking an exercise off or on from the list, and Finish workout once everything's done. The words are the web's.
19. The phone's workout page is the web's, top to bottom: **‹ Calendar** and **Edit** (which opens the web app for now), what kind of workout it is and its name, the day on its own line with **Today**, the workout card, a notice with **Undo** after ticking an exercise off or on (or "Set 1 of Bench Press put back, at 40 lb × 8." after Undo on a set), and the exercises, each with its line, "✦ New best", its tick, and its set dots with "Set 2 of 3". **Start over** asks first when something would be lost, with the web's words. When a rest runs out the card glows for 3 seconds with "Rest's over"; when a timed set's time is up, "Time's up, set done". Screen readers hear what the web announces.
20. Leaving the workout page keeps its clock, rest and sets where they were while the app is open. A tick or a set that can't be saved says "Your signal dropped before this could save. Try again in a moment."
21. **Finish** and **Finish workout** stop the clock and open the web's Finish sheet (live-workout spec, rules 36–38), worked out by the same shared rules: **Workout done**, the recap (Time, Sets or Exercises, Lifted), each new best by name, "N exercises aren't ticked off. They’ll stay that way.", and "Took 45 min" with **Change** (hours and minutes; 90 minutes rolls over to 1 h 30). **Keep going** closes it and the clock carries on as it was. **Save** records the workout and goes straight on, as on the web (chronicle spec, rule 6): to the writing page, with what was done above **How did that feel?**, the four moods, the five stars with their words, Notes (optional), **Save entry** and **Skip for now** (asking first if something's written); then to **Workout sealed**, with what was written and what was done, **Read this entry** (or **Write about it** when skipped), Up next, **See your progress** and **Back to calendar**. A workout already written about goes straight to Workout sealed. Read this entry, See your progress and an Up next that isn't today's lift open the web app for now. If the save doesn't go through, the sheet says so and the clock stays to finish from again.

## Words on screen

| Where | Words |
|-------|-------|
| Front door | "Welcome back", "Step back through", "Your plan and your Chronicle are right where you left them.", "Continue with Google", "Continue with Apple", "Opening Google…", "No password to lose. We only ever read your name and email." |
| Sign-in errors | "Sign-in was cancelled. Try again when you are ready.", "Sign-in did not finish. Try again.", "Sign-in is not set up yet." |
| Calendar | The calendar spec's Day view words, "The city is quiet", "Your workouts couldn’t be read just now. Try again in a moment.", "Try again", "Sign out" |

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
22. The exercise's sheet, as the web's (live-workout spec, rules 21, 28–30), worked out by the same shared rules: the pencil after "Set 2 of 3 · 40 lb × 8" and on each exercise in the list (not the one on the set card) opens it, with weight and reps (or a timed set's time) for every set still to do, **Sets and rest** folded to one line, **Fix sets already done (N)**, **Same for both sides** while the other side has sets to do, the typo check, Last time, then **Cancel** or **Save**. A finished exercise's pencil opens only its done sets, with **Save sets**. **Change** beside Undo on the set just done fixes that one set, with **Save set**. Sets and rest changed this way last for today's workout. In a program, **Use in later workouts too** (off each time the sheet opens) carries the change to the program's later workouts with that exercise, by as much as it moved from the plan ("Bench Press in 3 later workouts, through Jan 14."), and the notice says "Also in 3 later workouts." The phone sends it to the server, which saves it with the web's own code, so it needs a connection. The notice's **Undo** puts the sets still to do back and moves the later workouts back by as much.
23. **Swap**, as the web's (live-workout spec, rules 31–33), worked out by the same shared rules: on the set card and on each exercise not done yet, on today's workout before it's finished. The sheet has "For today only." with the muscles it matches, **Search the Spellbook**, up to five suggestions with what each needs and what was lifted on it last time, what the new one takes on, then **Cancel** or **Swap it**. It saves the same way the web does, on a copy of the workout for this day only, and the notice's **Undo** puts the old exercise back. **Scan another machine** is in the sheet too (rule 27).
24. The chimes, as the web's (live-workout spec, rules 20 and 24), with the same notes: a soft two-note chime when a rest runs out, a clearer three-note one when a timed set's time is up, and a buzz with each. A timed set's last three seconds tick softly and pulse, with the time in the deep accent; the pulse stays still with reduced motion. The sound mixes with music and never pauses or lowers it, and it plays only while the app is open. It plays at the phone's media volume. There's no switch to turn the chime off on the phone yet (the web's is in Settings).
25. The phone keeps the plan as last read, for each account on its own, so it opens with no signal on the last plan it read (getting-in spec, rule 14), and a fresh read takes its place as soon as one comes in. Today's workouts keep their clock, rest, timed set, sets done and ticks on the phone as well, so if Android closes the app mid-workout, opening it again carries on where it was. Workouts from other days start again from what was saved. Signing out forgets what the phone kept for that account.
26. Saving with no signal works as on the web (getting-in spec, rules 15–21): ticks and sets, Finish, the Chronicle entry, a swap and "Use in later workouts too" are kept on the phone first, for each account on its own, show straight away as saved, and are sent in order when they can be: at once, when the app comes back to the front, on **Try again**, and on their own after 5 seconds, then 10, 20, 40 and every minute. Finish and the Chronicle entry go on after a few seconds without an answer, so a weak signal never holds the screen. "Use in later workouts too" first works out each later workout's numbers and keeps them, then saves exactly those, so sending it again never moves them twice. At the top of each screen, **Offline · 4 waiting** shows while something couldn't get through, or the plan couldn't be read, and **Saved** for a moment once it all has; pressing it opens a sheet with what's waiting, by workout, how old the plan is, and **Try again**. A save the database turns away stops waiting and says so, with the web's words. Signing out forgets what was waiting for that account.
27. **Scan another machine** in the swap sheet, as the web's (live-workout spec, rule 32): **Take photo** or **Choose from photos**, then the photo with "Looking at your photo…" and the machine's name, and the coach's exercises for it in place of the suggestions, closest muscles first. **Take another** and **Remove** sit beside the photo, **Back to suggestions** under the picker. The photo is shrunk on the phone (longest side 1280 px), sent once to the same coach route and not kept, and counts as one coach request. What went wrong is said in the web's words. It needs a connection: with the Offline pill showing, the buttons are off and it says "Needs a connection. You can still search the Spellbook." The camera is asked for the first time it's used; if the person says no, it says to choose from photos or allow the camera in the phone's settings. The button shows even when the coach is turned off in the web's settings file; then it says reading photos is off.
28. **The home screen widget** (option B, first step: before a workout). Added from the phone's widget list as "Moonshot: today", about 4 × 3 and resizable. It shows "Today · Fri, Jan 1" with the streak ("12 day streak", counted as Progress counts it, shields and charms included), today's workout (the one under way, else the first not done) with "3 exercises · ~45 min", "1 of 3 done · ~45 min" or "Completed · 48 min", "+ 1 more today" when there are more, and **Start**, **Keep going** or **Open**, which opens that workout in the app. A rest day says "Rest day" and "Nothing planned. The streak holds." with no button. Under it, the week Sunday to Saturday, today marked, each day a filled dot when done, a ring when planned, half when partly done, a dash when missed and blank on a rest day. Tapping anywhere else opens the app. It follows the phone's light or dark setting, in the design system's colors. The app gives it today and the six days after each time the plan changes, so it stays right after midnight; what it shows is as of the last time the app was open. Signed out, it asks to sign in and shows nothing of the plan. During a workout it doesn't change yet (the current set with **Done set** is the next step).

## Not on the phone yet

- The Calendar's Week and Month views, the boss card, today's charm, the streak row and Your week in review, the Streak Ward question, Move up, and the brand-new account's welcome. The week strip's marks don't show streak shields yet.
- On the workout page: **Last time** opening the exercise's history, Edit, Move and Do it today, the boss card, and logging sets on a day gone by. On Workout sealed: **What you earned** (ranks, bosses, achievements) and the rank-up transformation. Write about it on the Day view still opens the web app. Readiness and Trials on the Finish sheet, and correcting a recorded time.
- The tab bar and the other tabs (Chronicle, Spellbook, Progress, Profile).
- The widget's workout mode: the current set with **Done set**, and "Resting" with the time rest ends.

## Not yet checked

- Signing in with Google was tried on a Pixel on 2027-01-01 and works. Apple and signing out aren't phone-tested yet.
- iPhone: not planned yet.

## For developers

- The app: `apps/native` (Expo, Expo Router). It keeps its own install (`cd apps/native && npm ci`), because it uses a newer React than the web app. Metro reads `@moonshot/core/*` and `@moonshot/design-system/native` straight from `packages/` (`metro.config.js`).
- Sign-in: `react-native-auth0` (`src/auth/useSession.ts`; the rules in `src/auth/session.ts`, tested by the root `npm test`). Data and server calls: `src/api.ts` (Supabase with the ID token; the server with `Authorization: Bearer`).
- Settings (`app.config.ts`): on your computer in `.env.expo` at the repo's root (git ignores it; copy `.env.expo.example`), and in the Expo project's environment variables for cloud builds. Never in the repo: `AUTH0_DOMAIN`, `EXPO_PUBLIC_AUTH0_CLIENT_ID`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_API_URL`.
- The Day view: `dayView` and `weekStrip` in `packages/core/src/calendar/day.ts` work out the quest, the cards and the week strip from the plan; the phone draws them (`app/home.tsx`, `src/calendar/DayCard.tsx`).
- The plan: which tables and columns are read (`PLAN_READS`) and how their rows become the plan (`planFromRows`) are in `packages/core/src/plan/`, used by the web app, its server and the phone. Each runs the reads with its own database client (`src/shared/planRows.ts` for the web and server, `apps/native/src/data/plan.ts` for the phone) and saves back the fixes `planFromRows` returns.
- Workout saves: `packages/core/src/plan/sessionSaves.ts` builds each save as rows and columns, and `packages/core/src/session/doneSet.ts` is the Done set step, and `packages/core/src/session/live.ts` works out today's workout page and its buttons' steps (`liveView`; the web's own page moves onto it later); the web (`src/frontend/data/planner/sessions.ts`, `features/session/sets.ts`) and the phone (`apps/native/src/data/sessions.ts`) send them with their own database client.
- The workout page: `apps/native/app/workout/[id].tsx` draws `liveView`, with `src/workout/WorkoutCard.tsx` and the ring in `src/workout/Countdown.tsx` (`react-native-svg`), the Finish sheet in `src/workout/FinishSheet.tsx`, and after it `app/write/[id].tsx` and `app/sealed/[id].tsx` (words from `packages/core/src/chronicle/afterFinish.ts`, which the web's Chronicle uses too), from `packages/core/src/session/finish.ts` (the web's Finish sheet uses it too). The plan and each workout's live state are kept once for every screen in `src/data/PlanContext.tsx`.
- The exercise sheet, Swap and the chimes: `packages/core/src/session/sheet.ts` and `session/swap.ts` (the web's swap uses it too); the phone's swap save is `src/data/swap.ts` and its sounds are `src/workout/cue.ts` (`expo-audio`, mixing with other apps). **Use in later workouts too** goes through the server route `/api/later-sets` (`src/backend/api/laterSets.ts`), which runs the web's `spreadPlanSets` signed in as the caller (it needs `SUPABASE_JWT_SECRET`, as the connector does). For a change kept with no signal it takes two steps, as the web's waiting list does: `plan: true` returns the numbers each later workout is to have without changing anything, and sending those `targets` saves exactly them, so sending again changes nothing more.
- Offline: what's waiting and how the plan shows it (`packages/core/src/offline/waiting.ts`) and when to call it offline (`offline/connection.ts`) are shared with the web; so are the later-workout numbers (`packages/core/src/plan/planTargets.ts`).
- The widget: `apps/native/src/widget/TodayWidget.tsx` (`expo-widgets`, drawn with `@expo/ui/jetpack-compose`; it runs apart from the app, so everything it needs comes in its props), fed by `src/widget/update.ts` from `widgetToday` in `packages/core/src/widget/today.ts` and the streak in `packages/core/src/streak/now.ts`.
- Builds: `eas.json` (`preview` makes an installable APK). Checks: `npm run typecheck` in `apps/native`, and `npx expo export --platform android` bundles it.
