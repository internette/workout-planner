# Coach

_Last checked against the code: 2026-12-11 (main after PR #338)._

## What it's for

An AI coach (Claude) that reads the last four weeks of training and suggests a few concrete changes, which can be made with one tap and undone. It also reads photos of gym equipment, and backs its advice with a Coach page of numbers counted in the app.

## Where you find it

- **Weekly check-in** card on Progress.
- **See the breakdown** on that card opens the **Coach** page.
- **From a photo** in Add exercise, and **Scan another machine** in the Swap sheet (see the Workout editor and Live workout specs).

## How it works

### The weekly check-in

1. The card shows this week's saved check-in. Opening it doesn't ask Claude again; **Refresh** asks for a new one (**Get a new check-in?** asks first).
2. The coach reads the last four weeks (what was planned, what was done, each set as logged, how it felt in the Chronicle, lighter weeks taken) and the week ahead, plus sets per muscle.
3. It answers with at most four suggestions, each one or two plain sentences about one workout or exercise. Kinds: **go heavier**, **go lighter**, **more reps**, **longer hold**, **move a day**, **swap** an exercise, **add** an exercise for a low muscle, **lighter week**, or **keep** as is. Anything naming a workout or exercise that isn't really there is dropped.
4. The card is compact: the first suggestion, then "See the breakdown and N more".
5. **Make this change** opens a confirm sheet showing before and after and how many sessions it touches; saving makes the change, with **Undo**. **Keep** has no button. A **swap** opens the next session with that exercise in Edit, with Add exercise open and the coach's pick searched for. An **add** puts the exercise into every upcoming session of that workout.
6. A weight change goes to upcoming sessions of the plan; done sessions and earlier ones keep theirs.
7. **Not now** sets a suggestion aside for that week; "N set aside · Show" brings them back.
8. Climbing days never get back, biceps or grip work added.

### Limits and privacy

9. Each account gets **5 coach requests a day** (UTC), shared by check-ins and equipment photos. The card says "1 coach request left today" or "No coach requests left today" only when it's about to matter.
10. A photo counts only once the equipment is recognised. A photo it can't read costs nothing.
11. The Claude key stays on the server and never reaches the phone. Photos go to Claude and nowhere else; they aren't saved.
12. The coach can be switched off entirely, limited to certain accounts, or its daily limit changed, from the server settings. When off, its card, the Coach page link and From a photo are hidden.

### The Coach page

13. One scrolling page: this week's whole check-in, then **Muscles**, **Lifts**, **Effort** and **Past check-ins** (the latest of each earlier week, up to eight).
14. The numbers are counted in the app from what's already loaded, so they're always current and never use a coach request.
15. **Muscles:** sets per muscle over the last four weeks (a full bar is 12 sets a week). Every muscle under the line is marked. Tapping one shows what worked it; a low one offers exercises to add to the next workout that fits (not a climbing day for back, biceps or grip; not a warm-up or stretch), with Undo.
16. **Lifts:** each weighted exercise done in at least two sessions, from its first weight to its latest; the ones that moved first.
17. **Effort:** how hard each of the last four weeks felt (average Chronicle effort), and which way it's heading.

### Lighter weeks

18. **Take a lighter week** (under Effort, any time, no coach request) opens a sheet: **Which week** (next week by default, or the coach's week) and **How light**. Lifts drop one set (never under 2) and go to about two-thirds the weight, rounded to 5 lb; everything else stays (stretching, yoga, runs, rides, climbing warm-ups, dead hangs). Only that week changes; the week after is already back to the plan. One tap saves it, with Undo.
19. The coach suggests a **Lighter week** when effort keeps climbing (for example up three weeks in a row), logged reps fall short, or misses grow; not in the first three weeks, and not within four weeks of the last one.
20. A workout in a lighter week says "Lighter week" under its date, and when the plan comes back.

## Words on screen

| Where | Words |
|-------|-------|
| Card | "Weekly check-in", "Make this change", "Not now", "Undo", "Refresh", "See the breakdown", "Get a new check-in?" |
| Limits | "1 coach request left today", "No coach requests left today" |
| Coach page | "Coach", "Muscles", "Lifts", "Effort", "Past check-ins", "Take a lighter week" |
| Lighter week sheet | "Which week", "How light" |

## Decisions and why

- **2026-11-16:** the Claude API with Antoinette's own key, over free tiers, on-device or rule-based tips.
- **2026-12-08, PRs #295–#297:** weekly check-in card on Progress (option B), 5 a day for everyone; Make this change with a confirm sheet and Undo (option A). Migration 20261208000000_coach.sql (run).
- **2026-12-09, PRs #298–#300:** compact coach card (4A).
- **2026-12-10, PRs #307–#308:** the coach suggests adds for low muscles (option B); Coach page as one scrolling page (option A).
- **2026-12-10, PRs #314, #316:** lighter weeks, option B: Take a lighter week on the Coach page plus the coach suggesting one. No migration.
- **2026-12-11, PRs #331–#334:** equipment photos read by the coach.

## Not doing

- A coach chat (option C, not picked).
- A planned lighter week per program block (option C, needed a migration, not picked).

## Not yet checked

- Not run against the real Claude since the muscle, lighter-week and photo additions; none of those phone-tested.

## For developers

- Server: `src/backend/coach/` (`access.ts` limits and settings, `gather.ts`, `balance.ts`, `claude.ts` with `SUGGESTION_KINDS`, `scan.ts`); routes `/api/coach` (GET saved, `?past=1`, POST new) and `/api/coach/scan`.
- Settings: `ANTHROPIC_API_KEY`, `COACH_DAILY_LIMIT` (default 5), `COACH_USERS`, `COACH_MODEL` (default claude-opus-5-5); `vendors.config.ts` switch `coach`.
- Screens: `features/progress/CoachCard.tsx`, `features/coach/` (CoachScreen, LighterWeekSheet, model.ts). Changes: `data/planner/coachChanges.ts`, `data/planner/lighterWeek.ts`; counting in `shared/muscleBalance.ts`.
- Data: `coach_checkins` (lighter weeks are rows whose result has a `kind`), `coach_usage`, `coach_take` rpc. Not now and lighter weeks cached in localStorage.
