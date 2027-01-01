# Progress

_Last checked against the code: 2026-12-24 (main after PR #404)._

## What it's for

How training is going: the streak and its weekly shield, this week, the last eight weeks, all-time numbers and personal bests, plus the coach's weekly check-in.

## Where you find it

- **Progress** in the tab bar or sidebar, with today's date beside its title ("Thu, Dec 24"). The Coach page's old address opens it too. The cards open what they sum up (the next session, the week and month on the calendar, the Chronicle).
- **The streak row on the Calendar** (today's Day view), which turns into **Your week in review** at the week's edges (see below).

## How it works

The page runs in three named parts, in the order you think about a week. Their names are small-capital section headings, the same style as the cards' own headings ("Weekly check-in", "Readiness"):

- **Your week** (how it went): the week in review (Saturday and Sunday) and This week. The streak has no card of its own: it sits at the top of the first of these cards, above a line. When neither shows (nothing planned this week, rule 17), the streak stands alone in a card of its own. Every card here is drawn as the gem card, the soft pink-to-teal wash.
- **Up next** (what to do): the coach's **Weekly check-in**, then **Readiness**. With the coach off, just Readiness.
- **Look back** (digging deeper): one card of three rows: **The numbers**, the **Chronicle** ("31 entries") and **Quests, bosses and achievements** ("On your Profile").

**The numbers** opens its own page (Back returns to Progress, and says "Progress" even when the page was opened from a link), with **Personal bests** and **All time** first, then **Lifts** (from the coach's numbers), **What you stuck with**, **Muscles** and **Effort** with Take a lighter week (see the Coach spec), **How it feels** (the moods from Chronicle entries, all time; moved from the Profile on 2026-12-24), and **Past check-ins** last. The row's line names what's there ("Bests, all time, lifts, muscles, effort"; "Bests, all time, what you stuck with" when the coach's numbers aren't there). It shows even when the coach is off.

### Streak

1. The streak counts **days with something planned** in a row where every workout was done. Rest days (nothing planned) neither add to it nor break it.
2. The streak, at the top of the week card, says "3 day streak" and a line: "Today is done.", "Today's quest is waiting. Finish it to reach 4.", "Rest day — the streak holds." or "Finish everything planned for a day to start one."
3. It shows a dot for each of the last seven training days, as the calendar draws them (done, partly done, missed, today still to do). There's no key on Progress: the Calendar's day dots are the same, and each day reads out its name and status to a screen reader.

### Streak shields

4. **One free shield a week** (Sunday to Saturday). The first planned day in the week that went unfinished, and that no charm already covers, is shielded automatically: it keeps the streak going but doesn't add to it. Today never needs one, since it isn't over.
5. At the end of the streak's line while there's one to keep, the same words as on the Calendar: **"Shield ready this week."** or **"Shield used on Tuesday."**
6. A shielded day shows a shield on the calendar instead of a miss.
7. Nothing is stored: shields are worked out from the plan, so they're the same on every device. Moonwalk charms that cover a day (Streak Ward, Second Wind, Moon Shift, Bookmark Ribbon) count the same way.

### On the Calendar

8. Today's Day view has one row that opens Progress, at the foot of the quest (or boss) card (on its own on a rest day). It isn't shown for another day, or on a brand-new account.
9. **Saturday:** "Your week in review", with "5 of 6 sessions done" for this week, and the streak under it ("18 day streak").
10. **Sunday** (a new week starts): "Your week in review", with "Last week: 5 of 6 sessions done", and the streak under it.
11. **Other days**, or a Saturday or Sunday with no sessions in the week it would sum up: "18 day streak", with "Shield ready this week" or "Shield used on Tuesday" under it. With no streak, there's no row.
12. On Saturday and Sunday with no streak, the line under it says "Finish everything planned for a day to start a streak."

### Week in review

13. On **Saturday**, under the streak, in the same gem card (the soft pink-to-teal wash), **Your week** sums up this week (its range as the label): "6 of 7 sessions done", and a tile for each kind of win the week had: **new bests** ("2 new bests", naming the biggest with what it beat: "Lat Pulldown 60 lb, was 55 lb"), **XP** ("+340 XP", with how far to the next rank), **achievements** ("3 achievements", naming the first) and a **boss beaten** (by name). A check that turned Ready or was reached that week gets a **Ready** tile too (rule 23). A week with none of those says "Every session counts. A new week starts tomorrow."
14. On **Sunday** the same card sums up **Last week** instead, saying "Every session counts." when it had no wins.
15. A new best here is a lift whose heaviest weight in a session that week beats its heaviest in every earlier session. The first time doing an exercise is never a best. One per exercise, its heaviest of the week. Rides, runs and timed holds aren't counted.
16. The card shows only for a week that had something planned. On Saturday it takes This week's place; on Sunday This week follows it.

### A week with nothing planned

17. When nothing is planned this week (Sunday to Saturday, done or not), Progress shows nothing about this week: no This week card and no "Nothing planned this week yet". The streak stands alone in its gem card. A week that had workouts but has none left from today on still shows This week, with what was done and missed.
18. **Week sealed** on the Calendar's Week view has **See your week**, which opens Progress. Only for the week today is in, since that's the week Progress is about.

### Readiness

Readiness asks one question of each thing you're working toward: **am I ready for the next step?** It replaced Your goals (see Decisions).

19. **Readiness** sits in Up next, under the Weekly check-in. Each check takes two lines: its name ("Pull-up: slow lowers", "Lat Pulldown 70 lb", "Ski season") with its pill, then one line saying what's next or what's left (for a check with a date, its date line instead, rule 24) with a dot for each sign. A screen reader also hears how many are met ("2 of 3 signs"). The pill says **Ready**, **Almost** (every sign met but one, when it has at least two), **Not yet**, or **Reached Dec 9** once a skill's last step or a weight is reached. A check with a date says **On track** or **Behind** instead of Almost or Not yet (rule 24). Up to six checks. With none: "Pick something to get ready for, and Progress tells you when you are." and **Add something to get ready for**. If they can't be read (offline, say), the card isn't shown.
20. **Signs.** A check is **Ready** when every one of its signs is met. Each sign is one of these, and says where you are on it:
    - **From your logs**, a workout target: an exercise with sets × reps ("Scapular Pull-Up 3 × 8"), sets × time ("Dead Hang 3 × 30 sec") or a weight ("65 lb × 8"), done in **two workouts in the last 14 days**, so one great day doesn't rush you. A workout counts when it has that many sets at or over the reps (and weight). An exercise ticked without its sets logged counts its planned sets, and a timed one its planned time, since holds aren't logged. Each side of a one-side-at-a-time exercise counts as the same exercise. Where you are: "Dec 11 and Dec 16" once met; "Once so far (Dec 11)"; or your best in the last 14 days and how far to go ("Best 22 sec (Dec 16). 8 sec to go.", "Best 3 × 6 (Dec 16)").
    - **From your logs**, how often: done workouts of a kind or body area at least so many times a week for so many weeks in a row, ending last week (or this week, once this week has reached it): "Legs twice a week for 4 weeks", "Cardio (runs, walks, rides) twice a week for 3 weeks". Weeks run Sunday to Saturday. Where you are: "3 of 4 weeks" or "Once a week now". A streak of so many days ("A 30 day streak") is counted the same way, from the streak.
    - **Time on this step**: at least so many weeks since the step began, because muscles get strong faster than tendons. "Since Nov 24", or "1 more week".
    - **Quick check**: something the app can't see, answered in the weekend check-in (rule 25), like "How long can you hold a wall sit?" or "How far is your front hip from the floor?". It's met when the latest answer reaches it (higher is better, or lower, as the check says). Where you are: "Last: 50 sec (Dec 7)", or "Not asked yet".
21. **Tapping a check** opens it: its name, the pill, each sign with where it comes from (**From your logs**, **Time**, **Quick check**) and where you are, **To get there** (the sign still left, and the workouts in your plan that hold its exercise), and for a skill **What changes when you move up** and its steps, done ones ticked. **Remove** takes it off.
22. **Add something to get ready for** asks **What do you want to be ready for?**:
    - **The next step of a skill**: **Pull-up**, **Push-up**, **Front splits** or **Handstand**, with their steps and signs built in (the table below). The check starts on the first step whose signs your logs don't already meet: "You're on step 3 of 5: slow lowers. We worked that out from your logs." Its time on the step starts that day.
    - **A heavier weight**: any lift you've logged a weight for, and the weight you want ("70 lb"), above your best. Its sign is the step below it for your usual reps, from your logs ("65 lb × 8, twice in 2 weeks"); usual reps are the reps you've logged most for it (8 when none).
    - **A season or event**: its name and date ("Ski season", Jan 10). With the coach on, **Suggest signs** asks the coach for two to four signs (one coach request), which you can take or remove; you can add quick checks of your own either way.
    - **Something of my own**: a name and one to four quick checks of your own (the question, its unit, where it's ready, and whether lower is better).
The built-in skills. A step's exercises go into your workouts when you move up; the last step is reached when its signs are met.

| Skill | Steps, and the signs to move on from each |
|-------|-------------------------------------------|
| Pull-up | 1 Dead hang: Dead Hang 3 × 30 sec; 2 weeks. 2 Scapular pull-ups: Scapular Pull-Up 3 × 8, Hollow Body Hold 3 × 30 sec; 3 weeks. 3 Slow lowers: Negative Pull-Up 3 × 5; 3 weeks. 4 Assisted pull-ups: Assisted Pull-Up 3 × 8; 3 weeks. 5 Pull-up: Pull-Up 1 × 1 (reached). |
| Push-up | 1 Wall push-ups: Wall Push-Up 3 × 15; 2 weeks. 2 Incline push-ups: Incline Push-Up 3 × 12; 2 weeks. 3 Knee push-ups: Knee Push-Up 3 × 12; 2 weeks. 4 Push-up: Push-Up 1 × 1 (reached). |
| Front splits | 1 Open the hips: High Lunge Hold 3 × 45 sec, Couch Stretch 2 × 45 sec; 3 weeks. 2 Get lower: Split Slide 2 × 10, quick check front hip 4 in or less from the floor; 3 weeks. 3 Hold it: Front Split Hold 3 × 30 sec, quick check front hip on the floor (reached). |
| Handstand | 1 Plank: Forearm Plank 3 × 45 sec; 2 weeks. 2 Pike push-ups: Pike Push-Up 3 × 10; 3 weeks. 3 Wall handstand: Chest-to-Wall Handstand 3 × 30 sec; 3 weeks. 4 Handstand: quick check 10 sec balanced with no wall (reached). |

Each step works on its exercises at a lighter dose than its sign (Dead Hang 3 × 20 sec, Scapular Pull-Up 3 × 5, Negative Pull-Up 3 × 3 and so on).

23. **When you're ready.** The app looks after each finished workout. When a check's last sign is met:
    - The **Finish sheet** says so: "You're ready for slow lowers", why ("Hollow Body Hold 3 × 30 sec today. That was the last sign."), and for a skill step or a weight **Move up next pull day** (naming the next workout that holds the step's exercise) and **Not yet**. Another check that moved gets one line: "Also: Ski season, 3 of 4 signs."
    - The first day it's seen ready is saved, and the week in review gets a **Ready** tile naming it.
    - There's no phone notification (the workout notification buzzed the watch and was taken out, see removed.md).
24. **Move up.** The next workout (today on) that holds a ready step's exercise shows **Move up to slow lowers?** inside its card on the Day view, above its button: what changes ("Scapular Pull-Up 3 × 8 → Negative Pull-Up 3 × 3") with **Move up** and **Not today**.
    - **Move up** swaps the step's exercises for the next step's in that workout and every later planned one, adds any the Spellbook doesn't have, starts the next step's time, and says "Moved up to slow lowers." with **Undo** until you leave the day. A weight check sets that weight on the exercise in those workouts and becomes Reached.
    - **Not today** asks again on the next workout that holds it. **Not yet** on the Finish sheet does the same.
    - A check with a **date** shows "Jan 10 · 3 weeks to go" and its dots of signs met. It's **On track** while every how-often and time sign can still be met by the date (the weeks it still needs are no more than the weeks left), and **Behind** otherwise, saying what to add ("Add one leg day a week"). After the date the check says "Jan 10 has passed" and stays until removed. With the coach on, **Build my prep** (one coach request) adds a short block for the signs still left to the days you already train, through the date, shown first to look over.
25. **Quick checks** are asked in the week in review on Saturday and Sunday, one at a time, after what the week did: "How long can you hold a wall sit?", "Last time: 50 sec (Dec 7). Ready at 90 sec.", a number to step or type, **Skip** and **Save**. Each check is asked once a weekend; a check added that weekend isn't asked. Signs the app can see in your logs are never asked. No reminder or notification goes with it.

### Trials

26. A **Trial** is a short test workout (about 15 minutes) for one check: each workout-target sign as one all-out set (as many reps as you can, or your longest hold, at the sign's weight), and each quick check as a test you answer at the end. Time signs aren't tested; they still have to be met.
27. When a skill or own check turns **Almost**, and its last Trial was at least two weeks ago, a Trial is put on the next day you already train, as a one-off session after that day's workout: "Trial of the Pull-up · about 15 min". It's shown on the check too ("Trial on Sat, Dec 27"), where it can be moved to another day or taken off (taken off, the next comes two weeks on). Only one Trial waits at a time, and it's never the day Move up or prep lands on. Its quick checks are asked on its Finish sheet.
28. Finishing a Trial shows each test as **Passed** or **Not yet** with what was needed ("58 sec · needed 45"). A passed test counts its sign as met from that day (a set of the sign's reps or time, or more, counts as the two workouts). All passed: "Trial passed!" and the check turns Ready, as in rule 23. Not all: "So close! 2 of 3", naming the one to grow, and the next Trial comes two weeks on. A Trial earns XP like any workout and counts toward the streak.

### Your goals, before readiness

29. Goals set before readiness turn into checks the first time Progress loads, and the goals are gone after: a lift goal becomes a heavier-weight check; a hold goal, a check of my own with the workout target "3 × N sec"; sessions a week, a check of my own with the how-often sign; a streak goal, a check of my own with that streak as its sign; an own number, a check of my own with that quick check (its answers kept); own steps, a quick check of how many steps are done. A reached goal stays Reached with its date.
30. Checks are saved to the account (in the coach's table, like goals were), so they're on every device. No migration.

### What you stuck with

31. **What you stuck with** lists changes to your training that lasted: an exercise or workout you started at least two weeks after your first finished session, kept up for at least three weeks (counting the weeks from its first time through last week), on at least three in four of those weeks, and done in the last 14 days.
32. Each says what it is, since when and how often: "Dead Hang", "Since Nov 9 · 5 of 5 weeks". The longest-kept first, up to five.
33. Counted from finished sessions (an exercise counts when it was ticked or its sets logged; a workout when the session was done). Warm-ups and stretches count too.
34. With nothing yet: "Something new you keep up for three weeks shows up here."

### This week and the chart

35. "This week" is always the Sunday-to-Saturday week today is in. The card says done, partly done and not done (days gone by) and to go (today on), with a matching bar ("2 done · 2 not done · 1 to go"), the same words as the Calendar.
36. **Sessions per week** charts the last eight weeks, this one last ("Now"), each bar labeled with its Sunday. Picking a week lists its sessions. With no entries yet, it says what will show up instead of empty bars.

### All time and personal bests

37. **All time** (up to today), on The numbers: **Sessions** done, **Longest streak** in days, and **Average** a week. The same card holds **Sessions per week** (rule 36) under them, then a row to this month on the calendar ("December · 18 workouts"). The Chronicle's row is in Look back on Progress.
38. **Personal bests**, first on The numbers: the four heaviest lifts, the two longest holds of timed exercises ("Dead Hang 45 sec", from finished sessions as planned, since holds aren't logged), then **Longest ride** and **Longest run/walk** in miles. A lift opens its exercise page with History. Empty: "Tick off an exercise with a weight, or finish a ride, and your bests show up here."

### Rank

39. Progress and Profile share the rank and XP (see the Ranks and rewards spec), including "N% to Novice guardian" or "Beat Hollow Moon to reach …" when a boss holds the next rank back.

## Words on screen

| Where | Words |
|-------|-------|
| Streak | "3 day streak", "Today is done.", "Rest day — the streak holds.", "Last 7 training days" |
| Shield | "Shield ready this week.", "Shield used on Tuesday." |
| Week in review | "Your week", "Last week", "6 of 7 sessions done", "2 new bests", "was 55 lb", "+340 XP", "3 achievements", "Boss beaten", "Every session counts. A new week starts tomorrow." |
| Readiness | "Readiness", "Add something to get ready for", "Pick something to get ready for, and Progress tells you when you are.", "What do you want to be ready for?", "The next step of a skill", "A heavier weight", "A season or event", "Something of my own", "Ready", "Almost", "Not yet", "On track", "Behind", "Reached Dec 9", "2 of 3 signs", "From your logs", "Time", "Quick check", "To get there", "What changes when you move up", "Suggest signs", "Build my prep", "You're ready for slow lowers", "Move up next pull day", "Not yet", "Move up to slow lowers?", "Move up", "Not today", "Moved up to slow lowers.", "Undo", "Jan 10 · 3 weeks to go", "Remove", "Skip", "Save" |
| Trials | "Trial of the Pull-up", "about 15 min", "Trial on Sat, Dec 27", "Passed", "Not yet", "needed 45", "Trial passed!", "So close! 2 of 3" |
| What you stuck with | "What you stuck with", "Since Nov 9 · 5 of 5 weeks", "Something new you keep up for three weeks shows up here." |
| Week sealed | "See your week" |
| Calendar row | "Your week in review", "5 of 6 sessions done", "Last week: 5 of 6 sessions done", "18 day streak", "Shield ready this week", "Shield used on Tuesday" |
| Cards | "Your week", "Up next", "Look back", "This week", "Weekly check-in", "Bests, all time, lifts, muscles, effort", "The numbers", "Chronicle", "Sessions per week", "All time", "Personal bests", "Quests, bosses and achievements" |
| All time | "Sessions", "Longest streak", "Average" |

## Decisions and why

- **2026-12-19, readiness (option C of the readiness mockup):** goals became readiness checks. Antoinette wanted to be told when to move on (the next pull-up step, ski season) rather than track a number. Each check has a few signs, mostly counted from the logs (twice in two weeks, so one good day doesn't rush you), plus time on a step for tendons and quick checks for what the app can't see. The app says so on the Finish sheet and offers Move up on the next workout, with Undo; Trials test the rest every couple of weeks. Over A (readiness on Progress only) and B (without Trials). No notification, because of the watch. Saved in the coach's table like goals, so no migration. Built in steps.
- **2026-12-20, Progress review (option B):** after the cut to seven parts the page still felt long, crowded and out of order: it jumped from today to last week, the next step, next week, then all time, and two cards summed up the week. Progress is now three named parts, Your week, Up next and Look back. Personal bests and All time moved to the top of The numbers, since they hardly change from week to week and new bests already show in the week in review and mid-workout. The streak joined the week card as its top lines (Antoinette's pick, since the Calendar already shows it every day), without its key or its boxed shield line, and readiness rows went to two lines. That leaves four cards: the week, the check-in, readiness and Look back. Over A (trim each card, same order) and C (also hide the quick check, Not-yet checks and the check-in's suggestions behind taps).
- **2026-12-24, nothing planned:** Antoinette asked to take out everything about this week when nothing is planned, rather than an empty card. The Planning a week card (Repeat last week, Pick a program, Build one with the coach, Add a workout) went with it, since it only showed then; see removed.md. A week with workouts but none left still shows This week, since what was done is real.
- **2026-12-21, gem week in review:** with the streak inside it, the pink week-in-review card was pink on pink and hard on the eyes. Antoinette picked the gem card's soft pink-to-teal wash instead (over plain white), with its wins and the quick check on white, and the same for This week and Planning a week, so the week card looks the same every day.
- **2026-12-08, PR #293:** personal bests open the exercise's page; quests moved to the Profile (option 7A).
- **2026-12-19, whole-app review (option 5A):** Progress had grown to fourteen sections. It keeps seven: the weekly review and what you act on stay; the coach's breakdowns and What you stuck with moved behind See the numbers, and the chart, all-time numbers and counts became one All time card. Over B (two tabs), which would hide half of what should feel like one weekly review.
- **2026-12-08, PR #296:** the coach's weekly check-in card on Progress (option B).
- **2026-12-11, Progress review:** Progress was rarely opened: nothing led to it, and it had no moment in the week. Option B of the mockup was picked: Progress becomes a weekly review that changes with the week (the week in review on Saturday and Sunday, planning a new week, then the coach's breakdowns and goals). Built in steps; the first is the Calendar row, which is a single row rather than a separate streak strip, since the Day view's week already shows each day's dot.
- **2026-12-12, own goals:** the second half of option B. Own goals move only by the weekend check-in, asked inside the week in review you're already looking at, so there's no reminder to turn off. One question per goal per weekend, with Skip, keeps it light.
- **2026-12-11, goals (option B of the goals mockup):** goals the app tracks itself first; "My own" goals with a weekend "how close?" check-in come next, as their own step. Saved as notes in the coach's table (rows whose result has kind "goal", as lighter weeks are), so no migration.
- **2026-12-11, step 4:** what you stuck with (from the question "which changes have I stuck with?"), and the longest holds among the bests, since much of the training is timed (dead hangs, splits holds). No migration.
- **2026-12-11, step 3:** the Coach page's numbers moved onto Progress and the Coach page went. Lifts comes first (how far you've come), then Muscles (what you're missing), then Effort.
- **2026-12-11, step 2:** the week in review and planning a week. "See your week" went on Week sealed but not on the Finish sheet, which is a form that saves the workout: a link there would leave before saving. Repeat last week stands in for the mockup's "Start the next block", since a finished program has no next block to start.
- **2026-12-11, PRs #329–#330:** streak shields, option A: one free shield a week, used automatically, no migration (over earning them with perfect weeks, or asking "Use shield").
- **2026-12-19, whole-app review:** the front split quick checks are in inches (4 in, then on the floor), not cm, to match the rest of the app.
- **2026-12-24, design review (page tops, option A):** the date sits beside the title instead of on a line under it, and the three parts' names use the same small-capital heading as the cards inside them (they were bold, with small capitals under them). Over B (Profile left as it is), which only differs on the Profile.
- **2026-12-28, button levels:** Progress is a page of separate cards, so each card keeps its main action solid: the check-in's suggestion buttons ("Change 2 workouts", "Move to Thu", "Make a week lighter") and **Add something to get ready for** (Antoinette's call), an exception to one solid button per screen.

## Not doing

- Weekly challenges (removed, see [removed.md](removed.md)).

## Not yet checked

- Streak shields haven't been tried on a phone.
- The Calendar row hasn't been tried on a phone.
- The week in review hasn't been tried on a phone.
- What you stuck with and the longest holds haven't been tried on a phone.
- The three-part page (Your week, Up next, Look back) hasn't been tried on a phone.
- Readiness is being built in steps (from 2026-12-19). Built: the checks on Progress, opening one, Add, the weekend quick checks, the Ready tile, goals turned into checks, the Finish sheet's news and Move up on the Day view, with Undo, the coach's Suggest signs and Build my prep (coach spec, rules 41 to 44), and Trials. Not tried on a phone, and the coach parts not tried with the real coach.

## For developers

- Coach numbers: `features/coach/CoachSections.tsx`.
- Screens: `src/frontend/features/progress/` (ProgressScreen with its three parts, StreakBanner, ThisWeekCard, CoachCard, SessionsPerWeekCard, AllTimeCard, PersonalBestsCard, RanksDialog, NumbersScreen for The numbers at /progress/numbers); values in `progress/model.ts`.
- Readiness: `packages/core/src/readiness/readiness.ts` (signs and checks, tested; shared with the phone app like the rest of that folder) and `packages/core/src/skills.ts` (the built-in skills, tested). The workouts it reads: `readiness/readinessData.ts` (tested). On screen: `progress/ReadinessCard.tsx` (the card, a check opened, Add, and the weekend quick check) and `progress/MoveUpCard.tsx` (Move up inside a Day view workout card, and the Finish sheet's news). What Move up changes: `readiness/moveUp.ts` (tested), saved by `data/planner/moveUp.ts`. Trials: `readiness/trials.ts` (which check, on which day, how it went; tested), put on the calendar by `data/planner/moveUp.ts` and shown in the check and on the Finish sheet (`FinishTrial` in `progress/MoveUpCard.tsx`). Saved by `data/planner/readiness.ts` in `coach_checkins` (kind "readiness"; the rows are read and written by `readiness/rows.ts`), which also turns old goal rows (kind "goal", read by `progress/goals.ts`) into checks in place.
- What you stuck with: `packages/core/src/progress/stuckWith.ts` (tested), card `StuckWithCard`. Longest holds: `packages/core/src/progress/holds.ts` (tested).
- Week in review and its new bests: `packages/core/src/progress/weekReview.ts` (tested); card `WeekReviewCard`.
- The Calendar row's words: `packages/core/src/progress/weekRow.ts` (tested), shown by `calendar/CalendarScreen.tsx`.
- Streak and weekly buckets: `planner/store/derive/stats.ts`. Shields: `packages/core/src/streak/shields.ts`.
