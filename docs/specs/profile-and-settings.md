# Profile and settings

_Last checked against the code: 2026-12-24 (main after PR #413)._

## What it's for

Who you are in the app (picture, name, rank) and your collections, plus the settings: how the app looks, how a live workout behaves, installing, exporting your data, signing out and deleting your account.

## Where you find it

- **Profile** in the tab bar or sidebar. The gear opens **Settings**. Its rows open **Quests** (`/profile/quests`), **Bosses** (`/profile/bosses`), Achievements, the Starbook, the Charm Table and Your programs.

## How it works

### Profile

1. **About one screen.** From the top: the header card, then **This week** and **Collections**, each a small-capital section heading over one card of rows. Each row has a line saying where things stand and a chevron, and opens a page of its own; Back from it returns to Profile.
2. **Header card:** the profile picture (the sign-in photo, else an initial on the accent gradient), name, how long they've been a member, the rank pill and XP bar. The badge on the picture is the rank's gem, or a worn boss **crest** in its place. Tapping the rank ("See all 200 ranks", the count following the ladder) opens the **Ranks** dialog with the whole ladder. A **How XP works** note explains the numbers. The line beside the bar says how far it is to the next rank and, after it, where the next boss is ("18% to Dawn guardian · next boss 1 rank away"), or which boss is being fought ("· fighting the Storm Wyrm now"). Nothing is added once every boss is beaten, or when the line already names the boss to beat.
3. **This week:**
   - **Quests**: "1 of 4 cleared · 12 of 15 all time" ("None this week" before the first part when the week has no quests; the all-time part only once there's been a quest). It opens the **Quests** page (`/profile/quests`): this week's quests (each opening its day) and **Quests cleared**, all time.
   - The **program** row: the program running, with where you are and what's next ("Week 4 of 4 · next: Pull Day, Fri 26"), opening that run's page. With none running, "No program running" and the last one run ("Last: Splits, finished Dec 12 (16 of 16 sessions)."), opening that run's page, where it can be added again. Not shown before any program has run.
4. **Collections:**
   - **Bosses**: "0 of 40 beaten", plus "· fighting the Storm Wyrm" while a fight is on. It opens the **Bosses** page (`/profile/bosses`): the trophies (a beaten boss tapped to wear its crest), and the next boss or the one being fought.
   - **Achievements**: "188 of 2,000", plus the latest one and when ("· Big month 12, yesterday"). It opens the Achievements page.
   - **Moonwalk** (once Moonwalk is set up): while nothing is found and no charm is held, one **Moonwalk** row ("Starbook 0 of 324 · 0 charms") opening the Starbook. After that, two rows: **Starbook** ("12 of 324 found") opening the Starbook, and **My charms** ("3 held · 4 of 20 recipes", once charms are set up) opening the Charm Table.
   - **All your programs** (with how many, "1 running" while one is): opens **Your programs**. Not shown before any program has run.
5. How sessions felt (the mood split, **How it feels**) is on The numbers, after Effort (see the Progress spec).
6. Bosses, achievements, quests and charms are described in the Ranks and rewards and Moonwalk specs.

### Settings

7. **Appearance** (on this device): **Theme** Light or Dark, and **Color** (pink, teal, periwinkle, slate, coral; Gold and Peach once their boss is beaten, with a line naming the boss while locked).
8. **During a workout:**
   - **When you leave a workout:** **Ask me each time**, **Keep the timer running**, or **Pause the timer**.
   - **Chime when a rest or hold ends** (on by default): "Also ticks softly in a hold's last 3 seconds. Plays over your music without pausing or lowering it. On iPhone, the silent switch mutes it."
   - **Keep the screen on during a workout** (on by default, where the phone allows it): "From Start until you finish, paused or not. Low Power Mode can overrule it."
9. **This device:** install the app, or add it back after it was removed (see the Getting in spec).
10. **Getting started:** **Customize your experience** and **Take the tour**.
11. **Your data:** **Spreadsheet** (a CSV with one row per set of every workout done, for Numbers, Excel or Google Sheets) and **Backup** (a JSON file with everything, done or planned). Both are made on the phone from what's loaded, so they work offline. Files are named like "moonshot-workouts-2026-12-10.csv".
12. **Account:** "Signed in with Google" and **Sign out** (asks first: "Your plan, streak and chronicle stay exactly as they are.").
13. **Delete account** (red card): the dialog lists what goes (every saved workout and exercise; the plan, Chronicle entries, streak and rank; the sign-in, including name and email), says there's no way back, and needs the word **DELETE** typed before **Delete permanently** works. Errors say what happened and that nothing was deleted (or, if only the sign-in couldn't be removed, to try again to finish).
14. Appearance and workout settings are kept per device, in the browser.

## Words on screen

| Where | Words |
|-------|-------|
| Profile | "This week", "Quests", "Collections", "Bosses", "Achievements", "Moonwalk", "Starbook", "My charms", "All your programs", "No program running" |
| Settings cards | "Appearance", "During a workout", "This device", "Getting started", "Your data", "Account", "Delete account" |
| Workout settings | "When you leave a workout", "Ask me each time", "Keep the timer running", "Pause the timer", "Chime when a rest or hold ends", "Keep the screen on during a workout" |
| Your data | "Spreadsheet", "Backup", "Making it…" |
| Account | "Sign out", "Sign out?", "Delete your account permanently?", "Delete permanently" |

## Decisions and why

- **2026-11-11, PR #262:** the workout notification and its Settings switch were removed.
- **2026-12-10, PR #310:** Gold and Peach color themes as boss loot; crests on the profile picture.
- **2026-12-10, PR #313:** Your data card in Settings with Spreadsheet and Backup (option A).
- **2026-12-24, design review part 4, option A:** Profile cut from about three and a half screens to about one. The program card, both quest cards, Bosses, Achievements, Starbook and My charms became rows that open their own pages (new Quests and Bosses pages); the empty Starbook and charms fold into one Moonwalk row; How it feels moved to The numbers, beside the other how-hard-was-it numbers. "Run it again" and "Find a program" left with the program card: a past run's page adds it again, and programs are found in the Spellbook.
- **2026-12-11:** the rank button said "See all 20 ranks" after the ladder grew to 200; it now counts the ranks.

## Not doing

- A workout notification setting (removed, see [removed.md](removed.md)).

## Not yet checked

- Phone-tested through PR #313 (2026-12-10).

## For developers

- Screens: `src/frontend/features/profile/` (ProfileScreen, profileRows (the rows' lines), ProfileHeaderCard, QuestsScreen, BossesScreen, SettingsScreen, AppearanceSetting, LiveSetting, InstallSetting, YourDataSetting, AccountCard, SignOutDialog, DeleteAccount, MoodSplitCard, QuestsClearedCard).
- Export: `packages/core/src/export/exportData.ts`. Delete: `POST /api/account/delete` (`backend/api/accountDelete.ts`, Auth0 management).
- Themes: `Accent` in `packages/design-system/src/colors/themes.ts`; boss-loot themes in `features/boss/loot.ts`. Workout settings in localStorage `moonshot.live.*`.
