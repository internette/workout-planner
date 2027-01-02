# Workout editor

_Last checked against the code: 2026-12-19 (main after PR #385)._

## What it's for

Building a new workout, or changing one: its type, name, exercises and their sets, the days it goes on, and how far a change reaches (this session only, the saved workout, or the rest of a program).

## Where you find it

- **Add workout** on the Calendar, then **New workout**; or **New** in the Spellbook.
- **Edit** on a workout's page (a session on the calendar), on a saved workout in the Spellbook, or on a program's workout from its program page. All use the same editor.

## How it works

### Starting a workout

1. A new workout starts with **What kind of workout?**: **Lifting**, **Cycling**, **Run/Walk**, **Stretching** or **Yoga**. The type sets the default icon (unless one was picked by hand). The workout's icon sits on its tile beside the name, with a pencil on its corner; pressing it opens the icons (Dumbbell, Upright dumbbell, Small dumbbell, Bike, Lotus flower, Lunge, Runner) and the colors (Pink, which follows the theme's color, Periwinkle, Teal, Slate and Peach). A new icon or color is a change to the workout (rule 30).
2. A lift can later become a stretch or yoga and back, and a ride a run or walk and back, from the type chip beside its length. A lift can't become a ride (a ride has a plan instead of exercises).
3. A **warm-up** is a switch of its own, on any kind.
4. From a calendar day, **Or one from your Spellbook** lists saved and built-in workouts to put on that day instead of building one. A built-in one is saved to the person's own workouts first. One already on that day says so before adding a second. If any of its lifts were different last time, it asks **Pick up where you left off?** first (see "Your last numbers" below).
5. A new workout needs a name, and a lift at least one exercise, before Save works. Pressing Save while it can't says what's missing.
6. **Names are unique** among saved workouts (ignoring case). Creating for the calendar under a taken name offers the saved workout of that name instead.

### Exercises and sets

7. Each exercise is one line: its name, its numbers under it ("3 × 8 · 40 lb · 90 sec rest"), and the pencil. The pencil opens the exercise's sheet, the same sheet as during a workout (see the Live workout spec, rule 28): **Counted by** Reps or Time, **Weight** (or the band level), **Reps** or **Time**, **Sets** and **Rest**, each with − and + and a box to type in; **Last time**; **Same for both sides**; then target areas and muscles, the icon, and Remove.
    - **Save** in the sheet keeps the changes in the workout being edited; they're saved with **Save** at the top, which asks how far they go as before (rules 30–32). **Cancel** puts the exercise back as it was when the sheet opened.
8. Every exercise needs at least one set of at least one rep.
9. **Weight − / +** in the sheet: 5 lb on free weights, 10 lb on machines and cables. Not on bodyweight, bands or timed sets. The number is the only sign of a change: no "Up 5 lb" tags. Reps and sets go a step of 1 (never under 1), rest 15 seconds (never below nothing), and a time 5 seconds (never under 5).
10. The sheet shows the sets logged for it last time, to raise the plan from.
11. **Timed sets:** reps or a time per set ("3 × 45 sec").
12. **Each side:** an exercise done on each side is two rows, Left and Right. They keep the same sets, weight, rest, target areas and muscles while **Same for both sides** is on; switching it back on copies this side to the other. Each side is guessed from the name until switched by hand.
13. Exercises can be dragged into a new order by the handle, or moved with the arrow keys.
14. A workout's target areas are whatever its exercises target, combined (not picked by hand).
15. A lift's length follows its exercises: about ten minutes each, at least twenty; more or fewer sets move it too (about 40 seconds of work per set plus rest). A length set by hand keeps its difference. Warm-ups, stretches and yoga get a fresh estimate.
16. Taking an exercise out shows **Undo** under the list.

### Add exercise

17. **Add exercise** has three tabs: **From Spellbook**, **Create new**, **From a photo** (only where the coach is switched on).
18. **From Spellbook** starts narrowed to the workout's target areas ("Showing exercises for Chest, Arms and Shoulders", with a way to show everything), is searchable, and stays open so several can be added in a row. A search with no match offers to create it under that name. **Browse the full Spellbook** opens the real Spellbook and comes back with the exercise added.
19. **Create new** starts at 3 × 10 with 60 sec rest and no weight, and the dumbbell icon until another is picked. Once the database keeps equipment, its **Equipment** row ("Bodyweight" until something is picked, with "Leave it empty for a bodyweight exercise.") decides what it asks for: a weight with anything but a band, a **Band** level with a resistance band, both with both, and neither for bodyweight ("Bodyweight, so there’s no weight to set."). Its name must be new among the person's exercises, the built-ins, and this workout.
20. **From a photo:** take or choose a photo of a machine, rack, bench or weights. The coach names the equipment and lists exercises for it, **In your Spellbook** first, then **New to you**. Tick several and add them in one go; new ones are saved to the Spellbook (3 × 10, 60 sec rest). Picking the equipment from the list instead needs no photo, no coach and works offline. The photo is shrunk on the phone, sent once and not kept. It counts against the coach's daily limit only once the equipment is recognised.

### Days

21. Creating: the date, the weekdays it goes on, and **Repeat weekly** for 4, 8 or 12 weeks. Days gone by and days that already have the workout are left out. A day gone by is logged as done unless switched off.
22. Creating can also be **saved only** (Spellbook, no calendar). From the Spellbook it's only saved; it goes on the calendar when the person chooses.
23. A weekly series' chip opens a panel saying when it repeats, with **End series** (asks first). A program's session repeats as the program does, so it can't also be a weekly series. Any other session has **Repeat weekly** in Edit: the weekdays from its day (only its own on a day gone by) and 4, 8 or 12 weeks, with "Adds this workout every Tuesday after this one, 11 more sessions." (or "The weeks after this one have gone by or already have it."), leaving out weeks gone by and days that already have it. Saved, the notice adds "Repeats every Tuesday, 11 more sessions on the calendar." A session already in a series says "Part of a weekly series: it repeats every Tuesday. To stop the repeats, tap “Weekly series” on this session’s page."
24. **Copy to other days** (a session being edited only): a switch, then a week strip with a dot for each workout already on each day. Pick any days but the session's own, past days too; the copies are saved with the edit, start not done, and aren't part of a program.
    - **Copy with what you did?** When the session has logged sets and any of them differ from its plan, Save asks first. "What you did" follows the same rule as **Last time** (item 26), but from this session's own logged sets. The question lists each exercise that differs with the plan's numbers and what was done ("Planned 3 × 8 · 90 lb", "You did 3 × 8 · 100 lb"): the first three, then **Show N more**. **Use what I did** puts those numbers on every copy; **Use the plan** copies it as planned. Closing it goes back to the editor without saving. Exercises not logged, timed sets and rides keep the plan, and nothing is asked when nothing differs.
    - Copies made with what you did go on their own copy of the workout (shared by every day copied to that time), so the saved workout and this session stay as they are.

### Your last numbers

25. Putting a workout on the calendar (a calendar day's **Or one from your Spellbook**, or **Add to calendar** in the Spellbook) or starting a program (see the Programs spec) asks **Pick up where you left off?** when any of its lifts were different last time.
26. **Last time** is the latest session, today or before, that logged that lift by its exact name (so Left and Right count on their own): how many sets were done, and the heaviest set's weight and reps ("45 × 8, 45 × 8, 40 × 6" is 3 × 8 at 45 lb). With no weight logged (bodyweight or a band), it's the set with the most reps, and the weight stays as planned.
27. Only lifts whose last time differs from the plan are asked about, each once. Timed sets keep the plan (a set's time isn't logged). Rides, runs and walks, and a workout logged as done on a day gone by, are never asked.
28. The question lists each lift with the plan's numbers and last time's ("Plan 3 × 10 · 90 lb", "Last time 3 × 10 · 110 lb"): the first three, then **Show N more**. **Use my last numbers** changes them all; **Keep the plan's** adds it as planned. Closing it adds nothing.
29. A workout put on the calendar with its last numbers goes on its own copy, as **Only this workout** does (with every day it was added on sharing that copy), so the saved workout and its other sessions stay as they are. The note afterwards ends "starting from your last numbers ✨".

### Saving: how far a change goes

30. **A session on the calendar:** its date, the ride logged and repeating belong to that session and save without asking. A change to the workout itself (name, icon, notes, ride plan, exercises) asks: **Only this workout** (the default; the session gets its own copy) or **This one and the saved workout** (sessions still ahead follow).
31. **A program's session:** asks **Only this workout** or **This workout and later ones**, the same words as the live workout's "Use in later workouts too". A weight change goes to every later workout in the plan with the same exercise **by the same amount** (40 to 45 lb adds 5 lb to each), so a week planned heavier stays heavier by as much, as the live workout's "Use in later workouts too" does. Never below nothing; a later workout with no weight takes the new weight as it is. The choice says so ("Bench Press goes up 5 lb in the 5 later workouts that have it, through Jan 15."). Other changes go to the workout's later sessions.
32. **A saved workout (Spellbook):** asks **Update this workout** (with "Also update upcoming sessions" when there are any) or **Save as a new workout** (the name typed if new, else "… (copy)").
33. Past and completed sessions never change.
34. **Cancel** is the same as Back: it asks **Keep your changes?** (or **Keep this workout?** for a new one) with **Save changes** or **Discard changes** if anything would be lost. Closing that question without choosing means stay. Deleting a session is its own button, apart from Cancel: **Delete this session**, under Cancel and Save, asks **Delete this workout?** ("“Pull Day” on Jan 5 will be removed from your plan. This can't be undone.", adding "along with your chronicle entry for it" when it has one) with **Delete workout**, then goes back to its day with "“Pull Day” removed from Jan 5."

### Low signal

35. Every choice of the question (**Only this workout**, **This one and the saved workout**, **This workout and later ones**) is kept on the phone first, then sent. Save goes back to the workout at once with the change showing, whatever the signal. So does a change to a session's date or the ride logged, which saves without asking.
36. If it hasn't reached the server within a few seconds, the notice after saving says **"Saved on your phone. It’ll sync when you have signal."** instead of "Changes saved.", and the Offline pill counts it as waiting ("Changes to Pull day"). It syncs on its own as soon as a request gets through, then the pill says **Saved** for a moment. Last change wins, as for sets and ticks.
37. Saved on the phone, the session gets its own copy with exactly the exercises the editor showed, the same as a swap mid-workout. If the workout was deleted on another device in the meantime, the change is left out with the notice "A change made offline couldn’t be saved, so it was left out."
38. **This one and the saved workout** and **This workout and later ones** show on this session at once; the saved workout, its other sessions and the program's later workouts change when it syncs. The numbers carried to later workouts are worked out once, when it first reaches the server, so a save cut off halfway and sent again moves them only once. If the session already has a change waiting to sync, only **Only this workout** can be saved until it has synced ("Your last change to this workout hasn’t synced yet. Save this as “Only this workout”, or try again once it has.").
39. Still needing a connection: copying to other days, repeating weekly, and a new workout. With a weak signal they say "Your signal dropped before this could save. Try again in a moment." and the editor keeps what you typed. When the question can't load how many sessions a change reaches, it still opens, with plainer wording.
40. **The draft is kept on the phone too.** Editing a workout on the calendar, changes not yet saved are kept on this phone as you make them. If the app is closed before Save (Android closes apps in the background, or the phone restarts), opening it again within 12 hours goes straight back to Edit for that workout with the changes still there, and the notice **"Your changes are still here."** Back from there goes to the workout. Saving, discarding, or leaving Edit another way clears it. A new workout and a saved workout from the Spellbook aren't kept this way.
41. **Ticking exercises off in Edit.** A session on the calendar, today or a day gone by, has a tick on each exercise (none on a day ahead, a workout being built or a saved one). Ticks are part of the edit until Save, so Cancel and **Discard changes** leave them as they were, and a tick alone is a change worth asking **Keep your changes?** about. A screen reader hears "Row marked done. 2 of 5 done." (or "Row unmarked."). Saved, the session is done once every exercise is ticked, and a finished session stays done while its ticks change. Ticking here doesn't log sets (the session's page does that).

### Rides and runs

42. **A ride's or run's plan:** "Ride plan" (or "Run plan") with **Distance** (miles), **Elevation** (feet), **Duration** (hours and minutes; 90 minutes becomes 1 h 30 min) and **Target effort** (Recovery, Endurance, Tempo or Intervals). A change to the plan is a change to the workout, so Save asks how far it goes (rule 30). Its length is the planned duration.
43. A session's plan can change until it's done or its day has gone by; then it shows as figures (Distance, Duration, Elevation, Target effort) with "Done · the plan stays as it was" (or "Past ride · …"). A saved workout's plan can always change.
44. Once the plan is fixed, **What you actually rode** (or covered) sits under it: how much of the planned distance was covered ("75% of plan", or "Completed" or "Not started" with nothing entered) with a bar, then Distance, Elevation and Duration to fill in, each with its plan under it ("Planned 14 mi", or "No planned distance"), and a line saying where it stands ("Enter what you rode — a partial ride still counts.", "75% of the planned distance. The rest stays on the plan." or "Full route ridden. Plan met."). What was ridden belongs to the session, so it saves without asking (rule 30).
45. A ride has no exercises and no warm-up switch; everything else in Edit (its name, icon, date, type chip, copying, repeating, notes and Delete this session) is the same as a lift's.

## Words on screen

| Where | Words |
|-------|-------|
| Low signal | "Your changes are still here.", "Saved on your phone. It’ll sync when you have signal.", "Your last change to this workout hasn’t synced yet. Save this as “Only this workout”, or try again once it has." |
| Type picker | "What kind of workout?", "Lifting", "Cycling", "Run/Walk", "Stretching", "Yoga" |
| Add exercise tabs | "From Spellbook", "Create new", "From a photo" |
| Photo results | "In your Spellbook", "New to you", "Take a photo of the equipment" |
| Save questions | "Only this workout", "This one and the saved workout", "This workout and later ones", "Update this workout", "Save as a new workout" |
| Days | "Repeat weekly", "Weeks to repeat for", "Copy to other days", "End series", "End this weekly series?" |
| Sides | "Same for both sides" |
| Copy | "Copy with what you did?", "Planned 3 × 8 · 90 lb", "You did 3 × 8 · 100 lb", "Use what I did", "Use the plan" |
| Last numbers | "Pick up where you left off?", "Plan 3 × 10 · 90 lb", "Last time 3 × 10 · 110 lb", "Show 3 more", "Use my last numbers", "Keep the plan's" |

## Decisions and why

- **2026-12-24, design review (small fixes):** the save questions say "workout", not "session", and "later ones", not "the rest of the plan", so Edit, the live workout and the coach word a change that spreads the same way.
- **2026-10-15, PR #224:** adding and removing exercises keeps sides and saved rows straight.
- **2026-10-24, PR #234:** Run/Walk as a workout type.
- **2026-10-26, PR #242:** timed sets as sets with a time.
- **2026-10-26, PR #243:** weight − / + only in Edit, never during a workout; no "Up 5 lb" tags. (The first part was replaced on 2026-12-19 by one pencil sheet with − and + in Edit and during a workout; no tags still holds.)
- **2026-11-10, PR #260:** Copy to other days, only in the session editor (option A). PR #261 allowed past days.
- **2026-12-07, PR #291:** a program session's save dialog offers "the rest of the plan" for weights (option A).
- **2026-12-19:** One way to change an exercise (option C of the "Changing an exercise: workout vs Edit" prototypes), step 4: Edit's pencil opens the same sheet as the workout page, with − and + for every number, and the closed row's weight − / + went. The sheet's Save keeps the change in the edit, and Save at the top saves it with its usual question (picked over saving from the sheet right away).
- **2026-12-19, whole-app review:** "the rest of the plan" moves later workouts by the same amount instead of giving them all the same weight, which flattened week-by-week ramps (a heavier week could go down). Matches the live workout's "Use in later workouts too" and the coach's Make this change.
- **2026-12-11, PRs #331–#333:** From a photo as a third tab in Add exercise (option B).
- **2026-12-26:** Copy to other days asks whether the copies use the plan or what you did, when Save is pressed (option A of the mockup, over a choice in the copy card or a tick for each exercise). Closing the question goes back to the editor.
- **2026-12-12:** Pick up where you left off? when adding a workout: ask each time, with plan vs last time (option A of the mockup). Closing the question adds nothing, rather than adding as planned.
- **2026-12-31:** edits on low signal are kept on the phone and sync later, with the usual notice saying so and the Offline pill counting them (option A of the "Workout changes on low signal" mockup, over a "Waiting to sync" chip on the workout or asking first). Step 1 was Only this workout (PR #426); step 2 adds the other choices and the set sheet's "Use in later workouts too".
- **2027-01-01:** step 3: Edit's draft for a workout on the calendar is kept on the phone and comes back if the app was closed before Save.

## Not doing

- Weight-change tags anywhere ("Up 5 lb").
- A weight stepper on the program page (weights change in the exercise sheet).
- Changing a program's start week from Edit (dropped 2026-11-11).

## Not yet checked

- From a photo hasn't been tried on a phone or with the real coach.
- Pick up where you left off? hasn't been tried on a phone.

## For developers

- Screens: `src/frontend/features/editor/` (EditorScreen, TypePickerScreen, TypeChoiceCards, EditorHeader, EditorExerciseItem, AddExercisePanel, PhotoAdd, CopyToDays, SavedChoices, RidePlanFields, LeaveEditorDialog); values in `editor/model.ts`; selected workout in `session/derive.ts`.
- Last numbers: `packages/core/src/lastNumbers.ts` (what last time was, what it changes), `packages/core/src/lastAsk.ts` and `components/LastNumbersDialog.tsx` (the question), `copyWithNumbers` in `data/planner/sessions.ts`.
- Weight steps: `packages/core/src/weightSteps.ts`, `components/WeightStepper.tsx`. Sides: `packages/core/src/sides.ts`; compare by `splitSide(name).base`; adds and removes through `putIn` / `takeOut`.
- Saving: `data/planner/workoutTemplate.ts` (the phone app reaches it through `/api/edit`, `backend/api/edit.ts`); the save question's words and the phone's edit in `packages/core/src/editor/save.ts` (tested), the length in `packages/core/src/editor/length.ts`; plan weights `planWeights.ts`; copies `copySession` in `data/planner/sessions.ts`. What Save keeps on the phone on a weak signal, and its words, in `packages/core/src/editor/onPhone.ts` (tested), shared with the phone app. The draft's 12 hours and notice in `packages/core/src/editor/keepDraft.ts` (tested), the web's own draft in `features/editor/draftKeep.ts`. Repeat weeks `REPEAT_WEEKS` in `packages/core/src/schedule.ts`. A new workout's days and the words for them (rules 21–22) in `packages/core/src/editor/newWorkout.ts` (tested), shared with the phone app, which saves a new workout through `/api/edit` (`do: create`, running the web's `createWorkout`).
- From a photo: the results, picking equipment and adding (with the new ones to save) in `packages/core/src/editor/photo.ts` (tested), shared by the web's `features/editor/PhotoAdd.tsx` and the phone; the phone saves new ones through `/api/edit` (`do: spellbook`).
- Photo: `shared/photo.ts` (shrink), `shared/usePhotoScan.ts`, `POST /api/coach/scan`.
- Kinds, holds, equipment and muscles each depend on their migration's ready flag.
