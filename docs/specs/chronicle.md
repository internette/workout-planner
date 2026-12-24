# Chronicle

_Last checked against the code: 2026-12-11 (main after PR #337)._

## What it's for

A diary of workouts: one entry per session saying how it felt (mood), how hard it was (effort), and anything to remember.

## Where you find it

- **Chronicle** in the tab bar or sidebar: every entry. **+ New** at the top writes one, as **+ New** does in the Spellbook. The top is the title with how many entries beside it, with no "Newest first." line under it (the months say it).
- Right after **Finish workout**: Save on the Finish sheet opens the writing page for that workout (see the Live workout spec).
- **Write about it** / **View Chronicle entry** on a workout's card and page.

## How it works

1. An entry belongs to one session. A session with an entry opens it to read; Edit changes it.
2. An entry has a **mood** (Happy, Neutral, Sad, Mad), an **effort** (Easy, Steady, Solid, Hard, All out) and **notes**. A mood **or** an effort is enough; an effort alone is kept with no mood. Save stays focusable and says what's missing when neither is picked.
3. Writing from the Chronicle starts with **Which session are you writing about?**: sessions done first, then ones only planned (today's still to do), newest first, grouped this week, last week, then earlier. Sessions that already have an entry aren't listed.
4. Writing about a session not marked done offers to mark it done too (**Mark this workout done**, "Mark this ride done", "Mark this run done"; for a lift with some ticked, "Mark all N exercises done"), but the switch starts off: a note about a missed session is often why it was skipped. Marking a lift done ticks every exercise.
5. After saving a new entry from a workout: an **Entry saved** screen with what was written ("Neutral · Hard effort on Upper A, Dec 12."), **Read this entry**, **Read your Chronicle**, **See your progress**, and **Up next** (the next session not done; with nothing ahead, it offers a new workout for tomorrow).
6. **Straight from Finish:** the writing page shows what was done above its title ("9 sets in 32 min, a new best on Bench Press.") and has **Skip for now** under Save entry. It doesn't offer to mark the workout done (Finish just did). **Save entry** goes to **Workout sealed**, the workout's celebration: what was written and what was done ("Happy · Hard effort on Upper A. 9 sets in 32 min."), **What you earned** when the workout earned a rank, a boss or achievements (see the Ranks and rewards spec, rule 21c), **Read this entry**, Up next and See your progress. **Skip for now**, or Back with nothing to lose, goes to Workout sealed without an entry, with **Write about it** in place of Read this entry. Back with something written asks first (rule 8).
7. Changing an entry, or writing one from the Chronicle, returns to reading it.
8. Leaving an unsaved entry (Back, a tab, the browser) asks first, with **Discard changes**.
9. Entries save offline: they wait on the phone and save when the connection is back.
10. The list shows entries newest first under their months, each drawn as every workout row is (see the Spellbook spec, One workout row) with the mood's face as its icon: the kind and the day above ("Stretching · Tue, Dec 15"; just the day for a plain workout), the session, and the start of the note (one line, ending in "…"). An effort-only entry shows a plain circle instead of a mood color. Another year's entries say which year.
11. **Show entries from**: **All**, **Week**, **30 days** or **Range** (from and to dates). With a filter on, it says how many are showing.
12. **Delete entry** on an entry's page.
13. Moods gather in How it feels, on Progress's The numbers page.

## Words on screen

| Where | Words |
|-------|-------|
| Top | "+ New" (read aloud as "New entry") |
| Empty | "Your story starts here" |
| Writing | "How did it feel?", "How hard did it feel?", "Notes", "Which session are you writing about?" |
| After saving | "Entry saved", "Read this entry", "Read your Chronicle", "See your progress", "Up next" |
| After Finish | "Skip for now", "Workout sealed", "Write about it", "What you earned" |
| Filter | "Show entries from", "All", "Week", "30 days", "Range" |
| Reading | "Mood", "Delete entry" |

## Decisions and why

- **2026-12-07, PR #288:** the Finish sheet asks how it felt, writing the entry in the same Save.
- **2026-12-12:** finishing goes straight to the writing page again, as before #288 (the user missed it; option A of the mockup). Mood and effort left the Finish sheet.
- **2026-12-10, PR #302:** an effort alone is enough for an entry (migration 20261210000000_diary_mood_optional.sql, run).
- **2026-12-10, PR #304:** entries save offline.
- **2026-12-24, design review (option 3A):** the header button says "+ New" like every other tab (it said "New entry").
- **2026-12-24, design review (page tops, option A):** "Newest first." under the title went.

## Not doing

- Nothing turned down here yet.

## Not yet checked

- Phone-tested through PR #313 (2026-12-10).

## For developers

- Screens: `src/frontend/features/chronicle/` (ChronicleScreen, NewEntryScreen, EntryScreen, EntryReadView, DiaryEntryForm, SavedScreen, ChronicleRow); values in `chronicle/model.ts`.
- Data: `diary_entries`; moods are stored as `happy`, `neutral`, `sad` or `mad`, the only values the table accepts; mood can be empty after the 2026-12-10 migration.
