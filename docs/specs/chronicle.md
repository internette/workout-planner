# Chronicle

_Last checked against the code: 2026-12-11 (main after PR #337)._

## What it's for

A diary of workouts: one entry per session saying how it felt (mood), how hard it was (effort), and anything to remember.

## Where you find it

- **Chronicle** in the tab bar or sidebar: every entry.
- The **Finish** sheet's "How did it feel?" and "How hard did it feel?" write the entry with the same Save (see the Live workout spec).
- **Write about it** / **View Chronicle entry** on a workout's card and page.

## How it works

1. An entry belongs to one session. A session with an entry opens it to read; Edit changes it.
2. An entry has a **mood** (Happy, Neutral, Sad, Mad), an **effort** (Easy, Steady, Solid, Hard, All out) and **notes**. A mood **or** an effort is enough; an effort alone is kept with no mood. Save stays focusable and says what's missing when neither is picked.
3. Writing from the Chronicle starts with **Which session are you writing about?**: sessions done first, then ones only planned (today's still to do), newest first, grouped this week, last week, then earlier. Sessions that already have an entry aren't listed.
4. Writing about a session not marked done offers to mark it done too (**Mark this workout done**, "Mark this ride done", "Mark this run done"; for a lift with some ticked, "Mark all N exercises done"), but the switch starts off: a note about a missed session is often why it was skipped. Marking a lift done ticks every exercise.
5. After saving a new entry from a workout: an **Entry saved** screen with what was written ("Neutral · Hard effort on Upper A. 9 sets in 32 min."), **Read this entry**, **Read your Chronicle**, **See your progress**, and **Up next** (the next session not done; with nothing ahead, it offers a new workout for tomorrow). Reached from the Finish sheet, it's the workout's celebration whether or not an entry was written.
6. Changing an entry, or writing one from the Chronicle, returns to reading it.
7. Leaving an unsaved entry (Back, a tab, the browser) asks first, with **Discard changes**.
8. Entries save offline: they wait on the phone and save when the connection is back.
9. The list shows entries newest first under their months, each a card with the mood beside its day, the session, and the start of the note (one line, ending in "…"). An effort-only entry shows a plain circle instead of a mood color. Another year's entries say which year.
10. **Show entries from**: **All**, **Week**, **30 days** or **Range** (from and to dates). With a filter on, it says how many are showing.
11. **Delete entry** on an entry's page.
12. Moods gather on the Profile's mood split.

## Words on screen

| Where | Words |
|-------|-------|
| Empty | "Your story starts here" |
| Writing | "How did it feel?", "How hard did it feel?", "Notes", "Which session are you writing about?" |
| After saving | "Entry saved", "Read this entry", "Read your Chronicle", "See your progress", "Up next" |
| Filter | "Show entries from", "All", "Week", "30 days", "Range" |
| Reading | "Mood", "Delete entry" |

## Decisions and why

- **2026-12-07, PR #288:** the Finish sheet asks how it felt, writing the entry in the same Save.
- **2026-12-10, PR #302:** an effort alone is enough for an entry (migration 20261210000000_diary_mood_optional.sql, run).
- **2026-12-10, PR #304:** entries save offline.

## Not doing

- Nothing turned down here yet.

## Not yet checked

- Phone-tested through PR #313 (2026-12-10).

## For developers

- Screens: `src/frontend/features/chronicle/` (ChronicleScreen, NewEntryScreen, EntryScreen, EntryReadView, DiaryEntryForm, SavedScreen, ChronicleRow); values in `chronicle/model.ts`.
- Data: `diary_entries`; moods are stored as `happy`, `neutral`, `sad` or `mad`, the only values the table accepts; mood can be empty after the 2026-12-10 migration.
