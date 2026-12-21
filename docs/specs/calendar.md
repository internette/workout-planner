# Calendar

_Last checked against the code: 2026-12-11 (main after PR #335)._

## What it's for

Seeing and arranging what's planned: today's workouts and quest, the week ahead, and the month at a glance, with a way to add a workout to any day.

## Where you find it

- **Calendar** in the tab bar (phone) or sidebar (wider screens). It always opens on today.
- A **Day / Week / Month** toggle switches the view. The month name opens a month-and-year picker with **Go to today**; a **Today** button comes back from anywhere.

## How it works

### Day view

1. One card for the day sits above the workouts: the **boss** while a boss fight is on (today only), otherwise the **day's quest**. Never both. On today it also carries, at its foot, **today's charm** (rule 3) and then the **streak row**, which becomes **Your week in review** on Saturday and Sunday and opens Progress (see the Progress spec, On the Calendar). With neither card (a rest day), the streak row and the charm stand on their own, in that order.
2. A day with a workout gets a quest (a themed title and line, picked by the date). The quest is cleared once **every** workout on that day is done, and its title is then struck through. A program's last session day gets the program's finale as its quest.
3. Anyone holding a Moonwalk charm sees today's charm: one line with Use and Change (or Pick a charm), inside the day's card. The **Streak Ward question** (save your streak by midnight) keeps a card of its own under the day's card.
3a. **Move up** (see the Progress spec, Readiness) sits inside the workout it changes, above its button, not above the workouts.
4. Each workout on the day has a card. Only one is open at a time: the one tapped last, else the one under way, else the first not done. The rest are folded to rows that open when tapped. A day with one workout always has it open.
5. A program's sessions sit together under the program's name (which opens the program) and where the day falls in it ("Base, week 4 of 4"). One-off workouts come after.
6. An open card's main button depends on where the workout stands:
   - not started, today: **Start workout** (or "Start ride", "Start run");
   - a day ahead or gone by: **Open workout** (not timed);
   - started or paused: **Continue**, **Resume** or **Keep going**, with **Start over** as a quiet link under it;
   - every exercise ticked: **Write about it**; written: **View Chronicle entry**.
7. **Do it today instead** sits under the button for a workout on a day ahead, and for a missed one (a day gone by with nothing done or timed). It moves the workout to today, asking first if it's already on today.
8. Exercises list up to three with "+ N more" when that hides two or more. A progress bar shows once something is ticked.
9. **Add workout** (a dashed button) puts a workout on the day: a saved one, or a new one.
10. A rest day says "No quest today. Rest is how the power comes back", with Add workout.
11. A brand-new account (no saved workouts, nothing planned) gets a welcome with **Plan your first workout** and **Start a program**, instead of a rest day.
12. A plan sent from Claude or ChatGPT shows as a card here (see the Plans from Claude or ChatGPT spec).

### Week view

13. Week arrows step a week at a time; the heading is the week's range ("Oct 4 – 10", or "Sep 28 – Oct 4").
14. One row per workout; a day with several shows its date once. Rest days gone by, back to back, share one line ("THU 15 – SAT 17"); a day from the other month keeps its month's name ("SUN NOV 29 – TUE 1"). Today and days ahead keep their own line, each with **Add**.
15. A row from a program shows the program and where in it. A key under the heading names the status dots.
16. **Save as program** turns the week into a new program (one block of 4 weeks with these workouts on their days, named "Week of …") and opens it to edit.
17. With every workout of the week done: **Week sealed**, "All N sessions done. Every quest this week is cleared.", and, for the week today is in, **See your week**, which opens Progress.
18. An empty week: "Nothing planned this week yet".

### Month view

19. A grid of days. Each day's marker sums up all its workouts: **done** once every one is; **missed** once it's past and any isn't; **partly done** (a half moon) when something was done; planned otherwise. Today keeps its planned marker until it's over.
20. A missed day covered by a **streak shield** shows a shield, not a miss (see the Progress spec).
21. Tapping a day opens it in the Day view. Arrow keys move by day and week, Home and End to the ends of the week, Page Up and Page Down by month. The selected day is the grid's only tab stop.
22. Another year than this one is named wherever a month is.

### Moving and copying

23. Before a workout starts, the date line on its page is a chip that **moves** it to another day, without opening the editor.
24. **Copy to other days** is only in a session's editor (see the Workout editor spec).

## Words on screen

| Where | Words |
|-------|-------|
| Welcome (new account) | "…That day gets a quest, and every exercise you finish starts your climb from First spark." |
| Day card buttons | "Start workout", "Open workout", "Continue", "Resume", "Keep going", "Start over", "Write about it", "View Chronicle entry", "Do it today instead" |
| Start over question | "Start this workout over?", "Keep going", "Start over" |
| Day | "Add workout", "Rest day", "Plan your first workout", "Start a program" |
| Week | "Save as program", "Week sealed", "Nothing planned this week yet" |
| Picker | "Go to today", "Today" |

## Decisions and why

- **2026-10-24, PR #240:** the Day view shows the boss card or the quest card, never both (after weekly challenges were removed).
- **2026-11-10, PRs #260–#261:** Copy to other days lives only in the session editor, past days allowed.
- **2026-12-08, PR #292:** Do it today; Add on the Week view's rest days.
- **2026-12-09, PRs #298–#300:** "I did it" on missed workouts (see the Live workout spec).
- **2026-12-11, PR #330:** missed days covered by a streak shield show a shield.
- **2026-12-19, whole-app review (option 4A):** on a busy day up to six cards sat above the workout. The quest (or boss) card now carries the charm and the streak row, and Move up moved into the workout it changes, so Start workout sits about two cards higher. Over B (workout first, quest under it), which would push the day's quest below the fold.

## Not doing

- Weekly challenges on the Day view (removed, see [removed.md](removed.md)).

## Not yet checked

- Streak shields on the calendar (PR #330) haven't been tried on a phone.

## For developers

- Screens: `src/frontend/features/calendar/` (CalendarScreen, DayWorkoutCard, QuestCard, WeekRow, MonthGrid, MonthPicker, AddToDayDialog, RestartDialog); values in `calendar/model.ts` and `calendar/derive.ts`; day-card values in `session/model.ts`.
- Quests: `QUESTS` in `shared/constants.ts`, picked by `questSeed(day, month)` in `shared/helpers.ts`.
- Shields: `features/streak/shields.ts` (`shieldsFromPlan`), worked out from the plan, nothing stored.
- Save as program: `db.createProgramFrom` with `db.weekBlock`, only once `programsReady`.
- Every year's workouts load; months are counted from January of this year and run into the next or back into the last.
