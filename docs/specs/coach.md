# Coach

_Last checked against the code: 2026-12-12 (main after PR #369, plus done suggestions leaving the check-in)._

## What it's for

An AI coach (Claude) that reads the last four weeks of training and suggests a few concrete changes, which can be made with one tap and undone. It also writes whole programs from a few questions (the program wizard), reads photos of gym equipment, and backs its advice with numbers counted in the app, on Progress.

## Where you find it

- **Weekly check-in** card on Progress, with the numbers behind it (Lifts, Muscles, Effort, Past check-ins) on **The numbers**, opened from **The numbers** row in Progress's Look back card (address /progress/numbers). There's no separate Coach page any more; its old address opens Progress.
- **From a photo** in Add exercise, and **Scan another machine** in the Swap sheet (see the Workout editor and Live workout specs).
- **New program** (in **Add a program** on Your programs, and on **Spellbook → Programs**) first asks **How do you want to build it?**: **Build with the coach** opens the program wizard; **Build it yourself** makes an empty program to fill in, as before; it never asks the coach and uses no coach requests. With the coach off, New program goes straight to building it yourself.
- **Build with the coach** also shows in Customize your experience's **Here's where to begin** when no built-in program fits.

## How it works

### The weekly check-in

1. The card shows this week's saved check-in. Opening it doesn't ask Claude again; **Refresh** asks for a new one (**Get a new check-in?** asks first).
2. The coach reads the last four weeks (what was planned, what was done, each set as logged, how it felt in the Chronicle, lighter weeks taken) and the week ahead, plus sets per muscle.
3. It answers with at most four suggestions, each one or two plain sentences about one workout or exercise. Kinds: **go heavier**, **go lighter**, **more reps**, **longer hold**, **move a day**, **swap** an exercise, **add** an exercise for a low muscle, **lighter week**, or **keep** as is. Anything naming a workout or exercise that isn't really there is dropped.
4. The card is compact: the first suggestion, then "N more suggestions", which opens the rest in place ("Show less" folds them).
5. **Make this change** opens a confirm sheet showing before and after and how many sessions it touches; saving makes the change, with **Undo**. **Keep** has no button. A **swap** opens the next session with that exercise in Edit, with Add exercise open and the coach's pick searched for. An **add** puts the exercise into every upcoming session of that workout.
6. A weight change goes to upcoming sessions of the plan; done sessions and earlier ones keep theirs.
7. **Not now** sets a suggestion aside for that week; "N set aside · Show" brings them back.

   **Done suggestions go.** Once a suggestion has been acted on, it leaves the check-in. It counts as done when:
   - its change was made from the card (Make this change, Add, Move, or a lighter week from its sheet), or
   - the plan already does what it says, however it got there: the upcoming workouts already have that weight, those reps or that hold ("Already in your plan"), the workout already has the exercise to add, there's nothing left to move on that day, the week is already a lighter week, or the exercise to swap is no longer in any upcoming workout.

   A change made from the card stays in place, with its tick and **Undo**, until leaving Progress, so it can be undone straight away. After that it's gone. **Keep it** is never counted as done, as there's nothing to do. "N done · Show" (next to "N set aside · Show") brings done ones back, still with Undo. When every suggestion is done or set aside, the card says "All done for this week." under the coach's summary. Past check-ins still list what was done (rule 13).
8. Climbing days never get back, biceps or grip work added.

### Going up in weight

The coach follows the usual way of getting stronger: when a lift goes up in weight, the reps drop, and they're built back up at the new weight before the next step up. For example, 60 lb × 12 for 3 sets, then 70 lb × 9: that's progress, and the next weeks stay at 70 lb while the reps climb back to 12.

49. The app spots each weighted lift whose weight went up in the last four weeks, from the sets as logged: its weight and reps before the step, and its reps at the new weight since. It tells the coach about them in a **Going up in weight** list, each one either **building back up** (not every set back to the old reps yet, and **stalled** when the reps haven't gone up in three weeks) or **ready for the next step** (every set at the new weight back to the old reps).
50. While a lift is building back up, the coach keeps it at the new weight: it can suggest more reps or keep it as it is, but not going lighter and not going heavier yet. Fewer reps than the plan on a lift that's building back up isn't a sign of a hard week, so it doesn't count toward a lighter week (rule 19). Once it's ready for the next step, going heavier is the usual suggestion.
51. The app holds to rule 50 itself: a **go lighter** or **go heavier** suggestion for a lift that's building back up is dropped. Two exceptions for going lighter:
    - the latest workout's best set at the new weight was under half the old reps (for example 12 down to 5): that step was too big, so any lighter weight stays.
    - **Stalled:** the best reps at the new weight haven't gone up for three weeks (21 days from the last workout where they rose, or from the step up if they never have). Then a smaller step stays, as long as it's no lower than the old weight (for example 65 lb, between 60 and 70). The coach is told a lift has stalled and that a smaller step is the usual fix.
52. The program wizard starts such a lift at its new weight, never back at the old one, with reps near what's being done now, climbing back toward the old reps. **Stuck** (rule 37) doesn't count a lift whose reps at its heaviest weight are still going up.

### Limits and privacy

9. Each account gets **5 coach requests a day** (UTC), shared by check-ins and equipment photos. The card says "1 coach request left today" or "No coach requests left today" only when it's about to matter.
10. A photo counts only once the equipment is recognised. A photo it can't read costs nothing.
11. The Claude key stays on the server and never reaches the phone. Photos go to Claude and nowhere else; they aren't saved.
12. The coach can be switched off entirely, limited to certain accounts, or its daily limit changed, from the server settings. When off, its card, Past check-ins and From a photo are hidden; Muscles, Lifts and Effort still show on The numbers, since they never ask the coach.

### The numbers on Progress

13. **The numbers** (from the row in Progress's Look back card) shows Personal bests and All time first (see the Progress spec), then **Lifts**, **Muscles** and **Effort**, and at the bottom **Past check-ins** (the latest of each earlier week, up to eight). See the Progress spec for the order.
14. The numbers are counted in the app from what's already loaded, so they're always current and never use a coach request.
15. **Muscles:** sets per muscle over the last four weeks (a full bar is 12 sets a week). Every muscle under the line is marked. Tapping one shows what worked it; a low one offers exercises to add to the next workout that fits (not a climbing day for back, biceps or grip; not a warm-up or stretch), with Undo.
16. **Lifts:** each weighted exercise done in at least two sessions, from its first weight to its latest; the ones that moved first.
17. **Effort:** how hard each of the last four weeks felt (average Chronicle effort), and which way it's heading.

### Lighter weeks

18. **Take a lighter week** (under Effort, any time, no coach request) opens a sheet: **Which week** (next week by default, or the coach's week) and **How light**. Lifts drop one set (never under 2) and go to about two-thirds the weight, rounded to 5 lb; everything else stays (stretching, yoga, runs, rides, climbing warm-ups, dead hangs). Only that week changes; the week after is already back to the plan. One tap saves it, with Undo.
19. The coach suggests a **Lighter week** when effort keeps climbing (for example up three weeks in a row), logged reps fall short, or misses grow; not in the first three weeks, and not within four weeks of the last one.
20. A workout in a lighter week says "Lighter week" under its date, and when the plan comes back.

### The program wizard

21. **Build with the coach** opens a wizard, one question a screen, with **Back** and a gem for each of its six steps ("Step 3 of 6"), or seven when there are goals on Progress to include (rule 45). Days, length and equipment start from the person's answers in Customize your experience; the rest start from their last wizard answers, if any.
22. **Step 1, What's it for?** Up to two of **Get stronger**, **Build muscle**, **Splits and mobility**, **Feel fitter overall**; and **How long have you trained?** (**New to it**, **A few months**, **Over a year**).
23. **Step 2, When does training fit?** Training days (weekdays), **About how long** (30, 45, 60 or 75 min) and **How many weeks** (4, 6, 8 or 12).
24. **Step 3, What do you have on hand?** The app's equipment list by group, plus **Just me (bodyweight only)** and **A full gym**, and **Heaviest dumbbell** (optional). **From a photo** adds what a photo shows (as in Add exercise, with the same limit rules).
25. **Step 4, Do you train anything else?** **No** or **Yes**; then what (**Climbing**, **Running**, **Cycling**, **Swimming**, **Yoga**, **A sport** with its name), on which days, **Easy** or **Hard**, and whether to **Put it on the calendar with the program**.
26. **Step 5, Warm-ups and stretching.** A warm-up before each workout (**Yes, 5–10 min** or **No**); stretching **None**, **A cool-down after each workout** or **Days of their own**; and **Go easy on** (optional: **Knees**, **Lower back**, **Shoulders**, **Wrists**, or up to three of their own in a few words).
27. **Step 6, Ready to write it?** The answers, each tappable to change, an optional note to the coach, and **Write my program** with "Uses 1 coach request · N left today".
28. The coach writes a program from the answers, the person's Spellbook (their own exercises and the built-ins), their logged weights, and the muscles each exercise works. The app checks what comes back:
    - Blocks of weeks that add up to the weeks asked for (one to four blocks). A block can go **Week by week**, with weighted lifts climbing a set amount every week or every other week.
    - Workouts only on the training days asked for, and no more than that many days. Cross training only on its own days, and only when it's to go on the calendar.
    - Only exercises the equipment allows: with **Just me**, bodyweight only and no weights. No weight over the heaviest dumbbell for dumbbell or kettlebell work.
    - Exercises from the Spellbook first, by their exact names; anything else is marked **New to you**, with the equipment it needs.
    - Sensible numbers: 1 to 10 sets, 1 to 50 reps or 5 to 600 seconds a set, rest up to 5 minutes.
    - A warm-up workout on each training day when asked, none when not. Stretching as asked: a cool-down on each training day, days of their own, or none.
    - No back, biceps or grip work (lats, upper back, biceps, forearms) on a climbing day or the day before a hard one, warm-ups aside. No leg lifting the day before a hard run or ride.
    - Each training day's workouts add up to no more than 15 minutes over the length asked for.
    - The go-easy areas and the note are told to the coach, which leaves out what would load them; the app can't check those.
29. Anything the checks find wrong is sent back to the coach once to fix. If it's still wrong, nothing is shown, nothing is counted, and the screen says "That didn't go through. Try again in a moment."
30. Writing counts as one coach request, taken only once a program comes back. With none left, **Write my program** is off and says "No coach requests left today".
31. **The look-over** shows the program as a draft ("Draft · not saved yet"): its name, how many weeks and days a week, about how long, the coach's reasons in a sentence or two, then each block with its week laid out (Sunday first) and each workout opening to its exercises (sets, reps or time, weight, **New to you**).
32. From the look-over: **Start program** saves it to Your programs and opens the usual Start sheet; **Save for later** saves it to Your programs without starting it; **Change something** opens a sheet; **Don’t keep it** throws the draft away. Saving adds its new exercises to the Spellbook.
33. **Change something:** quick picks (**Shorter workouts**, **One day fewer**, **Easier to start**, **More splits work**) or the person's own words, then **Ask the coach**. The coach changes only what was asked and keeps the rest; it counts as one coach request, with the same checks. Small changes (a weight, one exercise) can be made in Edit after saving.
34. The draft is kept until it's started, saved or let fade, so closing the app doesn't lose it; **Build with the coach** opens the waiting draft first. A newer draft replaces it.
35. A saved program is an ordinary program: Edit, Share, Save as PDF, running two at once and the rest work as for any other (see the Programs spec).

### Recommended from your training

36. Once they've done at least three workouts, **Build with the coach** first asks **How should the coach start?**: **From my training** ("The coach looks at all N workouts you've done since <month> and recommends a program") or **Start fresh** (the six steps as above). With fewer, it goes straight to the six steps.
37. **From my training** shows **What your training shows**, counted in the app from every workout done (no coach request, works offline). Each line is left out when there's nothing to say:
    - **Done:** how many workouts, since when, and about how many a week over the last four weeks. Warm-ups and stretches that sit with another workout on the same day count with it, not on their own.
    - **When:** the weekdays trained in at least two of every five weeks (over the last eight weeks), about how long (the middle length of the main workouts), and the weekday missed most, when one was missed at least twice.
    - **What you do:** the kinds of workout done, most first: Lifting, Splits and stretching, Yoga, Climbing, Runs and walks, Rides.
    - **Went up:** up to three weighted exercises whose heaviest logged set rose from their first logged session to their latest, biggest rise first.
    - **Stuck:** up to two weighted exercises whose heaviest logged set has stayed the same for their last three or more sessions, across at least two weeks, and whose best reps at that weight haven't gone up over those sessions either (rule 52).
    - **Often skipped:** up to two exercises left undone in three or more workouts that were done.
    - **Least worked lately:** with at least four lifting workouts in the last four weeks, the one or two body areas (Legs, Back, Chest, Shoulders, Arms, Core) worked least, when under half the average.
    - **How hard it felt:** Chronicle effort over the last eight weeks: the last three weeks against the weeks before, as **Steady**, **A bit harder lately** or **A bit easier lately**; left out with fewer than three rated.
38. **Next** always asks **What do you have on hand?** (step 3), even though the training shows what they've used: it starts ticked with the equipment their exercises needed plus anything from Customize your experience, and they change it to what's there now. **Next** again goes to **Ready to recommend one?**: the step 6 summary, filled in from the training (training days from **When**, about how long from it, rounded to the nearest choice; equipment as just picked; cross training from climbing, running or cycling days; warm-up and stretching from whether they've done them), with the rest from their last wizard answers or the defaults. Each row is tappable to change it, as in step 6.
39. **Recommend my program** ("Uses 1 coach request · N left today") sends the answers and the training lines to the coach, which recommends a program that starts from where they are: heavier where they've gone up, a change for what's stuck or skipped, more for what's least worked, and lighter if it's felt harder lately. It may swap free weights for machines, or machines for free weights, for the same movement when that fits better, as long as the equipment picked has it. The same checks as rule 28 apply; the training lines are told to the coach, which the app can't check.
40. The look-over adds **From your training**: worked out in the app by comparing the draft with what they've done: up to three exercises that start heavier than their latest logged weight, exercises that are new to them, often-skipped ones left out, and how many they do often that were kept.

### Your goals in the program

45. **Which goals should it include?** comes after step 1 (so steps 2 to 6 above become 3 to 7) when Progress's Readiness card has goals still to work toward: every check except one that's reached or whose date has passed. With none, or while the checks can't be read (offline, say), the step isn't there and the wizard stays at six steps. **From my training** asks it too, after **What your training shows** and before **What do you have on hand?** ("Step 1 of 3"). Each goal is a card as Progress shows it: its name ("Pull-up: slow lowers", "Lat Pulldown 70 lb", "Ski season"), its pill, and one line (what's next, or a date line for a check with a date). All start ticked; untick any this program shouldn't include. None ticked is fine.
46. The picked goals go to the coach with the answers, each with what the program should do for it:
    - **A skill:** the exercises of the step they're on (as it works on them, at its lighter dose), on at least two training days a week (every training day when there's only one).
    - **A heavier weight:** that lift, at least once a week, starting from their best and climbing toward the weight.
    - **A season or event:** the exercises of its workout-target signs still left, at least once a week, with its date and every sign still left told to the coach.
    - **One of their own:** the exercises of any workout-target signs, at least once a week; its quick checks are told to the coach in words.
47. The app checks the first block of what comes back (with rule 28's checks): each exercise a picked goal needs is in it on at least that many days a week, unless the equipment picked doesn't allow it (then it's told to the coach only). Anything missing is sent back to the coach once, as in rule 29. Moving up a step still happens through Readiness (the Finish sheet and Move up), not by the program.
48. The summary has a **Goals** row ("Pull-up: slow lowers, Ski season", or "None"), tappable like the rest. The look-over adds **Your goals**: each picked goal with where it is in the program, worked out in the app from the first block ("Negative Pull-Up on Mon and Fri", "Lat Pulldown 65 lb on Wed"), or "Told to the coach" for a goal with nothing to look for.

### Readiness

The coach helps with readiness checks that have a date (see the Progress spec, Readiness, rules 22 and 24). Both are one coach request each, against the same daily limit, counted only once the coach has answered. Neither shows while the coach is off.

41. **Suggest signs**, on a season or event in **Add something to get ready for**, sends its name and date with the Spellbook and recent training, and asks for two to four signs that say they're ready: workout targets (an exercise from the Spellbook, sets and reps or seconds, done twice in two weeks), how often (workouts of a kind or body area, so many times a week for so many weeks), or quick checks (a question, its unit, where it's ready, and whether lower is better). The coach picks what a beginner could get to by the date. They're listed with where each comes from, each with **Remove**; quick checks of their own can be added beside them. The app keeps only what it can count: Spellbook exercises, known kinds and areas, and sensible numbers.
42. **Build my prep**, on a dated check that isn't Ready and whose date hasn't passed, sends the signs still left, the weekdays they already train (from their planned workouts through the date) and the Spellbook, and asks for a short block: up to four exercises, each with its sets and the training weekdays it goes on. It's shown first to look over: "Adds to your Tue and Thu workouts through Jan 10", each exercise with its sets and days, with **Add to my plan** and **Not now**.
43. **Add to my plan** adds each exercise to the end of the planned workouts on its weekdays from today through the date, where it isn't there already, and says "Added to 6 workouts." with **Undo** until the check is closed. Done and earlier workouts keep what they had.
44. If the coach can't help (busy, no requests left, refused, offline), it says so in plain words, as the photo reading does, and nothing is counted.

## Words on screen

| Where | Words |
|-------|-------|
| Card | "Weekly check-in", "Make this change", "Not now", "Undo", "Refresh", "N more suggestions", "Show less", "Get a new check-in?", "N done · Show", "All done for this week." |
| Limits | "1 coach request left today", "No coach requests left today" |
| On Progress | "Muscles", "Lifts", "Effort", "Past check-ins", "Take a lighter week" |
| Lighter week sheet | "Which week", "How light" |
| Program wizard | "New program", "How do you want to build it?", "Build with the coach", "Build it yourself", "What's it for?", "How long have you trained?", "When does training fit?", "What do you have on hand?", "Just me (bodyweight only)", "Heaviest dumbbell", "Do you train anything else?", "Put it on the calendar with the program", "Warm-ups and stretching", "Go easy on", "Ready to write it?", "Write my program", "How should the coach start?", "From my training", "Start fresh", "What your training shows", "Ready to recommend one?", "Recommend my program", "Which goals should it include?", "Goals", "Uses 1 coach request · N left today" |
| Readiness | "Suggest signs", "Suggested by the coach", "Build my prep", "Add to my plan", "Not now", "Added to N workouts.", "Undo" |
| Look-over | "Draft · not saved yet", "New to you", "Start program", "Save for later", "Change something", "Ask the coach", "Don’t keep it", "From your training", "Your goals", "Told to the coach" |

## Decisions and why

- **2026-11-16:** the Claude API with Antoinette's own key, over free tiers, on-device or rule-based tips.
- **2026-12-08, PRs #295–#297:** weekly check-in card on Progress (option B), 5 a day for everyone; Make this change with a confirm sheet and Undo (option A). Migration 20261208000000_coach.sql (run).
- **2026-12-09, PRs #298–#300:** compact coach card (4A).
- **2026-12-10, PRs #307–#308:** the coach suggests adds for low muscles (option B); Coach page as one scrolling page (option A).
- **2026-12-10, PRs #314, #316:** lighter weeks, option B: Take a lighter week on the Coach page plus the coach suggesting one. No migration.
- **2026-12-11, PRs #331–#334:** equipment photos read by the coach.
- **2026-12-11, Progress review step 3:** the Coach page folded into Progress (option B of the Progress mockup), so the answers to "how am I doing" sit in one place. Its address now opens Progress.
- **2026-12-11:** the program wizard, step by step (Antoinette's call), option B: a look-over draft with Change something, over opening straight in Edit (A) or writing one block at a time (C). No migration: the draft is a coach check-in row whose result has kind "program".
- **2026-12-11:** recommended from your training. Antoinette first picked building on one past program (option A of three), then changed it to looking at every workout done and recommending a program. Antoinette also asked that it still ask what equipment is available, and that the coach may swap free weights and machines either way. Counted in the app, so the numbers are free and the coach request is only for the writing. No migration.
- **2026-12-12:** a suggestion leaves the check-in once it's done, whether made from the card or already true of the plan (Antoinette asked). Changes made from the card keep Undo until leaving Progress. No migration: done is worked out from the plan and the changes kept on the device.

- **2026-12-19, readiness (option C of the readiness mockup):** the coach suggests signs for a season or event and builds a prep block for a dated check, each one request; signs it suggests are limited to what the app can count. No migration.

- **2026-12-28, goals in the program wizard (option B of the goals mockup):** Antoinette asked for a step that asks which goals to build into the program, meaning the goals on Progress (the Readiness checks). A step of its own, with every goal ticked, over chips inside step 1 (A) or only a row on the summary (C). No migration: the picked goals ride with the draft's answers.

- **2026-12-29, going up in weight:** Antoinette saw the coach suggest going back to 60 lb after two weeks at 70 lb × 9 that followed 60 lb × 12. Dropping reps after a weight increase and building them back up is the normal way to train, so the coach now keeps the new weight while reps climb, and the app drops suggestions that would undo it (rules 49 to 52). No migration.

- **2026-12-13:** the coach writes for beginners: it starts with a win, says "lighter week" (never "deload"), skips gym shorthand, never makes a missed session sound like a failure, and names program blocks in plain words. The magical-girl voice stays in the app, not in the coach's own words.

## Not doing

- A coach chat (option C, not picked).
- A planned lighter week per program block (option C, needed a migration, not picked).
- A one-page wizard form (Antoinette chose step by step), and opening a written program straight in Edit (option A).
- The coach writing each next block from the weekly check-in (option C, not picked for now).
- Building on one past program, and a "Build the next one" button on a finished program (replaced by recommending from all training).

## Not yet checked

- Not run against the real Claude since the muscle, lighter-week and photo additions; none of those phone-tested.
- The program wizard: not run against the real Claude. The goals step (rules 45 to 48) is checked by tests and a build only, not phone-tested.
- Readiness's Suggest signs and Build my prep: not run against the real Claude, not phone-tested.
- Going up in weight (rules 49 to 52): checked by tests and a build only, not run against the real Claude, not phone-tested.

## For developers

- Server: `src/backend/coach/` (`access.ts` limits and settings, `gather.ts`, `balance.ts`, `claude.ts` with `SUGGESTION_KINDS`, `scan.ts`; going up in weight, rules 49 to 51, in `packages/core/src/coach/progression.ts`); routes `/api/coach` (GET saved, `?past=1`, POST new), `/api/coach/scan`, `/api/coach/readiness` (POST `ask: "signs"` or `"prep"`, `backend/coach/readiness.ts`), and `/api/coach/program` (GET the waiting draft, POST write or change, PATCH saved or faded). Program wizard: `backend/coach/program.ts` (the request), `shared/programDraft.ts` (answers and draft shapes, and the checks in rule 28). The wizard's steps, order, summary rows, look-over lines and words are in `packages/core/src/coach/wizard.ts`, shared by the web and the phone; the phone keeps a draft through `/api/program-edit` (`do: "keepDraft"`), which saves it with the web's own code and closes it. From your training: `packages/core/src/trainingStory.ts` counts rule 37 from the loaded sessions; its lines ride to the server as the answers' `fromTraining`. Goals (rules 45 to 48): `packages/core/src/coach/programGoals.ts` turns a Readiness check into the answers' `progressGoals` and finds where each sits in a draft; `checkProgram` checks them.
- Settings: `ANTHROPIC_API_KEY`, `COACH_DAILY_LIMIT` (default 5), `COACH_USERS`, `COACH_MODEL` (default claude-opus-5-5); `vendors.config.ts` switch `coach`.
- Screens: `features/progress/CoachCard.tsx` (which suggestions show: `packages/core/src/progress/coachDone.ts`; what Make this change does and what the card says afterwards: `packages/core/src/coach/checkIn.ts`, tested, shared with the phone app), `features/coach/` (CoachSections, LighterWeekSheet, model.ts). Changes: `data/planner/coachChanges.ts` (the phone app reaches it through `/api/coach/change`, `backend/api/coachChange.ts`), `data/planner/lighterWeek.ts`; counting in `packages/core/src/muscleBalance.ts`, and the numbers themselves (Lifts, Muscles, Effort) in `packages/core/src/coach/numbers.ts`, tested, shared with the phone app.
- Data: `coach_checkins` (lighter weeks and program drafts are rows whose result has a `kind`; a draft's result is `{ kind: "program", status, answers, draft }`), `coach_usage`, `coach_take` rpc. Not now and lighter weeks cached in localStorage.
