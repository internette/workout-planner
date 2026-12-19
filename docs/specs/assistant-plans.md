# Plans from Claude or ChatGPT

_Last checked against the code: 2026-12-11 (main after PR #339)._

## What it's for

Letting an outside assistant (Claude, or ChatGPT) plan workouts for you: with Moonshot added as a connector, it reads your Spellbook and calendar, asks what it needs, and sends a plan back as a draft that you look over before anything goes on the calendar.

## Where you find it

- In the assistant: Moonshot added as a connector (signed in with the same account as Moonshot).
- In Moonshot: a **plan card** on the Calendar, saying which assistant sent it.

## How it works

1. Connected, the assistant can **read** the person's exercises, the built-in ones, their workouts, and the next 8 weeks of sessions, and can **send a plan**. It can't change anything else.
2. A sent plan is saved as a **draft**. A newer plan replaces one not yet decided on, so "change week 2" doesn't leave two drafts behind.
3. The draft shows as a card on the Calendar (sent while Moonshot was closed or on another device too), and opens to look over: the plan by week (Sunday to Saturday), each workout with its day and what it holds.
4. **Add N workouts** puts it on the calendar, which then opens on its first day.
5. **Ask Claude for changes** (or ChatGPT) opens that assistant with a message typed in ("In Moonshot, change my plan "…". Ask me what I'd like to change."); the changed plan arrives as a new card.
6. **Don’t keep it** discards it.
7. Nothing is added without that step. Moonshot checks for a new plan every few seconds while its waiting dialog is open, and whenever the tab comes back into view.
8. Adding isn't all-or-nothing: if it stops partway (a dropped connection), the workouts added so far stay, and the draft is still waiting.
9. Each assistant is switched on separately on the server; when none is, the card and dialog aren't shown at all.

## Words on screen

| Where | Words |
|-------|-------|
| Plan card | "Claude sent you a new program", "Add 6 workouts", "Ask Claude for changes", "Don’t keep it" |
| After adding | "Your new program is on the calendar: 6 workouts, starting Dec 21." |
| Errors | "That didn't go through. Try again in a moment." |

## Decisions and why

- Built before the project's current notes; the connector is set up as described in the README's "Assistant connector" section.

## Not doing

- Letting the assistant add to the calendar directly, without the look-over step.

## Not yet checked

- A link can't pick the connector in Claude: the message names Moonshot, and Claude uses it once it's connected.

## For developers

- Connector: `/api/mcp` (`backend/api/mcp.ts`), tools in `backend/mcp/tools.ts` (`get_training_context`, `save_plan`), token check in `backend/mcp/auth.ts`. It reads and writes with the Supabase service role key, always filtered to the verified person.
- Screen: `features/summon/SummonPlan.tsx`; plan shape and checks in `src/shared/planDraft.ts`; data `plan_drafts` (migration 20261001000000_plan_drafts.sql).
- Setup steps (Auth0 API and applications, environment variables): README, "Assistant connector".
