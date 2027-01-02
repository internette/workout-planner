# Live workout

_Last checked against the code: 2026-12-19 (main after PR #381)._

## What it's for

Doing a workout on its own page, set by set: the clock runs, each set is logged as it's done, rests and timed sets count down, and Finish records the workout with a short recap, then goes straight to writing about it.

## Where you find it

- **Start** on a workout's card in the Day view, or on the workout's own page.
- **Continue / Resume** on the Day view card, or the slim bar at the top of other screens while a workout is going.
- A day gone by: the workout opens to tick off or fill in, but isn't timed (see "Workouts on other days").

## How it works

### The clock

1. **Start** starts the clock and opens the workout. It never clears anything already ticked.
2. The clock keeps counting by the wall clock, so it carries on if the phone locks or you go to another screen.
3. Pausing the clock also pauses a rest or timed set where it stands; resuming carries them on from there.
4. **Start over** (beside the clock) clears ticks, sets, what they were logged as, and any Finish, and starts the clock from zero. It asks first when there's something to lose (something ticked, or a minute or more on the clock). It only shows today, once there's something to start over, before the workout has a Chronicle entry, and **not while the clock is running** (pause first), so it can't be tapped by mistake.
5. Leaving the page while the clock runs (tab bar, Back arrow, browser Back) asks **Leave your workout?** with **Pause timer** or **Keep it running**, and a **Don't ask again** tick box. The answer can be changed in Settings → During a workout.
6. While a workout is going, every other screen shows a slim bar ("In progress" or "Paused") that goes back to it. It isn't shown on the workout's own page, its day in the Day view, or its own Edit.
7. The screen stays on from Start until Finish, paused or not, unless turned off in Settings (Low Power Mode can overrule it; iPhone home-screen apps before iOS 18.4 can't keep it on).

### The set card

8. While the workout is going, its card sits right under the date line; the program link, chips and needs line move below the exercises.
9. The card shows the set up next: the exercise, **"Set 2 of 3"**, and what it will be logged as ("40 lb × 8", or "45 sec" for a timed set, with the pencil). Tapping that opens the exercise's sheet to change its sets still to do (rule 28).
10. **Done set** is always the card's full-width button under the set, so it never moves. A timed set has **Start set** instead. Paused, **Resume** takes its place. Changing the numbers happens in a sheet over the page, so Done set never moves or changes.
11. Before the clock is started, Done set or Start set starts it too, so a workout opened without Start still logs its sets.
12. **"Last time, Nov 28: 45 × 8, 45 × 8, 40 × 6"** shows the sets from the latest earlier session of that exercise. Tapping it opens the exercise's History; the live bar brings you back.
13. A weight far off the plan (more than double, or under half) is flagged in the sheet as a likely typo before Save, which still works if it's right.

### Which set comes next

14. The exercise just done carries on until its sets are done, then one already started, then the first not done in the list.
15. **One side at a time:** an exercise done on each side runs Left 1, Left 2, Left 3, then Right 1, Right 2, Right 3. Left goes first when neither is started. There's no rest when switching sides (that side rested meanwhile).
16. The last set of an exercise ticks it off, the same as its tick.
17. Under way, exercises still to do come first in the list and done ones drop to the bottom.

### Rest

18. After a set, that exercise's rest counts down (unless nothing is left), with **Up next** showing the next set.
19. **+30 sec** adds time; **Done set** under the rest ends it early.
20. When a rest runs out, the card glows for 3 seconds and says **"Rest's over"**, and a soft two-note chime plays.
21. The set just done shows what it was logged as ("Set 1: 40 lb × 8", or "45 sec" for a timed set), with **Change** to fix a slip and **Undo** to take it back (see rule 30b). It shows under the rest, and once the rest is over (or skipped, or there wasn't one) it stays at the top of the set card as "Just done, set 1: 40 lb × 8", until the next Done set. When the set up next is another exercise, it names the one just done ("Just done, Bench Press set 3: 40 lb × 6"). A timed set has Undo only, nothing to change. If the set is a new best, the rest says so instead (see New bests), still with Change and Undo. It isn't shown during a timed set's countdown, while a done set is open to change, or once the workout is finished.

### Timed sets (planks, dead hangs)

22. A timed set is stored like "3 × 45 sec". **Start set** gives a 5-second **Get ready** count, then the set's time counts down on a ring.
23. During Get ready there's a quiet way out: the set isn't started and nothing is counted.
24. The last three seconds pulse and tick softly. At 0:00 the set is done, as if Done set was tapped, with **"Time's up, set done"** and a clearer three-note chime.
25. **+30 sec** and **Done set** work the same as for a rest.
26. Timed sets aren't logged with a weight or reps.

### Logging and changing sets

27. Each Done set logs what that set was: as changed on the card, else where it started. A set starts from the last one done in this session, else from the plan, so a lighter first set carries on.
28. **Changing an exercise's sets.** The pencil opens a sheet for that exercise: its name, which sets are still to do ("Sets 2–3 still to do", or "Set 3 still to do"), **Weight** and **Reps** (only Reps without a weight), each with − and + and a box to type in, **Last time**, and **Save** and **Cancel**. Weight steps are 5 lb, or 10 lb on a machine or cable; never below nothing.
    - Under them, **Sets and rest** is one line ("Sets and rest · 3 sets, 90 sec rest") that opens to change how many sets and the rest, each with − and +. Rest goes in 15-second steps. Sets can't go below the sets already done; as many as are done finishes the exercise (ticked, as its last set would). A new rest is used from the next rest on; one counting down keeps its time.
    - A timed set has **Time** in place of Weight and Reps, in 5-second steps, never under 5 seconds.
    - **Save changes every set still to do** of that exercise, never one set on its own. Sets already done keep what they were logged as (the set just done is fixed with its **Change**, rule 21).
    - Once saved, the set card, **Up next** in the rest and the exercise's line in the list show the new numbers (the same goes for a set carried on from the last one done). There's no "Plan was" line.
    - An exercise done on each side has **Same for both sides**, on when the other side still has sets to do: Save then changes the other side's sets still to do too.
    - These changes are for today's workout only and are kept on the phone with the sets done, so leaving the page or reloading keeps them. The saved workout and the program stay as they are (Edit changes those), apart from rule 28b.
    - **Edit during the workout** starts from today's numbers: what was changed in the sheet, and the weight and reps carried on from the sets done. They show in Edit as changes, so Save at the top asks how far they go, as for any change. Once Edit is saved, the set card follows the saved workout. Leaving Edit without saving leaves today's changes as they were.
    - A notice says what changed ("Bench Press: sets 2–4 now 45 lb × 8, 60 sec rest.", or "Bench Press finished at 2 sets.") with **Undo**, which puts the sets still to do back as they were, unticks an exercise it finished, and moves back the later workouts (rule 28b).
28b. **Later workouts too:** in a program's workout, the sheet also has a switch, **Use in later workouts too**, with how many later workouts of the program have that exercise and the date of the last ("Bench Press in 5 later workouts, through Jan 15."). It's off each time the sheet opens, and it only shows when there are later workouts the change would reach. Turned on, Save also changes that exercise in each later workout of the program that isn't done yet, the same side for one done a side at a time:
    - every one of its sets takes the new weight and reps; the number of sets stays the same;
    - the change is by the same amount as from the plan (40 lb × 8 to 45 lb × 6 is 5 lb more and 2 reps fewer), so a week planned heavier stays heavier by as much. A flat plan simply takes the new numbers. Reps never go below 1, weight never below nothing;
    - a weight is only changed where the later workout has one, and reps only where it has them; the number of sets, the rest and a time stay as planned there;
    - done workouts, earlier ones and other sets today stay as they are. The notice adds how many ("Also in 5 later workouts."), and its Undo moves them back by the same amount.
    Timed sets, workouts outside a program, and days gone by don't offer it. On a weak signal or none it's kept on the phone with the set and sent when a request gets through (the Offline pill counts it, "Later workouts after Pull day"); the numbers it gives the later workouts are worked out once, when it first reaches the server, so it never moves them twice.
29. Ticking a whole exercise logs the sets still to do as they'd go, and shows a note with **Undo**. Unticking clears its sets and their log, also with Undo.
30. **From the exercise list.** On today's workout, each exercise in the list has the pencil (no numbers on it; they're in the line under the name), which opens the same sheet (rule 28). The exercise on the set card has none: its line ends "· on the card above".
    - In the sheet of an exercise already started, **Fix sets already done (2)** opens each done set's weight and reps; Save fixes those too, and the notice adds it ("Set 1 fixed.").
    - A finished exercise's pencil opens its done sets alone, with **Save sets**, which fixes only what was logged ("Bench Press set 2 fixed: 40 lb × 7.", with Undo). A finished timed exercise has no pencil: its sets aren't logged.
30b. **Undo** on the set just done takes it back: it counts as not done, what it was logged as goes, and the set card opens that set again at the weight and reps it was logged at (as if saved in the sheet), so nothing needs retyping. The rest after it stops; the clock keeps going. If it was the exercise's last set, the exercise is unticked too, and a new best it made goes with it. A notice says so ("Set 1 of Bench Press put back, at 40 lb × 8."). Only the set just done can be undone. Ticking, unticking or swapping a whole exercise has its own Undo note instead, so the "Just done" line goes then.

### Swap an exercise

31. Today's lift, any exercise not done yet: **Swap** on the set card or the exercise's row opens a sheet of exercises for the same muscles (else the same areas), ones needing other equipment first, plus **Search the Spellbook**.
32. **Scan another machine** takes a photo of a free machine and lists the coach's exercises for it, closest muscles first. It needs a connection.
33. The swap is for this session only: the saved workout, the program and other sessions stay as they are. Sets already done stay on the old exercise, which is cut to those sets and ticked; the new one takes the sets left ("Takes the 2 sets left."), at the weight last lifted on it. Both sides swap as a pair. It works offline and saves when the connection is back.

### New bests

34. A set is a new best when it beats every earlier session of that exercise: **heavier** than ever, **more reps** at that weight or heavier, or, without a weight, more reps than ever without one. The first time doing an exercise is never a best. Each side counts on its own.
35. One moment per exercise per workout: a later, bigger set takes it over. It shows in the rest after the set, and as "· ✦ New best" on the exercise's line.

### Finish

36. **Finish workout** stops the clock and opens the Finish sheet: a recap (Time, Sets or Exercises, Lifted in lb), each new best by name, and the time as one line ("Took 45 min") with **Change**.
37. **Save** records the workout and goes straight to the Chronicle writing page for it (**How did that feel?**: mood, effort and notes), with what was done above the title ("9 sets in 32 min, a new best on Bench Press."). **Save entry** goes on to the **Workout sealed** celebration. **Skip for now**, or Back, goes to Workout sealed too, without an entry, and Write about it stays on it. A workout already written about (finished, reopened, finished again) skips the writing page and goes to Workout sealed. Correcting a time already recorded never opens it. See the Chronicle spec.
38. Exercises left unticked stay that way, and the sheet says so. **Keep going** closes it and the clock carries on as it was.
39. A finished lift that still has unticked exercises can be marked not done from "Took 45 min" (**Mark this workout not done?**): the time is cleared, the ticks stay.
40. Finishing works offline: it waits on the phone and saves when the connection is back. If the save fails, the clock stays so you can finish again.
41. A Run/Walk or Cycling workout tracked by Moonwalk opens its pouch after Finish. Rides and runs fill in distance, time and climb from the clock or plan.
41b. **From your watch.** A finished workout whose phone app brought in a watch's numbers (phone-app spec, rule 68) shows a **From your watch** card on its page, on the web too: average and highest heart rate and calories, whichever the watch had, and when ("6:02 to 6:50 PM, through Health Connect"). Nothing shows without them.

### Workouts on other days

42. A workout on a day still ahead can't be done early (it would count for that day). It can be moved to today instead, asking first if it's already on today. That's one line under the workout, "Doing it now?" with **Do it today**, not a card: the date line above already says which day it's planned for.
43. A day gone by isn't timed. Its exercises open to fill in what the sets were (**Log sets**), then save all at once.
44. A missed workout (day gone by, nothing done) offers **I did it**: every set is logged as planned and the Finish sheet opens with the planned length. Cancel takes the sets back off. Or it can be done today instead.

## Words on screen

| Where | Words |
|-------|-------|
| Set card | "Set 2 of 3", "Done set", "Start set", "Resume", "Just done", "Change", "Undo" |
| Rest | "Rest", "Rest · Paused", "Up next", "+30 sec", "Rest's over" |
| Timed set | "Get ready", "Set 2 of 3 · Paused", "Time's up, set done" |
| Exercise sheet | "Sets 2–3 still to do", "Weight", "Reps", "Time", "Sets and rest", "Sets", "Rest", "Same for both sides", "Use in later workouts too", "Save", "Cancel" |
| Exercise list | "on the card above", "Fix sets already done (2)", "Save sets" |
| After saving | "Bench Press: sets 2–3 now 45 lb × 8.", "Bench Press finished at 2 sets.", "Set 1 fixed.", "Bench Press set 2 fixed: 40 lb × 7.", "Also in 5 later workouts.", "Undo" |
| Last time | "Last time, Nov 28: 45 × 8, 45 × 8, 40 × 6" |
| New best | "New best", "was 45 lb", "2 new bests" |
| Swap sheet | "Swap it", "Search the Spellbook", "Scan another machine", "Takes its 3 × 10." |
| Leaving | "Leave your workout?", "Pause timer", "Keep it running", "Don't ask again" |
| Finish | "Finish workout", "Took 35 min", "Keep going", "Save" |
| After Finish | "How did that feel?", "Save entry", "Skip for now", "Workout sealed" |
| Live bar | "In progress", "Paused" |
| Workout page | "3 done, 2 to go.", "One left. You’ve got this." |
| Missed workout | "Not done", "Not done yet · planned for Tuesday, Dec 15.", "I did it" |

Don't invent new verbs for the same actions (for example "Start hold" or "Done early").

## Decisions and why

- **2026-10-26, PR #242:** timed holds stored as sets ("3 × 45 sec"), using the same set words as lifts.
- **2026-11-11, PR #262:** the workout notification was removed because its every-second updates buzzed the smart watch. See [removed.md](removed.md).
- **2026-11-21, PR #277:** timed-set countdown, option B: 5-second Get ready, big ring, last three seconds pulse and tick.
- **2026-11-24, PR #279:** a louder end-of-set chime for timed sets that plays over music without pausing or lowering it.
- **2026-11-24:** per-set logging (design A2), with migration 20261123000000_set_log.sql.
- **2026-12-01, PR #283:** the set chip is bold "40 lb × 8" with the app's pencil icon, not a dashed "tap to edit" chip.
- **2026-12-03, PR #286:** "Last time" on the set card (option A).
- **2026-12-04, PR #287:** Done set is always there, full width, under the set.
- **2026-12-07, PR #288:** Finish sheet with a recap.
- **2026-12-12:** Save on the Finish sheet goes straight to the Chronicle writing page again (option A of the "Write about it after finishing" mockup); mood and effort left the sheet so they aren't asked twice.
- **2026-12-07, PR #290:** pausing the clock pauses rest and timed sets.
- **2026-12-08, PRs #292–#293:** ticking logs sets with Undo; the live card sits under the date; full-width timed buttons; Log sets on past days.
- **2026-12-10, PR #309:** one side at a time (all Left, then all Right), replacing alternating sides.
- **2026-12-10, PRs #305–#306:** Swap mid-workout (option B: set card and every not-done row), same-muscle suggestions.
- **2026-12-10, PR #311:** new bests shown in the rest after the set (option A).
- **2026-12-10, PR #312:** Save set with "Only this set" or "the rest of its sets" (option B).
- **2026-12-11, PR #334:** "Scan another machine" in the swap sheet.
- **2026-12-12:** Save set takes Done set's place while a set is open to change, instead of both showing; a saved change shows in place of the plan.
- **2026-12-18:** Save set can also update the program's later workouts (option A of the "Update later workouts" mockup: a switch in the Save set sheet, picked over a card in the rest or ticks on the Finish sheet). Program workouts only for now.
- **2026-12-19:** One way to change an exercise (option C of the "Changing an exercise: workout vs Edit" prototypes), step 1: the set card's pencil opens a sheet that changes every set still to do. "Only this set" and "Plan was" are gone: a weight change is for all the sets still to do, never one set (the person's rule). Fixing a set already done stays a fix to that set's log. Step 2: Sets, rest and a timed set's time in the same sheet, for today only. Step 3: the exercise list's pencils open the same sheet, and fix done sets. Step 4: Edit opens the same sheet, and during a workout starts from today's numbers.
- **2026-12-19:** Undo for one set (option B of the "Undo a set marked as done" mockup: the set just done stays on the card with Change and Undo until the next Done set), picked over Undo only during the rest, and over also opening done sets from the exercise list.
- **2026-12-31:** "Use in later workouts too" waits on the phone on a weak signal, as the set does, instead of failing (option A of the "Workout changes on low signal" mockup).

## Not doing

- A workout notification or lock-screen timer (buzzed the watch).
- Any sound that pauses or lowers music.
- Reordering exercises mid-workout (dropped 2026-11-24: the app already has a way to move exercises).
- "Up 5 lb" tags or other weight-change tags on the live screen.
- Changing one set's numbers ahead of time ("Only this set"): weight and reps changes are for all the sets still to do.

## Not yet checked

- The whole flow was phone-tested on 2026-12-10 (through PR #313). PR #334 (Scan another machine) hasn't been tried on a phone or with the real coach.
- On iPhone, the silent switch mutes the chime; playing through it would mean pausing music, which is ruled out.

## For developers

- Screens: `src/frontend/features/session/` (SessionScreen, WorkoutCard, SessionExerciseRow, FinishDialog, SwapSheet, LeaveWorkoutDialog, RideSessionCard).
- Rules: `packages/core/src/session/sets.ts` (next set, rest, timed sets, `GET_READY = 5`, sides order, Undo; the screen's part, `setsFor`, stays in `session/sets.ts`), `packages/core/src/session/setLog.ts` (logging, Last time, typo check, History), `packages/core/src/session/bests.ts`, `packages/core/src/session/swap.ts` (suggestions and the swap), `session/swap.ts` and `data/planner/swap.ts`, `packages/core/src/session/clock.ts` (clock pauses rest and holds), `session/leave.ts`, `session/model.ts` (Finish, recap, I did it, move to today).
- Clock, sound, screen: `features/live/` (`useWorkoutClock`, `cue.ts` chime and ticks under the "ambient" audio session, `useWakeLock`, `settings.ts`).
- Data: ticks in `plan_entries.done_exercises` (by name); sets in `plan_entries.set_log` (`setLogReady` flag); hold seconds in `hold_seconds` (`holdReady`). Sides are two rows, "Name · Left" / "Name · Right"; compare by `splitSide(name).base`.
- Kept in the browser: the clock and sets done (with the planner state), `moonshot.live.awake`, `moonshot.live.chime`, `moonshot.live.leave`.
