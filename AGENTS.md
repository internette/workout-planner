# AGENTS.md

Guidance for AI coding agents working in this repository. Claude Code loads it through `CLAUDE.md`.

## What this is

Moonshot is a workout planner with a magical-girl theme, built as a Next.js 14 PWA. People schedule workouts on a calendar, run them live, keep a diary, and earn XP up a rank ladder with boss battles.

- **Data:** Supabase. **Sign-in:** Auth0 (Google and Apple, switched in `vendors.config.ts`). **AI coach:** the Claude API, with the key kept server-side in Vercel.
- **Code layout:** `src/app` (routes), `src/frontend` (screens, components, data), `src/backend` (API, Auth0, coach, MCP connector), `src/shared` (used by both), Moonshot's rules in plain TypeScript in `packages/core` (shared with the coming phone app: no React, browser, database or sign-in there), the design system in `packages/design-system`, the Android app in `apps/native` (Expo; its own install, see its spec), and the Garmin watch app in `apps/garmin` (Monkey C, built on a computer signed in to Garmin's SDK Manager; see its README).
- **Deploys:** Vercel deploys `main` straight to production. There's no CI, so anything merged goes live.
- **Checks.** Check a change with `npm ci`, `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. The app needs Auth0 and Supabase keys to run, so a cloud session can't open it; say when a change was checked by tests and build only.

## Tests

- Jest tests sit next to the code they check, as `<file>.test.ts`, and run in Node with `npm test`. They cover the app's logic (streaks, sets, ranks, the coach's changes and so on), not its screens.
- **Test against the spec, not the code.** A test says what the area's spec in `docs/specs/` says should happen. If the code does something else, don't write a test that locks the bug in: say so in the PR or ask, as with any spec mismatch.
- **Every new feature needs test coverage.** Its logic gets tests in the same PR that builds it, checked against its spec. A feature split into several PRs adds the tests for each step in that step's PR.
- A change to logic that has tests updates or adds tests in the same PR.
- Keep tests free of Supabase, Auth0 and the Claude API: test the pure functions, and pass in the data they'd load.

## Feature specs

- `docs/specs/` has one spec per area of the app, saying how it works today (index in `docs/specs/README.md`).
- **Always build against the spec.** Read the area's spec before changing anything there, and make the code do what the spec says.
- **Spec first.** If a change needs the app to work differently from its spec, update the spec first, then change the code to match. Both go in the same PR, the spec change first.
- **Every new feature gets a spec.** Add it to the area it belongs to, or start a new spec from `docs/specs/_template.md` and list it in the index. A mockup's picked option goes into the spec before building. Every new feature also needs tests (see Tests).
- If the code and a spec disagree and you weren't asked to change that behavior, don't guess: say so in the PR or ask.
- `docs/specs/removed.md` lists what was taken out or turned down. Don't bring those back.

## Database changes

- Migrations go in `supabase/migrations`, named `YYYYMMDDHHMMSS_short_name.sql`, with a timestamp later than the newest file there.
- Nothing runs them automatically. Antoinette runs each one by hand in the Supabase SQL editor, so a PR's description must say whether it needs a migration and name the file. Also copy the file to the project's `migrations/` folder when working in a Claude project.
- The app must keep working **before** the migration runs, because Vercel deploys the code first. Detect the new column or table when loading (see the `<x>Ready` flags in `src/frontend/data/planner/read.ts`, such as `holdReady` and `setLogReady`) and hide or skip the feature until it's there.
- Write migrations so they're safe to run twice (`add column if not exists`, `create table if not exists`).
- Prefer features that need no migration when a no-migration version works just as well, and say which one you picked.

## Design rules

- Build screens from the design system in `packages/design-system` (Card, Callout, Stepper, Chip, Dialog and the rest) before writing a one-off component.
- Lay things out with `Row` and `Stack` (`@moonshot/design-system/layout`), with a `gap` from the spacing scale, rather than a hand-written flex box. Screens move over as they're changed.
- **If a feature needs something the design system doesn't have** (a component, variant or token), first decide whether it belongs there: would another screen use it, or is it a variant of something already there? If yes, add it to the design system (with its page on the design-system site) in its own PR, and build the feature on top of it in a second PR. If it's truly one-off, keep it in the feature and say why in the PR.
- Name component props the same way everywhere: `tone` is what a color means (primary, danger, neutral…), `variant` is how it's drawn (solid, ghost, inset…), and `size` is xs to lg. Don't add `kind` or `type` for either.
- Use its color, spacing, radius and type tokens. Never hard-code a hex color. Each rank has its own color tokens, so a rank or boss is drawn in its own rank's tokens.
- Meet WCAG 2.1 AA: 4.5:1 text contrast (3:1 for large text and UI edges), 44px touch targets, labels on icon-only buttons, and respect reduced motion. `npm run check:contrast` checks the token pairs.
- **Three button levels.** A screen has at most one solid button, for its main action (primary). Two exceptions: Progress is a page of separate cards, so the check-in's suggestion buttons ("Change 2 workouts") and Readiness's "Add something to get ready for" are solid too; and the Calendar's Day view keeps "+ Add workout" solid beside the workout's own button. Every other action is an outlined button (secondary): a theme-color outline on a white fill. A plain link (tertiary) is only for an action inside a line of text, a list row or a notice ("+ Add" on a rest day, "Undo" in a notice); there's no fourth "pink text" button. Something that opens a list or a page ("All your programs") is a list row with a chevron, not a link. Adding a workout is the outlined "+ Add workout" ("+ Add" in a row), except the solid one on the Day view. Quiet grey actions such as Cancel, Not now and Skip stay grey: a grey button in a row of buttons, a grey link when it sits alone under one full-width main button ("Start over" under Continue). Red solid is only for the final yes in an "are you sure?" dialog; elsewhere a red action is red text. Each tab's header action is a small solid "+ New".
- **No light pink on light pink.** A button with a light pink (accent tint) fill never sits on a light pink background: the page, a tinted card or a notice. A pressed or hovered button gets the grey wash, not a light pink fill.
- **One page top.** A tab's page starts with its title, an optional count or date beside it, and at most one action at the right. No lines under it that explain the sort order. Section headings on a page are the small capitals of `SectionLabel`, one style throughout.
- Reuse the app's existing words. Live workouts say "Set 2 of 3", "Done set" and "+30 sec"; don't invent new verbs like "Start hold" for the same thing.
- Keep the magical-girl voice: names, titles and celebrations stay magical, but buttons, errors and how-to lines say plainly what happens ("finish", not "clear"). Keep it simple, and kind about missed days.
- Things not to bring back: a workout notification (it buzzed the smart watch), "Up 5 lb" tags, any sound that ducks music, and weekly challenges.

## How Antoinette likes to work

- **Mockups first.** For a new feature or any visual change, make a mockup with two or three options and a recommended one, and wait for a pick before building. Bug fixes and copy tweaks don't need one.
- **Mockups use the design system too.** Draw every option from the design system's components and tokens (colors, spacing, radius, type), so what gets picked can be built as shown. Only draw something new when the design system truly has nothing for it, and say so on the mockup.
- **No new font sizes,** in mockups or in code. Use the type scale in `packages/design-system/src/typography/tokens.ts` (12, 14, 16, 20, 22 and 32 px, plus the display sizes for the landing page). If nothing fits, pick the closest size; don't add one.
- Once an option is picked, build it. "Merge it" means merge the PR.
- Keep PRs small and about one thing. Split big work into steps that each work on their own (for example server first, then the screen).
- Every PR description says: what changed for the user, whether it needs a migration (and which file), which tests it added, and how it was checked. Say "not phone-tested" until it's been tried on a phone.
- Write for a person, not a developer: plain words in PR descriptions, and no code names in anything Antoinette reads.
