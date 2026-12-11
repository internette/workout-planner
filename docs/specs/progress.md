# Progress

_Last checked against the code: 2026-12-11 (main after PR #355)._

## What it's for

How training is going: the streak and its weekly shield, this week, the last eight weeks, all-time numbers and personal bests, plus the coach's weekly check-in.

## Where you find it

- **Progress** in the tab bar or sidebar. The cards open what they sum up (the next session, the week and month on the calendar, the Chronicle).
- **The streak row on the Calendar** (today's Day view), which turns into **Your week in review** at the week's edges (see below).

## How it works

The page runs top to bottom: streak, This week, the coach's Weekly check-in, Sessions per week, All time, a row to "Quests, bosses and achievements" (on the Profile), Personal bests, then Chronicle and this month's counts.

### Streak

1. The streak counts **days with something planned** in a row where every workout was done. Rest days (nothing planned) neither add to it nor break it.
2. The streak card says "3 day streak" and a line: "Today is cleared.", "Today's quest is still open. Clear it to reach 4.", "Rest day — the streak holds." or "Clear a full day to start one."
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
12. On Saturday and Sunday with no streak, the line under it says "Clear a full day to start a streak."

### This week and the chart

13. "This week" is always the Sunday-to-Saturday week today is in. The card says done, partly done and missed (days gone by) and to go (today on), with a matching bar.
14. **Sessions per week** charts the last eight weeks, this one last ("Now"), each bar labeled with its Sunday. Picking a week lists its sessions. With no entries yet, it says what will show up instead of empty bars.

### All time and personal bests

15. **All time** (up to today): **Sessions** done, **Longest streak** in days, and **Average** a week.
16. **Personal bests**: the four heaviest lifts, then **Longest ride** and **Longest run/walk** in miles. A lift opens its exercise page with History. Empty: "Tick off an exercise with a weight, or finish a ride, and your bests show up here."

### Rank

17. Progress and Profile share the rank and XP (see the Ranks and rewards spec), including "N% to Novice guardian" or "Beat Hollow Moon to reach …" when a boss holds the next rank back.

## Words on screen

| Where | Words |
|-------|-------|
| Streak | "3 day streak", "Today is cleared.", "Rest day — the streak holds.", "Last 7 training days" |
| Shield | "Shield ready.", "Shield used on Tuesday. A new one comes Sunday." |
| Calendar row | "Your week in review", "5 of 6 sessions done", "Last week: 5 of 6 sessions done", "18 day streak", "Shield ready this week", "Shield used on Tuesday" |
| Cards | "This week", "Weekly check-in", "Sessions per week", "All time", "Personal bests", "Quests, bosses and achievements" |
| All time | "Sessions", "Longest streak", "Average" |

## Decisions and why

- **2026-12-08, PR #293:** personal bests open the exercise's page; quests moved to the Profile (option 7A).
- **2026-12-08, PR #296:** the coach's weekly check-in card on Progress (option B).
- **2026-12-11, Progress review:** Progress was rarely opened: nothing led to it, and it had no moment in the week. Option B of the mockup was picked: Progress becomes a weekly review that changes with the week (the week in review on Saturday and Sunday, planning a new week, then the coach's breakdowns and goals). Built in steps; the first is the Calendar row, which is a single row rather than a separate streak strip, since the Day view's week already shows each day's dot.
- **2026-12-11, PRs #329–#330:** streak shields, option A: one free shield a week, used automatically, no migration (over earning them with perfect weeks, or asking "Use shield").

## Not doing

- Weekly challenges (removed, see [removed.md](removed.md)).

## Not yet checked

- Streak shields haven't been tried on a phone.
- The Calendar row hasn't been tried on a phone.

## For developers

- Screens: `src/frontend/features/progress/` (ProgressScreen, StreakBanner, ThisWeekCard, CoachCard, SessionsPerWeekCard, AllTimeCard, PersonalBestsCard, CountCard, RanksDialog); values in `progress/model.ts`.
- The Calendar row's words: `progress/weekRow.ts` (tested), shown by `calendar/CalendarScreen.tsx`.
- Streak and weekly buckets: `planner/store/derive/stats.ts`. Shields: `features/streak/shields.ts`.
