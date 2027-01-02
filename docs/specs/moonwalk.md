# Moonwalk

_Last checked against the code: 2026-12-11 (main after PR #338)._

## What it's for

A collecting game for walks, runs and rides: the phone's GPS turns up **Finds** for a Starbook, and Finds are crafted into **charms** that help with training, bosses and walking.

## Where you find it

- The **Moonwalk card** on a Run/Walk or Cycling session today (not on other workout types; no tab of its own), in the web app and on the phone (phone-app spec, rule 50).
- **Profile → Starbook** (`/profile/starbook`) and **My charms**, which opens the **Charm Table** (`/profile/charms`). Until the first Find or charm, the two are one **Moonwalk** row that opens the Starbook (see the Profile and settings spec).
- **Today's charm** on the Calendar's Day view, for anyone holding a charm: a line inside the day's quest (or boss) card, or a card of its own for the Streak Ward question.

## How it works

### Collecting

1. A Run/Walk or Cycling session today, not done yet, can be tracked by GPS from its card. The session being tracked is the one whose clock is running.
2. **Pouch stars:** one per quarter mile on foot, one per mile on a bike, up to 12. Finishing the session opens the **pouch**: one Find per star. A longer session (2+ miles on foot, 8+ on a bike) tips the odds toward rarer Finds. The pouch draw is seeded by the session, so it's the same on a retry or another device.
3. **Glimmers** sit on a map around you: at most one per square of about 280 m, in new spots each day (local midnight), the same for everyone near the same spot that day. 3 × 3 squares on foot, 5 × 5 on a bike. Walking within 30 m picks one up; it's saved at once and the card says what it was. Rare and Lunar Finds turn up far more on glimmers than in the pouch.
4. **Stop** throws away the track's miles and pouch stars (asking first when there's something to lose). Finds already picked up from glimmers stay.
5. A finished session whose pouch didn't save can open it again from its card.
6. GPS only works while the app is open on screen. A gap while the phone was locked counts as a straight line, capped at the top believable speed, so a pocketed walk still counts, a little short. Jumps faster than that (a car, a GPS glitch) only count up to it.

### Finds and the Starbook

7. **324 Finds** in **12 sets of 27** (16 Common, 6 Bright, 4 Rare, 1 Lunar), drawn in slate, teal, periwinkle and gold. Sets are keyed to time of day, season, walk length and never-walked streets; a set whose moment fits turns up more often (Wayfarer always fits).
8. Each Find stamps the Starbook for good, and a copy goes to the **satchel** for crafting.
9. A boss win drops that boss's **Lunar Find** (see the Ranks and rewards spec).
10. Finds give no XP. The Find artwork is still placeholder.

### Charms

11. **20 charms**, crafted at the Charm Table by spending satchel Finds. **One charm a day**, picked on the Day view. The picker preselects a recommended charm from the day's workouts and whether a boss fight is on (boss charms first during a fight), and can be changed until the charm starts working (the first set ticked or the walk started). Nothing is spent on its own.
12. Three tiers by how the recipe is found. **No recipe is known at the start.**
    - **Everyday** (found whole: the first pouch ever always holds one, then about 1 pouch in 5 and 1 glimmer in 8): Moon Shift, Comet Spark, Lure Lantern, Wide Net, Seed Star, Lucky Pebble, Alchemist Ring.
    - **Hidden** (recipe in 3 pages, from Rare or Lunar glimmers, long pouches and boss wins): Twin Moon, Streak Ward, Iron Edge, Echo Bell, Star Compass, Dusk Veil, Mirror Shard.
    - **Legendary** (one picked each time a Starbook set is finished): Sun Draught, Second Wind, Bookmark Ribbon, Hourglass, Trophy Banner, Wish Star.
13. What they do:
    - **Training:** Twin Moon doubles that day's first finished workout's XP; Sun Draught adds half to every workout's XP that day; Streak Ward covers a missed planned day (hold up to 2); Second Wind mends a streak broken in the last day; Moon Shift moves a workout within the week; Bookmark Ribbon pauses the streak for up to 7 days (planned days missed in the 7 days from its use don't break it).
    - **Bosses:** Iron Edge doubles what sets hit for; Echo Bell triples the finishing blow; Comet Spark hits for 100 but never the last 100; Hourglass gives the boss 3 more days (once per boss); Trophy Banner marks the win to come (and a Rare with it).
    - **Walking and Finds:** Lure Lantern doubles glimmers; Wide Net reaches 80 m; Seed Star adds 2 pouch stars; Lucky Pebble makes one pouch Find Bright or better; Dusk Veil lets night and dawn sets turn up at any hour; Star Compass points to the nearest Rare glimmer within half a mile; Mirror Shard copies a satchel Bright or Rare; Alchemist Ring turns 3 of a tier into 1 of the next; Wish Star gives a missing non-Lunar Find.
14. A day a charm covers counts like a shielded day for the streak.

### Privacy

15. No route is kept. A walk keeps only its last fix and coarse map squares it passed through, as short hashes, to tell new streets from familiar ones. Glimmers are worked out on the phone, so no server learns where anyone is.

## Words on screen

| Where | Words |
|-------|-------|
| Names | "Moonwalk", "Finds", "Starbook", "satchel", "Charm Table", "My charms", "pouch", "glimmers" |
| Tiers | "Common", "Bright", "Rare", "Lunar"; charms "Everyday", "Hidden", "Legendary" |

## Decisions and why

- **2026-11-08:** option C (map glimmers plus a distance pouch), Finds crafted into charms, three tiers, one charm a day with a recommendation, names approved. Only on Run/Walk and Cycling, no new tab; Starbook and Charm Table under Profile.
- **2026-11-08, PRs #256–#258:** built in three parts, migrations 20261108000000_moonwalk.sql and 20261108010000_moonwalk_charms.sql (both run).

## Not doing

- Background tracking with the phone locked (needs a native app; on hold).

## Not yet checked

- Covered by the 2026-12-10 phone test ("everything works"). The 300+ Find designs are still placeholders.

## For developers

- `packages/core/src/moonwalk/` (the rules, shared with the phone app) and `src/frontend/features/moonwalk/` (screens): `today.ts` (today's charm on the Day view: the recommendation, Use and Change, the Streak Ward question and the picker, shared by the web and the phone), `track.ts` (distance, `starMiles`, `MAX_STARS`), `glimmers.ts` (`REACH_M`, `NET_REACH_M`, `COMPASS_M`), `pouch.ts` (`rarityOdds`), `catalog.ts`, `charms.ts`, `recipes.ts` (recipes worked out, only Legendary picks stored), `effects.ts` (what charms do for XP, bosses, streaks), `recommend.ts`, `card.ts` (the card's glimmers, pouch and words, shared by the web's card and the phone's), `model.ts`, `charmModel.ts`, `useMoonwalk.ts`; map `MoonwalkMap` (maplibre-gl with OpenFreeMap tiles, no key).
- Phone app: `apps/native/src/moonwalk/` (`tracks.ts` keeps what's being collected on the phone, `MoonwalkCard.tsx` the card and pouch, `MoonwalkMap.tsx` the same map library and tiles in a web view), wired into the ride page `apps/native/app/ride/[id].tsx` with expo-location (phone-app spec, rule 50).
- Data: `moonwalk_finds` (one row per Find, `spent_at`), `moonwalk_charms` (charm or recipe, `used_day` unique). Glimmers collected today kept in localStorage.
