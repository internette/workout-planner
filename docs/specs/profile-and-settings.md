# Profile and settings

_Last checked against the code: 2026-12-11 (main after PR #339)._

## What it's for

Who you are in the app (picture, name, rank) and your collections, plus the settings: how the app looks, how a live workout behaves, installing, exporting your data, signing out and deleting your account.

## Where you find it

- **Profile** in the tab bar or sidebar. The gear opens **Settings**.

## How it works

### Profile

1. From the top: the header card, the program card, this week's quests, **Bosses**, achievements, the **Starbook** and **My charms** (once Moonwalk is set up), **Quests cleared**, and how sessions felt (the mood split).
2. **Header card:** the profile picture (the sign-in photo, else an initial on the accent gradient), name, how long they've been a member, the rank pill and XP bar. The badge on the picture is the rank's gem, or a worn boss **crest** in its place. Tapping the rank ("See all 200 ranks", the count following the ladder) opens the **Ranks** dialog with the whole ladder. A **How XP works** note explains the numbers.
3. **Program card:** the program running (where you are, sessions done, what's next), or with none running the last one run, to run again; and an **All your programs** row (with how many, and a chevron) to **Your programs**. Not shown before any program has run.
4. Bosses, achievements, quests and charms are described in the Ranks and rewards and Moonwalk specs.

### Settings

5. **Appearance** (on this device): **Theme** Light or Dark, and **Color** (pink, teal, periwinkle, slate, coral; Gold and Peach once their boss is beaten, with a line naming the boss while locked).
6. **During a workout:**
   - **When you leave a workout:** **Ask me each time**, **Keep the timer running**, or **Pause the timer**.
   - **Chime when a rest or hold ends** (on by default): "Also ticks softly in a hold's last 3 seconds. Plays over your music without pausing or lowering it. On iPhone, the silent switch mutes it."
   - **Keep the screen on during a workout** (on by default, where the phone allows it): "From Start until you finish, paused or not. Low Power Mode can overrule it."
7. **This device:** install the app, or add it back after it was removed (see the Getting in spec).
8. **Getting started:** **Customize your experience** and **Take the tour**.
9. **Your data:** **Spreadsheet** (a CSV with one row per set of every workout done, for Numbers, Excel or Google Sheets) and **Backup** (a JSON file with everything, done or planned). Both are made on the phone from what's loaded, so they work offline. Files are named like "moonshot-workouts-2026-12-10.csv".
10. **Account:** "Signed in with Google" and **Sign out** (asks first: "Your plan, streak and chronicle stay exactly as they are.").
11. **Delete account** (red card): the dialog lists what goes (every saved workout and exercise; the plan, Chronicle entries, streak and rank; the sign-in, including name and email), says there's no way back, and needs the word **DELETE** typed before **Delete permanently** works. Errors say what happened and that nothing was deleted (or, if only the sign-in couldn't be removed, to try again to finish).
12. Appearance and workout settings are kept per device, in the browser.

## Words on screen

| Where | Words |
|-------|-------|
| Settings cards | "Appearance", "During a workout", "This device", "Getting started", "Your data", "Account", "Delete account" |
| Workout settings | "When you leave a workout", "Ask me each time", "Keep the timer running", "Pause the timer", "Chime when a rest or hold ends", "Keep the screen on during a workout" |
| Your data | "Spreadsheet", "Backup", "Making it…" |
| Account | "Sign out", "Sign out?", "Delete your account permanently?", "Delete permanently" |

## Decisions and why

- **2026-11-11, PR #262:** the workout notification and its Settings switch were removed.
- **2026-12-10, PR #310:** Gold and Peach color themes as boss loot; crests on the profile picture.
- **2026-12-10, PR #313:** Your data card in Settings with Spreadsheet and Backup (option A).
- **2026-12-11:** the rank button said "See all 20 ranks" after the ladder grew to 200; it now counts the ranks.

## Not doing

- A workout notification setting (removed, see [removed.md](removed.md)).

## Not yet checked

- Phone-tested through PR #313 (2026-12-10).

## For developers

- Screens: `src/frontend/features/profile/` (ProfileScreen, ProfileHeaderCard, ProgramCard, SettingsScreen, AppearanceSetting, LiveSetting, InstallSetting, YourDataSetting, AccountCard, SignOutDialog, DeleteAccount, MoodSplitCard, QuestsClearedCard).
- Export: `features/export/exportData.ts`. Delete: `POST /api/account/delete` (`backend/api/accountDelete.ts`, Auth0 management).
- Themes: `Accent` in `packages/design-system/src/colors/themes.ts`; boss-loot themes in `features/boss/loot.ts`. Workout settings in localStorage `moonshot.live.*`.
