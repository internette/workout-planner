# Calendar

_Last checked against the code: 2026-12-24._

## What it's for

Seeing and arranging what's planned: today's workouts and quest, the week ahead, and the month at a glance, with a way to add a workout to any day.

## Where you find it

- **Calendar** in the tab bar (phone) or sidebar (wider screens). It always opens on today.
- At the top, one **dates row** says where you are and moves you, the same way in every view: an arrow on each side and, between them, the day ("Thursday, Dec 24"), the week ("Dec 20 – 26") or the month ("December") as the page's title. The arrows step a day, a week or a month. Another year than this one is named ("Dec 20 – 26, 2027").
- Away from today, the title is also a button that comes back to today (its name says so: "Dec 27 – Jan 2. Go to today").
- Under it, a **Day / Week / Month** switch changes the view. Nothing else sits above the view: no month picker, no sparkles, no key (Month keeps its key under the grid).

## How it works

### Day view

0. Under the switch, the week strip picks a day in the week shown. It has no arrows of its own and no key: the dates row's arrows step a day, and each day's name says its status to a screen reader.

1. One card for the day sits above the workouts: the **boss** while a boss fight is on (today only), otherwise the **day's quest**. Never both. On today it also carries, at its foot, **today's charm** (rule 3) and then the **streak row**, which becomes **Your week in review** on Saturday and Sunday and opens Progress (see the Progress spec, On the Calendar). With neither card (a rest day), the streak row and the charm stand on their own, in that order.
2. A day with a workout gets a quest (a themed title and line, picked by the date). The quest is cleared once **every** workout on that day is done, and its title is then struck through. A program's last session day gets the program's finale as its quest.
3. Anyone holding a Moonwalk charm sees today's charm: one line with Use and Change (or Pick a charm), inside the day's card. The **Streak Ward question** (save your streak by midnight) keeps a card of its own under the day's card.
3a. **Move up** (see the Progress spec, Readiness) sits inside the workout it changes, above its button, not above the workouts.
4. Each workout on the day has a card. Only one is open at a time: the one tapped last, else the one under way, else the first not done. The rest are folded to rows that open when tapped, drawn as every workout row is (see the Spellbook spec, One workout row), with how each stands in words: **Done**, **Under way** (today, started), **Partly done**, **Not done**, nothing for one still to come. A day with one workout always has it open.
5. A program's sessions sit together under the program's name (which opens the program) and where the day falls in it ("Base, week 4 of 4"). One-off workouts come after.
6. An open card's main button depends on where the workout stands:
   - not started, today: **Start workout** (or "Start ride", "Start run");
   - a day ahead or gone by: **Open workout** (not timed);
   - started or paused: **Continue**, **Resume** or **Keep going**, with **Start over** as a quiet link under it;
   - every exercise ticked: **Write about it**; written: **View Chronicle entry**.
7. **Do it today instead** (an outlined button) sits under the button for a workout on a day ahead, and for a missed one (a day gone by with nothing done or timed). It moves the workout to today, asking first if it's already on today.
8. Exercises list up to three with "+ N more" when that hides two or more. A progress bar shows once something is ticked.
9. **Add workout** (a button with a plus) puts a workout on the day: a saved one, or a new one. On the Day view, under a day's workouts and on a rest day, it's solid; on an empty week or month it's outlined; in a Week view row it's a small **+ Add** link.
10. A rest day says "No quest today. Rest is how the power comes back", with Add workout.
11. A brand-new account (no saved workouts, nothing planned) gets a welcome with **Plan your first workout** and **Start a program**, instead of a rest day.
12. A plan sent from Claude or ChatGPT shows as a card here (see the Plans from Claude or ChatGPT spec).

### Week view

13. The dates row's arrows step a week at a time; its title is the week's range ("Oct 4 – 10", or "Sep 28 – Oct 4").
14. One row per workout; a day with several shows its date once. Rest days gone by, back to back, share one line ("THU 15 – SAT 17"); a day from the other month keeps its month's name ("SUN NOV 29 – TUE 1"). Today and days ahead keep their own line, each with **Add**.
15. Rows are drawn as every workout row is (see the Spellbook spec, One workout row). Each program in the week is named once, above the days, with where the week falls in it ("Beginner Lifting 2 · Week 4 of 4"); its rows don't repeat it. A row says how it went in words on its right: **Done**, **Partly done** or **Not done**, and nothing for one still to come. There is no key.
15a. A day gone by whose miss a streak shield covers says **Shield used** beside its date; its workout still says Not done.
15b. **Push this week back** and **Save as program** sit at the end of the week, under the days, as two rows in one card, each with a line saying what it does.
16. **Save as program** turns the week into a new program (one block of 4 weeks with these workouts on their days, named "Week of …") and opens it to edit.
16a. **Push this week back** shows on this week or one ahead (not a week gone by), when the week has a workout still to do. It opens a sheet: **How long** (a − / + for 1 to 4 weeks, starting at 1 week) and **What moves**, each workout with its day now and its new day.
16b. Every workout of the week still to do (not done, not started, not written about, including one missed earlier in the week) moves to the same weekday that many weeks later. Done ones stay.
16c. A program's workouts take the rest of the program with them: its later weeks move too, so nothing doubles up and each keeps its place ("Build, week 3 of 4"); the program ends that much later (see the Programs spec, Pushing it back). A one-off workout in a later week stays where it is.
16d. A workout that repeats every week already has next week's, so this week's is skipped (taken off), not moved.
16e. The sheet says how many workouts move, when each program now ends, and which repeats are skipped. Its button says how far (**Push back a week**, **Push back 2 weeks**). Saving says "This week is a week later now. Next up: … on …" with **Undo**, which puts everything back where it was.
17. With every workout of the week done: **Week sealed**, "All N sessions done. Every quest this week is cleared.", and, for the week today is in, **See your week**, which opens Progress.
18. An empty week: "Nothing planned this week yet".

### Month view

18a. The dates row's arrows step a month; its title is the month.
19. A grid of days. Each day's marker sums up all its workouts: **done** once every one is; **missed** once it's past and any isn't; **partly done** (a half moon) when something was done; planned otherwise. Today keeps its planned marker until it's over.
20. A missed day covered by a **streak shield** shows a shield, not a miss (see the Progress spec).
20a. A key under the grid names the markers shown: Planned, Done, Partly, Not done, Shield used (only in a month that has one), Rest.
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
| Week | "Save as program", "Keep this week's workouts as a new program", "Push this week back", "Move what's still to do to later weeks", "Done", "Partly done", "Not done", "Shield used", "Week sealed", "Nothing planned this week yet" |
| Month key | "Planned", "Done", "Partly", "Not done", "Shield used", "Rest" |
| Pushing the week back | "Push this week back", "How long", "What moves", "Push back a week", "Push back 2 weeks", "Undo" |
| Dates row | "Previous day", "Next day", "Previous week", "Next week", "Previous month", "Next month", "Go to today" (in the title's name, away from today) |

## Decisions and why


- **2026-10-24, PR #240:** the Day view shows the boss card or the quest card, never both (after weekly challenges were removed).
- **2026-11-10, PRs #260–#261:** Copy to other days lives only in the session editor, past days allowed.
- **2026-12-08, PR #292:** Do it today; Add on the Week view's rest days.
- **2026-12-09, PRs #298–#300:** "I did it" on missed workouts (see the Live workout spec).
- **2026-12-11, PR #330:** missed days covered by a streak shield show a shield.
- **2026-12-19, whole-app review (option 4A):** on a busy day up to six cards sat above the workout. The quest (or boss) card now carries the charm and the streak row, and Move up moved into the workout it changes, so Start workout sits about two cards higher. Over B (workout first, quest under it), which would push the day's quest below the fold.
- **2026-12-24, design review (option 1A, "the dates are the title"):** the Week view stacked five rows above the first day (month picker with sparkles, switch, arrows, a link beside a pill, a one-item key) and each view moved through time its own way with its own key. Now one dates row works the same in every view, the week's actions sit at its end, cards say their status in words, and only Month has a key. Over B (a "Calendar" title with a Today button and a separate dates row) and C (one scrolling list, no switch). The year picker went with the month picker: the Month view's arrows reach any month.
- **2026-12-24, design review (option 3A, three button levels):** Add workout was drawn three ways (a pink link in Week, a dashed box under a day's workouts, a solid pill on an empty day). Now it's the tinted "+ Add workout" everywhere, "+ Add" as a link in a Week row, and Do it today instead is tinted too. Over B (everything but the main action as a link), whose small links are easy to miss.
- **2026-12-21:** Push this week back on the Week view (option A of the Week view mockup): everything still to do that week moves to the same weekdays later, a program's later weeks with it, weekly repeats skip the week. No migration.
- **2026-12-28, button levels review (outline option B):** secondary buttons are outlined (a theme-color line on white) instead of tinted, so a light pink button never sits on the light pink page. Over a pink outline with no fill and a grey outline.
- **2026-12-28, Add workout on the Day view:** solid, under the day's workouts and on a rest day (Antoinette's call), even beside a solid Start workout: an exception to one solid button per screen.

## Not doing

- Weekly challenges on the Day view (removed, see [removed.md](removed.md)).

## Not yet checked

- Streak shields on the calendar (PR #330) haven't been tried on a phone.

## For developers

- Screens: `src/frontend/features/calendar/` (CalendarScreen, DayWorkoutCard, QuestCard, WeekRow, MonthGrid, AddToDayDialog, RestartDialog); values in `calendar/model.ts` and `calendar/derive.ts`; the dates row's title, status words and the week's programs in `calendar/header.ts`; day-card values in `session/model.ts`.
- Quests: `QUESTS` in `packages/core/src/constants.ts`, picked by `questSeed(day, month)` in `packages/core/src/helpers.ts`.
- Shields: `packages/core/src/streak/shields.ts` (`shieldsFromPlan`), worked out from the plan, nothing stored.
- Save as program: `db.createProgramFrom` with `db.weekBlock`, only once `programsReady`.
- Push this week back's sheet and notice words: `weekPushSheet` and `weekPushNotice` in `packages/core/src/weekPush.ts`, shared by the web's sheet and the phone's. The phone saves both through the server route `/api/week` (`src/backend/api/week.ts`, body checked by `weekBody.ts`), which runs the web's `pushWeek`, `undoWeekPush` and `createProgramFrom` signed in as the caller.
- Every year's workouts load; months are counted from January of this year and run into the next or back into the last.
