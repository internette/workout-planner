# Programs

_Last checked against the code: 2026-12-18 (main after PR #378)._

## What it's for

Multi-week training plans: blocks of weeks with workouts on set weekdays, which put their sessions on the calendar when started. Built-in programs come ready to use; people can make, edit, run two at once, and share their own.

## Where you find it

- **Spellbook → Programs**: the person's own programs and the built-in ones. A running one is listed under **Running**.
- **Profile → All your programs** (a row under Collections) opens **Your programs**: the program running (or the last one run), every program run, and **Add a program**.
- **New program** (Add a program, Spellbook → Programs) asks **How do you want to build it?**: **Build with the coach** (the coach writes one from six questions; see the Coach spec, the program wizard) or **Build it yourself**.
- **Save as program** on the Calendar's Week view, and **Make it a program** from a weekly series.
- A shared link (`/p/…`) opens a public page anyone can see.

## How it works

### Shape of a program

1. A program is **blocks** run in order (for example Base, Build, Peak; more than three are numbered). Each block lasts some weeks and has workouts on weekdays. A block with nothing in it is a rest.
2. A block is **Same every week** or **Week by week**. Week by week gives each week its own copy of each workout, so weights and reps can climb week over week. Switching to Week by week copies every workout into each week. Days stay the same across weeks; only the contents differ.
3. A run starts on a date. Its week 1 is the seven days from the start; each workout falls on its weekdays within each week.
4. Sessions say where they fall: "Build, week 2 of 3", or "Week 2 of 8" in a program of one block.

### Built-in programs

5. Built-in programs open read-only. Using one (start or edit) copies it into the person's own programs first; starting copies it only at the moment it starts.
6. Built-in programs today: **Splits program** (4 weeks, 4 days a week), **Beginner Lifting 2** (lifting plus front splits Sun/Tue/Thu/Sat and mobility).

### A program's page

7. Its blocks with their workouts and weekdays. Week by week blocks list every week, with each lift and its weight.
8. While it runs: how far through it you are (sessions done of all it puts on the calendar).
9. A program's own workout opens in the workout editor; a built-in one on its own page.
10. **Change start** moves a run to start on another day (**Move it**), laying the whole run out again from there. **End program** ("End "…" here?") ends it early; its later sessions come off the calendar. It's red text at the foot of the page (one per run when two run at once), like Delete workout in Edit, never the page's big button.

### Starting, and running two at once

11. **Start program** opens a Start sheet: the start date and block.
12. **Start program** asks **Pick up where you left off?** when any of the program's lifts were different last time (the same rules as the Workout editor spec's "Your last numbers"). **Use my last numbers** changes the program's own copy (a built-in one is copied when it starts anyway): every workout in it with that lift, and in a Week by week block, week 1 takes the numbers and later weeks keep their climb on top (each later week's weight moves by the same amount). **Keep the plan's** starts it as written; closing it starts nothing.
13. If another program runs then too, the sheet shows both weeks together with shared days ringed. On shared days the new one **moves to the free days** (enough to fit, keeping its own days when there aren't enough), unless the person chooses to keep both on the same days. Without shared days it just says the other runs then too.
14. **Add a program** on Your programs opens a picker (own programs not running, then built-in), each with its days and how they sit with what's running, then the same Start sheet.

### Pushing it back

15. **Push it back**, beside Change start once a run has begun (and **Push this week back** on the Calendar's Week view, see the Calendar spec), moves what's left of it 1 to 4 weeks later (**How long**, a − / + that starts at 1 week), instead of moving workouts one by one or the whole run from its start.
16. It asks where to start from: **What I missed this week** (only when one of its workouts in the last six days wasn't done), **Today**, or **Next week** (the run's next week; this week stays as it is, and the weeks after it are free). The first one there is picked to begin with.
17. Only workouts still to do move: from that day on, those not done, not started and not written about. Each moves by whole weeks, so it keeps its weekday, and changes made to it go with it. Done ones stay on their day. Workouts copied to other days aren't part of the run and stay put.
18. Its place in the program holds: a pushed workout keeps its "Build, week 3 of 4", a Week by week workout keeps its week, and the run ends as many weeks later.
19. A missed workout that's pushed is on its new day, so it no longer counts as missed.
20. The sheet shows this week and the week the first of them lands in, as they'll look, with the days workouts moved to ringed, how many move, the first one's new day, and the new end. If one would land on a day another running program has a workout, it says so; the other program doesn't move. Its button says how far: **Push back a week**, **Push back 2 weeks**.
21. Saving says "“…” is a week later now. Next up: Push on Wed, Dec 23." (or "2 weeks later") with **Undo**, which puts the moved workouts back on their days.
22. Pushing again pushes it further. **Change start** lays the whole run out again from its new start, so the weeks pushed no longer apply.

### Editing

23. Edit changes a block's weeks one at a time; taking a week off a Week by week block asks first, since its workouts go with it.
24. Picking a workout for a day: one of the person's own or a built-in one, copied into the block (Monday until another day is picked).
25. A weight changed in a program session can go to the rest of the plan (see the Workout editor spec). So can a set's weight and reps changed mid-workout, from Save set (see the Live workout spec, rule 28b).

### Making one from the calendar

26. **Save as program** (Week view) makes one block of 4 weeks from the week on screen, then opens it to name and edit.
27. **Make it a program** turns what's left of the calendar's weekly repeats into a program: the scan shows its weeks, workouts can be ticked in or out, then it's named and the person chooses **Keep them, as this program** or **Start it fresh instead** for the sessions already there.

### History

28. Your programs lists every run, the running one first, then finished or ended early, newest first. A run past its end counts as **complete** only if at least three in four of its sessions were done.
29. A finished run's page shows the program as it was when it ran, and can be shared or started again (on the program if it's still there, else on a copy as it ran).

### Sharing and PDF

30. **Share** makes one link per program. Sharing again updates what the link shows; stopping turns it off. The person can choose to show their name.
31. The shared page is public and read-only. Signed in, the visitor can copy it into their own programs; nothing is copied until they choose to. Visits are counted.
32. **Save as PDF** opens the phone's share sheet on phones and tablets, and downloads the file on desktop.

## Words on screen

| Where | Words |
|-------|-------|
| Program page | "Start program", "Change start", "Move it", "Push it back", "End program", "Share", "Save as PDF" |
| Pushing it back | "How long", "What I missed this week", "Today", "Next week", "Push back a week", "Push back 2 weeks", "Undo" |
| Ending a program | "End “…” here?", "The program stops: its sessions still ahead come off your calendar. Everything you’ve done stays yours.", "“…” ended. What you did stays yours." |
| Last session day | "The last session of “…”. Finish it and the program is complete." |
| Blocks | "Same every week", "Week by week" |
| Profile | "Your programs", "Add a program" |
| From the calendar | "Save as program", "Make it a program", "Keep them, as this program", "Start it fresh instead" |
| Where a session falls | "Build, week 2 of 3", "Week 2 of 8" |

## Decisions and why

- **2026-10-24, PR #233:** Save as PDF downloads on desktop, share sheet only on phones.
- **2026-10-26, PR #244:** Week by week blocks, every week listed down the page (board 2b), migration 20261027000000_program_weeks.sql (run). Duplicate-copy fix in PR #280 (2026-11-24).
- **2026-11-02, PR #251:** built-in Splits program.
- **2026-11-03, PR #252:** Add a program from Your programs; shared days move to free days (option B).
- **2026-11-09, PR #259:** built-in Beginner Lifting 2 (keeps Leg Extension, Straight-Arm Pulldown instead of negative pull-ups).
- **2026-12-07, PR #291:** a program session's weight change can go to the rest of the plan.
- **2026-12-12:** Start program asks Pick up where you left off? (option A).
- **2026-12-18:** Pushing a run back moves only what's left of it, 1 to 4 weeks (option C of the mockup, from the program page; the Calendar's Week view does it for a whole week, 2026-12-21). No migration: each push is a note in the coach's table.
- **2026-12-28, button levels review:** with one run, End program was the big tinted button, so ending looked like the thing to do on the page; with two runs it was red text. Now it's red text at the foot of the page both ways (option A), over leaving it.

## Not doing

- Changing a running program's start week from Edit (dropped 2026-11-11). Move it covers moving a run.

## Not yet checked

- Phone-tested through PR #313 (2026-12-10). Pick up where you left off? on Start and Push it back haven't been tried on a phone.

## For developers

- Last numbers on Start: `programLifts` / `programChanges` in `packages/core/src/lastNumbers.ts`, `setLiftNumbers` in `data/planner/programs.ts`.
- Screens: `src/frontend/features/programs/` (ProgramList, ProgramScreen, ProgramEditScreen, ProgramRunScreen, ProgramRunsScreen, ProgramScanScreen, ShareProgramDialog); values in `programs/model.ts`, `history.model.ts`, `scan.model.ts`. Public page: `features/share/ProgramPage.tsx`, `app/p/[id]`.
- Calendar maths: `packages/core/src/programs.ts`. Pushes: `runPlace` and `runEnd` take a run's pushes (`unpushed` maps a date back), `pushMoves` and `pushStarts` work out a push; `pushRun` / `undoPush` in `data/planner/programs.ts` save it as a `coach_checkins` row with `result.kind = 'push_back'` (`runId`, `from`, `weeks`, `ids`; no `weeks` means 1), read into `ProgramRun.pushes`. Shared snapshot: `packages/core/src/sharedProgram.ts` (read back as untrusted). PDF: `shared/programPdf.ts`.
- Data: `program_blocks.by_week`, `workouts.program_week` (`weeksReady`), `plan_entries.program_run_id`; programs only once `programsReady`.
- From the phone: Start program, Change start, Push it back (and its Undo) and End program save through the server route `/api/program` (`src/backend/api/program.ts`, body checked by `programBody.ts`), which runs the web's `startProgram` (after `copyBuiltinProgram`, `setLiftNumbers` and `moveProgramDays` as needed), `moveRun`, `pushRun`, `undoPush` and `endRun` signed in as the caller. The Start sheet's numbers and words are `startSheet` in `packages/core/src/spellbook/programStart.ts`, used by the web and the phone; the server works it out again from what was picked.
- Make it a program (rule 27): what the scan found, the names it starts from, what Keep and Start fresh say and what gets saved are `packages/core/src/spellbook/programScan.ts` (tested), on top of `scan.ts`, used by the web's `scan.model.ts` and the phone. The web saves with `programFromCalendar` in `data/planner/programs.ts`; the phone sends its choices to `/api/program` (`do: "fromCalendar"`), which works the scan out again from the plan and runs the same `programFromCalendar`.
- From the phone: + New program, Copy to my programs and every change the editor makes (name, notes, a block's name, weeks and Same every week / Week by week, adding and deleting blocks, a workout on a day or off it, Delete program) save through `/api/program-edit` (`src/backend/api/programEdit.ts`, body checked by `programEditBody.ts`), which runs the web's own saving in `data/planner/programs.ts` signed in as the caller.
