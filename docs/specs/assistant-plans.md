# Plans from Claude or ChatGPT

_Last checked against the code: 2027-01-01 (main after PR #431)._

## What it's for

Letting an outside assistant (Claude, or ChatGPT) see your training and plan workouts for you: with Moonshot added as a connector, it can read everything Moonshot shows you (calendar, workouts, what you logged, programs, Chronicle, Progress, the coach's check-in), answer questions about it, and send a plan back as a draft that you look over before anything goes on the calendar.

## Where you find it

- In the assistant: Moonshot added as a connector (signed in with the same account as Moonshot).
- In Moonshot: a **plan card** on the Calendar, saying which assistant sent it (a plan of workouts, or a whole program).

## How it works

1. Connected, the assistant can **read** what Moonshot shows the person (see "What the assistant can read" below) and can **send a plan**. Beyond that it makes only the small changes in "What the assistant can do straight away", when the person asks.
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
29. **Undo** the assistant's last change ("undo that"): it goes back exactly as it was before. A logged workout, an entry or a moved workout goes back as it was; a push puts the workouts back on their days (and repeats skipped come back); a lighter week puts the numbers back and drops its note; a new readiness check goes, an answer goes, and a removed check comes back with its answers and where it stood. Changes already undone are skipped; one made more than a week ago can't be undone this way.
30. Each change is noted with the person's account (which assistant made it, what it changed, and how it was before), so it can be undone. The note is kept with the coach's notes, so this needs no migration. The app shows them as a notice (rules 41–44).
31. When Supabase's JWT secret isn't set, these tools say the assistant can't make changes yet and change nothing.
32. **Push a program back** 1 to 4 weeks (a week unless the person says more), as **Push it back** does: from the first of its workouts missed in the last six days (picked first, as in the app, when there is one), from today, or from its next week, as the person says. Only workouts still to do move (not done, not started, not written about), each keeping its weekday and its place in the program, and the program ends that much later. It finds the program by name among those running, and says what's next: "“Base Builder” is a week later now. Next up: Upper A on Mon, Jan 11."
33. **Push a week back** 1 to 4 weeks, as the Week view's **Push this week back** does: this week or one ahead (a week runs Sunday to Saturday, as on the Calendar), never a week gone by. Everything still to do that week moves to the same weekday later, a program's later weeks with it, and a weekly repeat's workout that week is skipped. "This week is a week later now. Next up: Leg Day on Thu, Jan 7."
34. **Take a lighter week**, as **Take a lighter week** does: next week (Monday to Sunday) unless the person asks for the rest of this week. Lifts drop a set (never under 2) and go to about two-thirds the weight, or only drop a set when the person asks for that; stretching, yoga, runs, rides, warm-ups and timed holds stay, and only workouts not done or started change. It's noted for the coach as the app notes it. A week that's already a lighter week isn't made lighter again.
35. **Add something to get ready for**, as on Progress: the next step of a skill (Pull-up, Push-up, Front splits or Handstand, starting on the step their logs work out), a heavier weight for a lift they've logged a weight for (above their best, with their usual reps), a season or event with its date (today or later) and one to four quick checks, or something of their own with one to four quick checks. Up to six checks, as in the app. The assistant writes an event's quick checks with the person rather than using the coach's **Suggest signs**.
36. **Answer a quick check** ("my wall sit is 60 sec now"): the answer is saved for that check's quick check, dated today, as the weekend check-in saves it, and counts from then on. It can be any day of the week.
37. **Remove a readiness check** when the person asks, as **Remove** does.

### Undoing from Moonshot

38. Moonshot reads the changes any assistant made in the last week and can undo each one itself, exactly as the chat's undo does (rule 29).
39. A change can be undone unless a later change, not undone, touched the same workout: that one has to be undone first, so undoing an older change never wipes out a newer one. Changes that don't touch one workout (a push, a lighter week, readiness) can each be undone on their own.
40. A change undone or put away in the app is marked so on its note (undone, seen), so it isn't shown again on any device, and the chat's undo skips one already undone.
41. **The notice.** On the Calendar, changes from an assistant not yet seen (and not undone) show as the usual notice at the top. One change says what it did, after who made it ("Claude logged Leg Day on Tue, Dec 29: 6 sets as planned, 45 min.", or "From Claude: …" when its words don't start with what it did), with **Undo**. Several say how many ("Claude made 3 changes in Moonshot.") with **See them**. It's looked for again whenever Moonshot comes back into view, as after the chat.
42. **See them** opens a sheet, "Changes from Claude": the week's changes, newest first, each with what it did, when ("Today", "Yesterday", "Tue, Dec 29") and **Undo**. One that can't be undone yet (rule 39) says "Undo the later change first"; one undone says **Undone**. **Done** closes it and puts them away.
43. The notice's ✕ puts them away (rule 40). **Undo** saves through the app's usual save, so the calendar shows it put back at once; the notice then says "Put back as it was." If it doesn't go through: "That didn't go through. Try again in a moment."
44. When the changes can't be read (offline, say), nothing shows.

### Programs and changes to look over

45. **A program.** The assistant can send a whole program, shaped like one from the coach's program wizard: a name, a sentence or two on why, its workouts, and one to four blocks of 1 to 12 weeks with the workouts on each weekday, week by week or the same every week. Moonshot checks its shape as it checks the coach's (names, sets with reps or a hold, every workout on a day, no day listed twice), but not against wizard answers, since the person told the assistant what they want. Exercises not in their Spellbook are marked **New to you** and saved there when it's kept.
46. It's a draft, like a plan: a newer plan or program replaces one waiting, and it shows as the card on the Calendar ("Claude sent you a program", its name, weeks and days a week, **Look it over**).
47. **Look it over** opens the coach's look-over page (coach spec, rule 31), saying "Draft from Claude · not saved yet", with "Claude:" before its reasons. **Start program** keeps it and opens the usual Start sheet; **Save for later** keeps it in Your programs; **Ask Claude for changes** opens Claude with "In Moonshot, change my program “Ski Season Strong”: " typed in, and the changed program comes as a new card; **Don’t keep it** lets it go. The ✕ closes the page and the card stays.
48. Kept, it's an ordinary program, like one from the coach (coach spec, rule 35), and the usual notice says "“Ski Season Strong” is in your programs." It uses no coach requests.
49. **A change.** The assistant can send one change to workouts already on the calendar, of the kinds the coach's **Make this change** makes (coach spec, rule 5): go heavier or lighter on an exercise, more reps or sets, a longer hold, add an exercise to a workout, or move one workout to another day, with a sentence on why. Moonshot works out what it would do from the person's upcoming workouts, as the coach's card does, and sends back the reason when it would do nothing ("Squat isn't in any of your upcoming workouts."), so nothing is sent that can't be made.
50. It's a draft like a plan or program (rule 46): a newer one replaces one waiting. The card on the Calendar says "Claude suggested a change" and what it does ("Squat: 40 lb → 45 lb in 6 workouts"), with **Look it over**.
51. **Look it over** opens the coach's Make this change sheet, worked out again from the calendar as it is now, with "from Claude" beside its title, the assistant's reason ("Claude: …") and **Ask Claude for changes** (opens Claude with "In Moonshot, change your suggestion for Squat: " typed in). **Change 6 workouts** (or **Move it**, **Add to 4 workouts**) saves it through the app's usual save, and the notice says what changed ("Changed to 45 lb in 6 workouts."). **Don’t keep it** lets it go. Closing the sheet leaves the card.
52. When the calendar has changed so that it would now do nothing, the sheet says why, as the coach's does, and only **Don’t keep it** is offered.

## Words on screen

| Where | Words |
|-------|-------|
| Plan card | "Claude sent you a new program", "Add 6 workouts", "Ask Claude for changes", "Don’t keep it" |
| Change card | "Claude suggested a change", "Squat: 40 lb → 45 lb in 6 workouts", "Look it over", "from Claude", "Claude:", "Ask Claude for changes", "Change 6 workouts", "Don’t keep it", "Changed to 45 lb in 6 workouts." |
| Program card | "Claude sent you a program", "Look it over", "Draft from Claude · not saved yet", "Claude:", "Start program", "Save for later", "Ask Claude for changes", "Don’t keep it" |
| After adding | "Your new program is on the calendar: 6 workouts, starting Dec 21." |
| Assistant's changes | "Claude logged Leg Day on Tue, Dec 29: …", "Claude made 3 changes in Moonshot.", "Undo", "See them", "Changes from Claude", "Made in your chats this week. Each can be undone for a week.", "Undo the later change first", "Undone", "Done", "Put back as it was." |
| Errors | "That didn't go through. Try again in a moment." |

## Decisions and why

- Built before the project's current notes; the connector is set up as described in the README's "Assistant connector" section.
- Reading everything the app shows (2026-12-31): the first step of letting the assistant do what the app does (option B: reads everything, does small undoable things straight away, and sends bigger changes as cards to look over). Reading comes first, on its own (PR #427). The reading code reuses the app's own plan and Progress code, with a lint exception for those connector files, rather than moving them to shared code (Antoinette's call).
- Saving as the person (2026-12-31): the assistant's changes go through the app's own saving code, signed in as the person with a short-lived token, rather than the server's master key with a copy of each save (Antoinette's call).
- Changes straight away, first part (2027-01-01): log a workout, write a Chronicle entry, move a workout, and undo. Push back, lighter week and readiness checks follow in their own PR; the notice in the app comes after, from a mockup.
- Showing what the assistant changed (2027-01-01): option A of the mockup (https://claude.ai/artifact/76iWNpkeSCrsJw9SJrWw8j), the usual notice with Undo, and See them for several changes, over B (a tag on each changed workout) and C (a list on Progress only). Built in two steps: undoing from the app first, then the notice.
- Changes straight away, second part (2027-01-01): push a program or a week back, take a lighter week, and add, answer or remove readiness checks, each through the app's own saving code and undone like the first part. Moving up a step stays in the app, where the workout it changes is shown.
- Programs and changes to look over (2027-01-01): option A of the mockup (https://claude.ai/artifact/KV83MtcSvPQJNuGSySn944), one card on the Calendar that opens the screen Moonshot already has for that kind of thing (a program opens the coach's look-over page, a change opens Make this change), over B (one look-over window for everything) and C (changes waiting on Progress). Built in two steps: programs first, then changes. A program is kept in `plan_drafts` with the plans, so only one card waits at a time and no migration is needed.

## Not doing

- Letting the assistant add to the calendar directly, without the look-over step.

## Not yet checked

- A link can't pick the connector in Claude: the message names Moonshot, and Claude uses it once it's connected.
- The reading tools haven't been tried in Claude or ChatGPT yet: checked by tests and build only.
- The notice (rules 41–44) hasn't been tried in the app: checked by tests and build only.
- Programs and changes from the assistant (rules 45–52) haven't been tried in Claude or the app: checked by tests and build only.
- The changes (rules 25–37) haven't been tried against the real database or in Claude yet: checked by tests and build only.

## For developers

- The plan card's words, the plan by week and the Ask … for changes messages are in `packages/core/src/assistant/planCard.ts` (tested), shared by the web's card (`features/summon/SummonPlan.tsx`) and the phone's. The phone reads and decides drafts through `/api/plan-draft` (`backend/api/planDraft.ts`): `latest` gives the newest draft and which assistants are switched on (the phone can't read `vendors.config.ts`), `add` runs the web's `addPlanDraft` signed in as the caller (a draft already decided answers `gone`), `keep` keeps a program with the web's `createProgramFromDraft`, `applied` marks a change made once the phone has saved it through `/api/coach/change`, and `discard` lets it go. A program's look-over words (its shape, blocks, weekdays and exercises, and the card's line) are in `packages/core/src/assistant/programLook.ts`, shared with the phone.
- Connector: `/api/mcp` (`backend/api/mcp.ts`), tools in `backend/mcp/tools.ts` (`get_training_context`, `save_plan`, and the reading tools `get_calendar`, `get_workout`, `get_exercise_history`, `get_programs`, `get_chronicle`, `get_progress`, `get_coach_checkin`), token check in `backend/mcp/auth.ts`.
- Changes: `backend/mcp/changes.ts` works out each change from the app's picture (pure, tested in `changes.test.ts`); `backend/mcp/changeTools.ts` runs it with the app's data layer (`setExercisesDone`, `finishSession`, `saveDiary`, `moveSession`) inside `asPerson`, and notes it in `coach_checkins` as `{ kind: 'assistant_change', source, action, text, entryId, before }` for undo. Pushes, lighter weeks and readiness checks use `pushRun`/`undoPush`, `pushWeek`/`undoWeekPush`, `lighterPlan`/`patchLighter`/`markLighterWeek` and `addCheck`/`patchCheck`/`removeCheck`, with what their undo needs kept in `before`. Reading and undoing the notes lives in `frontend/data/planner/assistantChanges.ts` (`listAssistantChanges`, `canUndo`, `undoAssistantChange`, `markSeen`, tested in `assistantChanges.test.ts`); the connector's `undo_last_change` uses it too. The note's shape and `canUndo` are in `packages/core/src/assistant/changes.ts`. The notice and sheet: `features/summon/AssistantChanges.tsx` (words in `packages/core/src/assistant/notice.ts`, tested, shared with the phone), on the Calendar beside the plan card. The phone reads, puts away and undoes changes through `/api/assistant-changes` (`backend/api/assistantChanges.ts`), which runs the same data layer signed in as the caller and checks an undo with `canUndo` against the week's changes.
- Saving as the person: `backend/mcp/asPerson.ts` signs a five-minute HS256 token (`sub`, role `authenticated`) with `SUPABASE_JWT_SECRET` and runs the save in an `AsyncLocalStorage` scope; the app's client in `frontend/data/supabase.ts` is a proxy that uses the client in scope (`setClientScope`), else the page's own.
- The reading tools load the person's rows (`backend/mcp/rows.ts`, every query filtered to them), build the app's own plan model and derive stages from them (`backend/mcp/picture.ts`: `buildModel`, then `buildContext` and `progressVals` with the person's today), and write out what the tool asks for (`backend/mcp/views.ts`, tested in `views.test.ts`). It reads and writes with the Supabase service role key, always filtered to the verified person.
- Screen: `features/summon/SummonPlan.tsx`; plan shape and checks in `packages/core/src/planDraft.ts`; data `plan_drafts` (migration 20261001000000_plan_drafts.sql).
- Programs: `save_program` in `backend/mcp/tools.ts` checks with the coach's `checkProgram` (`packages/core/src/programDraft.ts`) in its `assistant` mode, which skips the wizard-answer rules, and saves `{ program }` as a `plan_drafts` row's plan. The card is in `SummonPlan.tsx`; the page is `features/summon/AssistantProgram.tsx`, reusing the wizard's `LookOver`, and keeps it with `programBuild.keep`.
- Changes: `suggest_change` in `backend/mcp/changeCard.ts` turns what the assistant sent into the coach's `Suggestion` and works out its `Plan` with `planIn` (`packages/core/src/coach/checkIn.ts`) on the app's picture; it's saved as `{ change }` in a `plan_drafts` row's plan. The sheet is `features/coach/ChangeSheet.tsx`, shared with the coach's card; `applyAssistantChange` in `features/calendar/model.ts` saves it.
- Setup steps (Auth0 API and applications, environment variables): README, "Assistant connector".
