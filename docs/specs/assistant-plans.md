# Plans from Claude or ChatGPT

_Last checked against the code: 2026-12-31 (main after PR #425)._

## What it's for

Letting an outside assistant (Claude, or ChatGPT) see your training and plan workouts for you: with Moonshot added as a connector, it can read everything Moonshot shows you (calendar, workouts, what you logged, programs, Chronicle, Progress, the coach's check-in), answer questions about it, and send a plan back as a draft that you look over before anything goes on the calendar.

## Where you find it

- In the assistant: Moonshot added as a connector (signed in with the same account as Moonshot).
- In Moonshot: a **plan card** on the Calendar, saying which assistant sent it.

## How it works

1. Connected, the assistant can **read** what Moonshot shows the person (see "What the assistant can read" below) and can **send a plan**. It can't change anything else.
2. A sent plan is saved as a **draft**. A newer plan replaces one not yet decided on, so "change week 2" doesn't leave two drafts behind.
3. The draft shows as a card on the Calendar (sent while Moonshot was closed or on another device too), and opens to look over: the plan by week (Sunday to Saturday), each workout with its day and what it holds.
4. **Add N workouts** puts it on the calendar, which then opens on its first day.
5. **Ask Claude for changes** (or ChatGPT) opens that assistant with a message typed in ("In Moonshot, change my plan "…". Ask me what I'd like to change."); the changed plan arrives as a new card.
6. **Don’t keep it** discards it.
7. Nothing is added without that step. Moonshot checks for a new plan every few seconds while its waiting dialog is open, and whenever the tab comes back into view.
8. Adding isn't all-or-nothing: if it stops partway (a dropped connection), the workouts added so far stay, and the draft is still waiting.
9. Each assistant is switched on separately on the server; when none is, the card and dialog aren't shown at all.

### What the assistant can read

10. Reading never changes anything, and needs no look-over. Each reading tool is marked read-only, so the assistant can use it without asking each time.
11. Every answer is worked out the same way the app works it out, from the same saved data, so the assistant sees the same streak, statuses, bests, rank and XP as the person does in the app.
12. **Today** is the person's own date: the assistant passes it, and the server's date (UTC) is used only when it doesn't.
13. **Training context** (as before): their exercises, the built-in ones, their Spellbook workouts and the sessions of the next 8 weeks.
14. **Calendar** for a range of days, at most 92 days: each workout on each day with its kind, where it falls in a program ("Build, week 2 of 3"), its status in the app's words (Done, Partly done, Missed, In progress, Planned), each exercise's plan ("3 × 8 · 45 lb · 90 sec rest"), what was ticked and each set as logged, how long it took, a ride or run's plan and what was done, and whether a streak shield covered the day.
15. **A workout** from the Spellbook (their own, else a built-in one) by name: its kind, length, target areas, notes and each exercise's plan.
16. **An exercise's history** by name: every session it was logged in, newest first, with the sets as logged, the heaviest set, the best ever, and Last time, as the exercise's History page and the live workout show them. Each side counts on its own, as in the app. Its name can be written in any case.
17. **Programs**: each of their programs with its blocks, weeks and workouts on their weekdays, and each run: when it started and ends, whether it's running, finished or ended early, and sessions done of all it puts on the calendar.
18. **Chronicle** entries for a range of days: the session, its day, mood, effort and notes.
19. **Progress**: the streak and the longest streak, this week's shield, this week (done, partly done, not done, to go), sessions per week for the last 8 weeks, all-time totals, personal bests, rank and XP with the next rank, the boss fight (if any), achievements unlocked, what they stuck with, and their readiness checks with where each stands.
20. **The coach's check-in** for this week: its headline, summary and suggestions. Suggestions set aside with **Not now** are kept on the person's device, so the assistant still sees them. When the coach is switched off, this says so.
21. Nothing about Moonwalk's map, appearance settings or the sign-in is shared.

### Saving as the person

22. When the assistant makes a change itself (the small, undoable changes of option B, built in the next steps), Moonshot saves it with the same saving code the app uses, so it counts for streaks, XP, bests and the rest exactly as if done in the app.
23. It saves signed in as the person the connector verified, for five minutes at a time, so the database's own rule that each person sees and changes only their own rows applies to every save, as it does in the app. The app in the browser is unchanged.
24. This needs one server setting (Supabase's JWT secret, see the README). Without it the assistant can still read and send plans, but makes no changes itself.

### What the assistant can do straight away

25. The assistant can make a few small changes itself, when the person asks for them in the chat. Each is saved as in rules 22–23 and can be undone. Bigger changes (a new plan or program, changing workouts or weights) still come as a card to look over.
26. **Log a workout** on today or a day gone by (never a day ahead, as in the app: it would count for that day). It finds the workout on that day by name. A lift has every exercise ticked and every set logged as planned, as **I did it** does, except the sets the person gave ("squats at 95 for 3 × 8") and any exercises they skipped, which stay unticked. Timed sets are ticked but not logged, as in the app. It's then finished with the time given, else the workout's planned length. A ride, run or walk is finished with the time, miles and climb given. A workout already done isn't logged again.
27. **Write a Chronicle entry** for a workout on today or a day gone by: a mood (Happy, Neutral, Sad, Mad), an effort (Easy, Steady, Solid, Hard, All out) and notes, with a mood or an effort at least, as in the app. An entry already there is changed: only what's given changes, and notes can be added to the end instead of replacing them. Writing doesn't mark the workout done.
28. **Move a workout** that hasn't been started to today or a day ahead (Do it today is a move to today). When the same workout is already on that day, it says so and moves it only when asked again to move it anyway, as the app asks first.
29. **Undo** the assistant's last change ("undo that"): the workout, entry or day goes back exactly as it was before. Changes already undone are skipped; one made more than a week ago can't be undone this way.
30. Each change is noted with the person's account (which assistant made it, what it changed, and how it was before), so it can be undone. The note is kept with the coach's notes, so this needs no migration. The app doesn't show these notes yet.
31. When Supabase's JWT secret isn't set, these tools say the assistant can't make changes yet and change nothing.

## Words on screen

| Where | Words |
|-------|-------|
| Plan card | "Claude sent you a new program", "Add 6 workouts", "Ask Claude for changes", "Don’t keep it" |
| After adding | "Your new program is on the calendar: 6 workouts, starting Dec 21." |
| Errors | "That didn't go through. Try again in a moment." |

## Decisions and why

- Built before the project's current notes; the connector is set up as described in the README's "Assistant connector" section.
- Reading everything the app shows (2026-12-31): the first step of letting the assistant do what the app does (option B: reads everything, does small undoable things straight away, and sends bigger changes as cards to look over). Reading comes first, on its own (PR #427). The reading code reuses the app's own plan and Progress code, with a lint exception for those connector files, rather than moving them to shared code (Antoinette's call).
- Saving as the person (2026-12-31): the assistant's changes go through the app's own saving code, signed in as the person with a short-lived token, rather than the server's master key with a copy of each save (Antoinette's call).
- Changes straight away, first part (2027-01-01): log a workout, write a Chronicle entry, move a workout, and undo. Push back, lighter week and readiness checks follow in their own PR; the notice in the app comes after, from a mockup.

## Not doing

- Letting the assistant add to the calendar directly, without the look-over step.

## Not yet checked

- A link can't pick the connector in Claude: the message names Moonshot, and Claude uses it once it's connected.
- The reading tools haven't been tried in Claude or ChatGPT yet: checked by tests and build only.
- The changes (rules 25–31) haven't been tried against the real database or in Claude yet: checked by tests and build only.

## For developers

- Connector: `/api/mcp` (`backend/api/mcp.ts`), tools in `backend/mcp/tools.ts` (`get_training_context`, `save_plan`, and the reading tools `get_calendar`, `get_workout`, `get_exercise_history`, `get_programs`, `get_chronicle`, `get_progress`, `get_coach_checkin`), token check in `backend/mcp/auth.ts`.
- Changes: `backend/mcp/changes.ts` works out each change from the app's picture (pure, tested in `changes.test.ts`); `backend/mcp/changeTools.ts` runs it with the app's data layer (`setExercisesDone`, `finishSession`, `saveDiary`, `moveSession`) inside `asPerson`, and notes it in `coach_checkins` as `{ kind: 'assistant_change', source, action, text, entryId, before }` for undo.
- Saving as the person: `backend/mcp/asPerson.ts` signs a five-minute HS256 token (`sub`, role `authenticated`) with `SUPABASE_JWT_SECRET` and runs the save in an `AsyncLocalStorage` scope; the app's client in `frontend/data/supabase.ts` is a proxy that uses the client in scope (`setClientScope`), else the page's own.
- The reading tools load the person's rows (`backend/mcp/rows.ts`, every query filtered to them), build the app's own plan model and derive stages from them (`backend/mcp/picture.ts`: `buildModel`, then `buildContext` and `progressVals` with the person's today), and write out what the tool asks for (`backend/mcp/views.ts`, tested in `views.test.ts`). It reads and writes with the Supabase service role key, always filtered to the verified person.
- Screen: `features/summon/SummonPlan.tsx`; plan shape and checks in `src/shared/planDraft.ts`; data `plan_drafts` (migration 20261001000000_plan_drafts.sql).
- Setup steps (Auth0 API and applications, environment variables): README, "Assistant connector".
