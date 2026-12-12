# Progress

_Last checked against the code: 2026-12-11 (main after PR #355)._

## What it's for

How training is going: the streak and its weekly shield, this week, the last eight weeks, all-time numbers and personal bests, plus the coach's weekly check-in.

## Where you find it

- **Progress** in the tab bar or sidebar. The Coach page's old address opens it too. The cards open what they sum up (the next session, the week and month on the calendar, the Chronicle).
- **The streak row on the Calendar** (today's Day view), which turns into **Your week in review** at the week's edges (see below).

## How it works

The page runs top to bottom: streak, the week in review (Saturday and Sunday), This week, **Your goals**, the coach's Weekly check-in, then **Lifts** (from the coach's numbers), **What you stuck with**, then **Muscles** and **Effort** with Take a lighter week (see the Coach spec), Sessions per week, All time, a row to "Quests, bosses and achievements" (on the Profile), Personal bests, Chronicle and this month's counts, and **Past check-ins** last.

### Streak

1. The streak counts **days with something planned** in a row where every workout was done. Rest days (nothing planned) neither add to it nor break it.
2. The streak card says "3 day streak" and a line: "Today is cleared.", "Today's quest is waiting. Finish it to reach 4.", "Rest day — the streak holds." or "Finish everything planned for a day to start one."
3. It shows a dot for each of the last seven training days, as the calendar draws them (done, partly done, missed, today still to do), with a key naming only the dots showing.

### Streak shields

4. **One free shield a week** (Sunday to Saturday). The first planned day in the week that went unfinished, and that no charm already covers, is shielded automatically: it keeps the streak going but doesn't add to it. Today never needs one, since it isn't over.
5. Under the streak while there's one to keep: **"Shield ready. Miss one day this week and your streak holds."** or **"Shield used on Tuesday. A new one comes Sunday."**
6. A shielded day shows a shield on the calendar instead of a miss.
7. Nothing is stored: shields are worked out from the plan, so they're the same on every device. Moonwalk charms that cover a day (Streak Ward, Second Wind, Moon Shift, Bookmark Ribbon) count the same way.

### On the Calendar

8. Today's Day view has one row above the quest (or boss) card that opens Progress. It isn't shown for another day, or on a brand-new account.
9. **Saturday:** "Your week in review", with "5 of 6 sessions done" for this week, and the streak under it ("18 day streak").
10. **Sunday** (a new week starts): "Your week in review", with "Last week: 5 of 6 sessions done", and the streak under it.
11. **Other days**, or a Saturday or Sunday with no sessions in the week it would sum up: "18 day streak", with "Shield ready this week" or "Shield used on Tuesday" under it. With no streak, there's no row.
12. On Saturday and Sunday with no streak, the line under it says "Finish everything planned for a day to start a streak."

### Week in review

13. On **Saturday**, under the streak, **Your week** sums up this week (its range as the label): "6 of 7 sessions done", and a tile for each kind of win the week had: **new bests** ("2 new bests", naming the biggest with what it beat: "Lat Pulldown 60 lb, was 55 lb"), **XP** ("+340 XP", with how far to the next rank), **achievements** ("3 achievements", naming the first) and a **boss beaten** (by name). A goal reached that week gets a tile too (rule 24). A week with none of those says "Every session counts. A new week starts tomorrow."
14. On **Sunday** the same card sums up **Last week** instead, saying "Every session counts." when it had no wins.
15. A new best here is a lift whose heaviest weight in a session that week beats its heaviest in every earlier session. The first time doing an exercise is never a best. One per exercise, its heaviest of the week. Rides, runs and timed holds aren't counted.
16. The card shows only for a week that had something planned. On Saturday it takes This week's place; on Sunday This week follows it.

### Planning a week

17. When nothing is planned from today to Saturday, the This week card says **"Nothing planned this week yet"** with:
    - **Repeat last week (4 sessions)**: each of last week's sessions copied seven days on, for the days from today on. They're one-off sessions, not part of a program. Then "4 sessions are on this week." and the Calendar's Week view opens. Hidden when none of last week's days fall from today on.
    - **Pick a program**: Your programs.
    - **Build one with the coach**: the program wizard, when the coach is on.
    - **Add a workout**.
18. **Week sealed** on the Calendar's Week view has **See your week**, which opens Progress. Only for the week today is in, since that's the week Progress is about.

### Your goals

19. **Your goals** sits under This week. Each goal shows what it is, how close you are and a bar:
    - **A lift:** "Lat Pulldown 70 lb", "60 of 70 lb" (your best, as in Personal bests).
    - **A hold:** "Dead Hang 60 sec", "45 of 60 sec" (your longest hold, as in Personal bests).
    - **Sessions a week:** "4 sessions a week", "3 of 4 this week". It's never reached for good; the bar starts again each Sunday.
    - **A streak:** "30 day streak", "12 of 30 days".
    - **My own:** a goal the app can't measure, by its name. Either a number you measure yourself, where lower or higher can be better ("Front splits", "10 cm to go", "Started at 30 cm on Nov 2"), or steps you set, in order ("1 of 3 steps", "Next: Hips square"). It moves when you answer the weekend check-in (rule 24).
    - With a date set, "By Jan 31" under it.
20. A lift, hold, streak or own goal is **reached** once you get there (an own number at its **Done at**, or the last step). It then says "Reached Dec 9" with a check, and stays until removed. The date is the first time Progress sees it reached.
21. **Add a goal** opens a sheet: **What kind** (Lift, Hold, Sessions a week, Streak, My own), then the exercise (from the lifts or holds you've done), the **Target** with where you are now under it ("Your best now is 45 sec"), and **By when** (optional). The target has to be above where you are now, and sessions a week is 1 to 7. Up to six goals.
    - **My own** asks for **Your goal** (its name) and **How you'll measure it**: **A number** (**Where you are now**, **Done at**, and what it's **Measured in**, like "cm"; lower is better when Done at is below where you are now) or **Steps I set** (two to five steps, in order).
22. Tapping a goal shows it with **Remove goal**.
23. With no goals: "Set a goal and Progress keeps track of it for you." and **Add a goal**.
24. A goal reached that week is a tile in the week in review: "Goal reached", naming it.
    - On Saturday and Sunday the week in review also asks how close each own goal is, one at a time: "Front splits: how close are you?", with "Last time: 15 cm (Nov 29)" (or where it started, or "No steps done yet"), a number to step or type (or the step you've reached, or "Not started"), **Skip** and **Save**.
    - It asks once a weekend: saved or skipped, that goal isn't asked again until next Saturday. A goal set that weekend isn't asked. No reminder or notification goes with it.
25. Goals are saved to the account, so they're on every device. If they can't be read (offline, say), the card isn't shown.

### What you stuck with

26. **What you stuck with** lists changes to your training that lasted: an exercise or workout you started at least two weeks after your first finished session, kept up for at least three weeks (counting the weeks from its first time through last week), on at least three in four of those weeks, and done in the last 14 days.
27. Each says what it is, since when and how often: "Dead Hang", "Since Nov 9 · 5 of 5 weeks". The longest-kept first, up to five.
28. Counted from finished sessions (an exercise counts when it was ticked or its sets logged; a workout when the session was done). Warm-ups and stretches count too.
29. With nothing yet: "Something new you keep up for three weeks shows up here."

### This week and the chart

30. "This week" is always the Sunday-to-Saturday week today is in. The card says done, partly done and missed (days gone by) and to go (today on), with a matching bar.
31. **Sessions per week** charts the last eight weeks, this one last ("Now"), each bar labeled with its Sunday. Picking a week lists its sessions. With no entries yet, it says what will show up instead of empty bars.

### All time and personal bests

32. **All time** (up to today): **Sessions** done, **Longest streak** in days, and **Average** a week.
33. **Personal bests**: the four heaviest lifts, the two longest holds of timed exercises ("Dead Hang 45 sec", from finished sessions as planned, since holds aren't logged), then **Longest ride** and **Longest run/walk** in miles. A lift opens its exercise page with History. Empty: "Tick off an exercise with a weight, or finish a ride, and your bests show up here."

### Rank

34. Progress and Profile share the rank and XP (see the Ranks and rewards spec), including "N% to Novice guardian" or "Beat Hollow Moon to reach …" when a boss holds the next rank back.

## Words on screen

| Where | Words |
|-------|-------|
| Streak | "3 day streak", "Today is cleared.", "Rest day — the streak holds.", "Last 7 training days" |
| Shield | "Shield ready.", "Shield used on Tuesday. A new one comes Sunday." |
| Week in review | "Your week", "Last week", "6 of 7 sessions done", "2 new bests", "was 55 lb", "+340 XP", "3 achievements", "Boss beaten", "Every session counts. A new week starts tomorrow." |
| Goals | "Your goals", "Add a goal", "What kind", "Lift", "Hold", "Sessions a week", "Streak", "Target", "By when", "Your best now is 45 sec", "60 of 70 lb", "3 of 4 this week", "Reached Dec 9", "Remove goal", "Goal reached", "Set a goal and Progress keeps track of it for you.", "My own", "Your goal", "How you'll measure it", "A number", "Steps I set", "Where you are now", "Done at", "Measured in", "10 cm to go", "Started at 30 cm on Nov 2", "1 of 3 steps", "Next: Hips square", "Step 1", "Add a step", "Front splits: how close are you?", "Last time: 15 cm (Nov 29)", "No steps done yet", "Not started", "Skip", "Save" |
| What you stuck with | "What you stuck with", "Since Nov 9 · 5 of 5 weeks", "Something new you keep up for three weeks shows up here." |
| Planning a week | "Nothing planned this week yet", "Repeat last week (4 sessions)", "Pick a program", "Build one with the coach", "Add a workout", "4 sessions are on this week.", "See your week" |
| Calendar row | "Your week in review", "5 of 6 sessions done", "Last week: 5 of 6 sessions done", "18 day streak", "Shield ready this week", "Shield used on Tuesday" |
| Cards | "This week", "Weekly check-in", "Sessions per week", "All time", "Personal bests", "Quests, bosses and achievements" |
| All time | "Sessions", "Longest streak", "Average" |

## Decisions and why

- **2026-12-08, PR #293:** personal bests open the exercise's page; quests moved to the Profile (option 7A).
- **2026-12-08, PR #296:** the coach's weekly check-in card on Progress (option B).
- **2026-12-11, Progress review:** Progress was rarely opened: nothing led to it, and it had no moment in the week. Option B of the mockup was picked: Progress becomes a weekly review that changes with the week (the week in review on Saturday and Sunday, planning a new week, then the coach's breakdowns and goals). Built in steps; the first is the Calendar row, which is a single row rather than a separate streak strip, since the Day view's week already shows each day's dot.
- **2026-12-12, own goals:** the second half of option B. Own goals move only by the weekend check-in, asked inside the week in review you're already looking at, so there's no reminder to turn off. One question per goal per weekend, with Skip, keeps it light.
- **2026-12-11, goals (option B of the goals mockup):** goals the app tracks itself first; "My own" goals with a weekend "how close?" check-in come next, as their own step. Saved as notes in the coach's table (rows whose result has kind "goal", as lighter weeks are), so no migration.
- **2026-12-11, step 4:** what you stuck with (from the question "which changes have I stuck with?"), and the longest holds among the bests, since much of the training is timed (dead hangs, splits holds). No migration.
- **2026-12-11, step 3:** the Coach page's numbers moved onto Progress and the Coach page went. Lifts comes first (how far you've come), then Muscles (what you're missing), then Effort.
- **2026-12-11, step 2:** the week in review and planning a week. "See your week" went on Week sealed but not on the Finish sheet, which is a form that saves the workout: a link there would leave before saving. Repeat last week stands in for the mockup's "Start the next block", since a finished program has no next block to start.
- **2026-12-11, PRs #329–#330:** streak shields, option A: one free shield a week, used automatically, no migration (over earning them with perfect weeks, or asking "Use shield").

## Not doing

- Weekly challenges (removed, see [removed.md](removed.md)).

## Not yet checked

- Streak shields haven't been tried on a phone.
- The Calendar row hasn't been tried on a phone.
- The week in review and planning a week haven't been tried on a phone.
- What you stuck with and the longest holds haven't been tried on a phone.
- Goals haven't been tried on a phone, nor own goals and the weekend check-in.

## For developers

- Coach numbers: `features/coach/CoachSections.tsx`.
- Screens: `src/frontend/features/progress/` (ProgressScreen, StreakBanner, ThisWeekCard, CoachCard, SessionsPerWeekCard, AllTimeCard, PersonalBestsCard, CountCard, RanksDialog); values in `progress/model.ts`.
- Goals: `progress/goals.ts` (tested), `progress/GoalsCard.tsx`, saved by `data/planner/goals.ts` in `coach_checkins`.
- What you stuck with: `progress/stuckWith.ts` (tested), card `StuckWithCard`. Longest holds: `progress/holds.ts` (tested).
- Week in review and its new bests: `progress/weekReview.ts` (tested); cards `WeekReviewCard`, `PlanWeekCard`.
- The Calendar row's words: `progress/weekRow.ts` (tested), shown by `calendar/CalendarScreen.tsx`.
- Streak and weekly buckets: `planner/store/derive/stats.ts`. Shields: `features/streak/shields.ts`.
