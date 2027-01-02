# Spellbook

_Last checked against the code: 2026-12-11 (main after PR #336)._

## What it's for

The library: every saved workout, program and exercise, the person's own and the built-in ones, to read, filter, edit, and put on the calendar or into a workout.

## Where you find it

- **Spellbook** in the tab bar or sidebar.
- **Browse the full Spellbook** from Add exercise in the workout editor (it comes back with the exercise added).
- **Last time** on the live set card and a personal best on Progress open an exercise's page.

## How it works

### Lists

1. A toggle switches between **Workouts**, **Exercises** and (once the database has them) **Programs**. The top is the title with how many beside it and **+ New**, with no line under it about the order (the group labels say it). The Exercises list says "Tap an exercise to see it, or + to add it to a workout." only until a workout has been saved.
1a. **One workout row.** A workout in a list looks the same everywhere (Spellbook, the Calendar's Week view and folded Day rows, the Chronicle): its icon at the top left, the kind as a small label above its name ("Lifting", "Stretching", "Warm-up · Stretching"; the Chronicle adds the day), its name, one line of details, and on the Calendar how it stands as a word on the right. Stretches are called **Stretching** in every label.
2. **Workouts** lists the person's own workouts, then the built-in ones by group. Once there are any, **Workouts**, **Warm-ups**, **Stretches** and **Yoga** can be told apart; a warm-up is listed under Warm-ups and under its kind too. Only kinds there are any of are offered. A workout's line is its exercise count, length and up to three target areas ("4 exercises · ~50 min · Chest, Shoulders, Arms"); its exercises are on its page, not in the list.
3. **Exercises** lists the person's own groups (by workout, plus **Your exercises** for ones saved on their own), then the built-in catalog grouped by main target area. An exercise in two workouts is listed, and counted, under each.
4. **Search the Spellbook** and **Filter** narrow both lists. The filter sheet has kind (workouts only), **target areas**, and **equipment**. Each change applies at once; the sheet's button says how many that leaves. Active filters show as chips under the search, each with ✕.
5. Target areas keep anything that targets at least one chosen area. Equipment shows an exercise when it needs nothing else (bodyweight ones always show) and a workout when every exercise does. The equipment picked is remembered in this browser.
6. While searching or filtering, the header says how many are showing. **New** at the end of the title opens a new workout (saved only) or a new exercise.

### An exercise's page

7. What it needs (equipment, or bodyweight), its target areas and muscles, its sets, and **Used in** (the workouts holding a copy).
8. **History:** every session it was logged in, newest first: the date, its sets ("30 × 8, 30 × 8, 25 × 8", each side on its own), and the heaviest, with a small line of the heaviest set over time and the best marked. The latest five show; **Show all N** shows the rest.
9. **Edit** opens the exercise editor. Saving always asks: **Update “Name”** (with "Also update upcoming sessions" when its workout has any) or **Save as a new exercise** (the original and its workout stay exactly as they are; a taken name becomes "… (copy)").
10. A built-in exercise can't be changed: Edit opens a copy under a name of its own, saved only on Save.
11. Only an exercise saved on its own can be deleted here. One inside a workout is removed in that workout's editor.
12. **Add to workout** asks which workout (a saved lift, or a new one) and opens its editor with the exercise added. From Browse the full Spellbook it goes straight into that workout. One done on each side goes in for both sides. Exercises already in the workout being built are marked **In workout**.
13. Exercises are identified by id, never by name, so two with the same name stay two exercises.

### A workout's page

14. Read-only, with no date: its exercises (or ride plan), target areas and notes.
15. **Add to calendar:** pick a day this year, the weekdays, and optionally repeat for 4, 8 or 12 weeks. It warns about a day that already has it or a day gone by (logged as done unless switched off), and says if a running program already puts it on the calendar. If any of its lifts were different last time, Add asks **Pick up where you left off?** first (see the Workout editor spec). Afterwards the page says where it went, with a link to that day.
16. **Edit** opens the workout editor with no date and nothing to tick off (see the Workout editor spec for how saving asks).
17. A built-in workout can't be changed: it's copied to the person's own to edit, or opened once it's theirs. Adding a built-in to the calendar uses theirs by that name, or makes a copy.
18. **Delete workout** takes it out of the Spellbook. Past sessions stay in history; sessions still ahead come off the calendar unless the switch in the dialog is turned off. Exercises made only in that workout are kept as the person's own.

## Words on screen

| Where | Words |
|-------|-------|
| Lists | "Workouts", "Exercises", "Programs", "Warm-ups", "Stretches", "Yoga", "Your exercises", "Search the Spellbook", "Filter", "New" |
| Exercise page | "Used in", "History", "Show all 8", "Show fewer", "Add to workout", "In workout" |
| Saving an exercise | "Update “Name”", "Save as a new exercise", "Also update upcoming sessions" |
| Workout page | "Add to calendar", "Delete workout" |

## Decisions and why

- **2026-12-24, design review (option 2A):** a workout was drawn four ways (two labels on the Week view, a dot on Day, a centered icon and exercise list here, a face and an inline tag in the Chronicle). Now one row everywhere. Over B (only fix the clashes).
- **2026-11-17 gaps list:** exercise history was a gap; the History card shipped in PR #293 (2026-12-08, option 5A), with personal bests opening the exercise.
- **2026-12-10, PR #306:** exercises have muscles (migration 20261211000000_exercise_muscles.sql, run), used by Swap and the coach.
- **2026-12-11, PRs #317–#328:** design-system cleanup of rows and headers (5A, 10A).
- **2026-12-24, design review (page tops, option A):** the lines under the title that explained the order ("By the workout they're in, then built-in ones.", "Your workouts first, then built-in ones.", "Workouts planned in blocks of weeks.") went; the group labels already say it. The how-to line stays only until the first workout is saved.

## Not doing

- Nothing turned down here yet.

## Not yet checked

- Phone-tested through PR #313 (2026-12-10). The design-system cleanup (PRs #317–#328) hasn't been tried on a phone.

## For developers

- Screens: `src/frontend/features/spellbook/` (SpellbookScreen, ExerciseScreen, TemplateScreen, ExerciseEditScreen, ExerciseEditForm, FilterSheet, ScheduleDialog, SaveScopeDialog, NotInSpellbook, ExerciseRow, WorkoutRow); values in `spellbook/model.ts`.
- The phone saves the exercise page's changes through `/api/edit` (`do: 'exercise'`, `'exerciseDelete'`, `'upcoming'`, and `save` with `upcoming: false` when "Also update upcoming sessions" is off), and a workout's Delete workout and a built-in's Copy (`'workoutAhead'`, `'workoutDelete'`, `'copyBuiltin'`; the question's words and the exercises kept are `deleteWorkoutAsk` in `packages/core/src/spellbook/workoutDelete.ts`, shared with the web), which runs the web's own data layer (`data/planner/exercises.ts`, `sessions.ts`, `workoutTemplate.ts`) signed in as the person.
- History from `plan_entries.set_log` (`packages/core/src/session/setLog.ts`).
- Equipment filter kept in localStorage; equipment and muscles each wait on their migration's ready flag.
- Limitation: adding an existing exercise to another workout makes a separate row, not a link.
