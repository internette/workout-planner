# Ranks and rewards

_Last checked against the code: 2026-12-11 (main after PR #338)._

## What it's for

The game layer that makes training feel like a magical-girl story: XP from every exercise and workout, a long rank ladder, a boss every five ranks, daily quests, loot, and 2000 achievements.

## Where you find it

- **Profile:** the rank badge and XP bar with where the next boss is, and rows to the **Bosses** page (`/profile/bosses`, the trophies), Achievements and **Quests** (`/profile/quests`, this week's and all time), and the worn crest on the profile picture.
- **Progress:** the rank and "N% to …" line, with a row to "Quests, bosses and achievements" on the Profile.
- **Calendar Day view:** today's quest card, or the boss card while a fight is on.
- **Ranks** dialog: the whole ladder.
- Ceremonies play wherever you are (a rank-up, a boss appearing, a boss beaten, an achievement unlocked), except during a workout: they wait until it's over (see rule 21b).

## How it works

### XP and ranks

1. **10 XP per exercise** ticked off and **50 XP per finished workout**. No XP for achievements.
2. **200 ranks**, from **First spark** to **Eternal sovereign** (always the top). Ranks 1–19 have their own names; above Celestial champion the ranks come in tiers of five sharing a title, walking through every brand color (pink, periwinkle, teal, peach, gold, slate) six times.
3. The XP curve gets steeper: steps grow ×1.2 up to 46,400 XP, then 1% more per step. Eternal sovereign is at about 4.12 million XP (about 100 XP is one session).
4. Each rank is drawn in its own rank's color tokens.
5. Reaching a new rank plays a short transformation the first time you see it, wherever you are (usually right as you tick the exercise that earns it). With reduced motion it shows the finished card. The highest rank celebrated is remembered per account in the browser, so a new device records the rank quietly, and a rank that drops and is earned back doesn't replay.

### Boss battles

6. A boss stands at **every fifth rank** (ranks 5, 10 … 200): 40 bosses, each with a name.
7. **A boss blocks ranking up.** The rank stays at the boss's rank until it's beaten. XP keeps counting; a win jumps to the rank the XP has reached, stopping at the next boss. Progress says "Beat Hollow Moon to reach …".
8. **Damage:** 10 per set of each ticked exercise, plus a 50 finishing blow per finished workout (rides and runs hit through the finishing blow). **HP** is 600 + 25 per boss.
9. **Seven days** to win. Otherwise it gets away and comes back the next week at full health; the card says it slipped away ("It slipped away at 120 HP. The rematch is on, and every set you tick still hits it.") until the rematch has been hit.
10. A win gives **+250 XP**, a trophy on the Bosses page (from the Profile), and loot.
11. The fight's card shows on the Day view (today only) and on the session page; each tick hits the boss.
12. Bosses are drawn in their own rank's color tokens: trophies in the rank's deep shade on its tint.
13. Six bosses have their own art (ranks 10–30, including Storm Wyrm, Radiant Golem, Comet Hound, Eclipse Maw, Crescent Tyrant); the rest still use the crescent.

### Boss loot

14. Every boss beaten gives its **crest**, which can be worn on the profile picture (tap a beaten boss on the Bosses page → wear it). It replaces the rank-gem badge. The worn crest is remembered in this browser.
15. Some bosses unlock a **color theme** in Settings → Color: **Gold** from the first boss (Hollow Moon), **Peach** from the third (Comet Hound). Locked themes are hidden, with a line saying which boss opens them.
16. A win also drops the boss's **Lunar Find** for Moonwalk.
17. The Victory screen lists the loot: crest, theme (if any), Lunar Find.

### Quests

18. Every day with a workout has a **quest**: a themed title and line, picked by the date. It's cleared once every workout that day is done. A program's last day gets a finale. This week's quests and Quests cleared are on the Quests page, from the Profile's Quests row.

### Achievements

19. **2000 achievements** in families (workouts finished, sets, miles ridden, double days, moods and more), each a ladder of round-number tiers. The total must stay 2000 if families change.
20. On every account, worked out from saved data, with no XP.
21. Unlocking one shows a dialog. The Profile has a row (how many, and the latest) that opens the achievements screen, grouped by family.
21b. **Ceremonies wait for the workout to be over.** A rank-up, a boss appearing or beaten, and new achievements never open during a workout, since each exercise ticked earns XP. They wait while a workout is under way (its clock running or paused, a rest or timed set counting down, the Finish sheet open) and on the How did that feel? page after Finish, then land on Workout sealed. Skipping the writing page lands them the same way.
21c. **Workout sealed lists what you earned.** Only a **new rank** still plays its transformation there, since it's the big moment; then it shows on Workout sealed. A boss appearing or beaten and new achievements don't pop up after a workout: Workout sealed lists them under **What you earned**, one row each ("New rank: Moonlit Adept" with "On to …", "Hollow Moon beaten" or "Hollow Moon appears", "3 achievements" naming the first), and each row opens its own ceremony or view when tapped. Away from Workout sealed (a boss appearing on a rest day, say), ceremonies play as before. On the phone app, What you earned is worked out by comparing the plan just before and just after Finish, so it needs no markers kept on the phone (phone-app spec, rule 21).

### Nothing is stored

22. XP, ranks, bosses, loot, shields and achievements are all worked out again from the saved workouts, so they're the same on every device and need no migration. Only "seen" markers (ceremonies played, crest worn) live in the browser, and on the phone app in a file per account.

## Words on screen

| Where | Words |
|-------|-------|
| Rank line | "45% to Novice guardian", "Beat Hollow Moon to reach …", "Finish your first exercise to start toward …" |
| Profile | "Bosses", "Ranks" |

## Decisions and why

- **2026-12-19, whole-app review (option 6A):** once ceremonies waited for the workout to end, a big day lined up to seven screens after Finish. Workout sealed now lists what was earned; only a new rank keeps its transformation first. Over B (ceremonies replace Workout sealed), which still left up to five screens in a row.
- **2026-10-22, PR #232:** 200 ranks (from 20), Eternal sovereign kept last, ranks 1–19 kept as they were.
- **2026-10-24, PR #235:** boss battles every five ranks; a boss blocks ranking up (Antoinette's choice).
- **2026-10-24, PR #236:** 2000 achievements on every account, no XP.
- **2026-10-24, PR #238:** trophies in their rank's deep shade on its tint (over bright with an outline).
- **2026-10–11:** per-boss art for ranks 10–30 (PRs #246, #249, #250, #253). Art from a reference image, a written spec, or Antoinette's own SVG worked; drawn-from-scratch attempts were rejected.
- **2026-12-10, PR #310:** boss loot option B: crests and Gold and Peach themes.
- **2026-12-19, whole-app review:** rank-up and boss ceremonies wait for the workout to be over, as achievements already did, so a Done set never opens a full-screen ceremony over the set card. The achievements' wait now covers a paused workout too.

## Not doing

- Weekly challenges and their XP (removed, see [removed.md](removed.md)).
- XP for achievements.

## Not yet checked

- Boss loot (PR #310) was covered by the 2026-12-10 phone test.

## For developers

- Ranks: the ladder, colors and XP (`RANK_LADDER`, `RANK_XP`) in `packages/core/src/constants.ts`; how each is drawn (`RANKS`) in `src/frontend/shared/constants.ts`. XP and streak: `planner/store/derive/stats.ts`.
- Bosses: `packages/core/src/boss/` (the rules, shared with the phone app: `bosses.ts` constants: `BOSS_EVERY`, `bossHp`, `BOSS_DAYS`, `SET_DAMAGE`, `FINISH_DAMAGE`, `BOSS_XP`; `derive.ts` replays all entries; `card.ts` is the fight card's words, `bossCardOf` works it out from the plan alone for the phone; `art/` holds the bosses' drawings as path data, drawn by each app) and `features/boss/` (screens, `loot.ts` `THEME_LOOT`, crest in localStorage `moonshot.crest`; art in `BossGlyph.tsx` and per-boss files).
- Achievements: `packages/core/src/achievements/` (`catalog.ts`, `derive.ts`) and `features/achievements/` (screens); seen count in localStorage `moonshot.achSeen.<email>`. Boss ceremonies: `moonshot.bossSeen.<email>`. When each is due is worked out in `packages/core/src/ceremonySeen.ts`, shared with the phone app, which keeps the same markers in a file per account.
- Rank-up ceremony: `@moonshot/design-system/celebration`.
- Moonwalk charms change XP and damage (Twin Moon, Sun Draught, Iron Edge, Echo Bell, Comet Spark, Hourglass, Trophy Banner); see the Moonwalk spec.
