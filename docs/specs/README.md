# Moonshot feature specs

One file per area of the app. Each one says how that area works **today**, in plain words, checked against the code.
Read the spec for an area before changing it, and update the spec in the same PR when the change alters what it says.

## Areas

| # | Area | Spec |
|---|------|------|
| 1 | Getting in: landing page, sign-in, staying signed in, first-time setup, tour, installing | [getting-in.md](getting-in.md) |
| 2 | Calendar: day, week and month, quest card, add to a day, copy to other days, Do it today, "I did it" | [calendar.md](calendar.md) |
| 3 | Workout editor: types, exercises, sets, timed holds, one side at a time, repeat weekly, weight − / +, save choices, Add exercise | [workout-editor.md](workout-editor.md) |
| 4 | Live workout: the clock, sets and rest, timed sets, logging, Save set, Swap, new bests, Finish | [live-workout.md](live-workout.md) |
| 5 | Spellbook: workouts, exercises, filters, History, Add to calendar | [spellbook.md](spellbook.md) |
| 6 | Programs: built-in, your programs, two at once, week-by-week, sharing, PDF | [programs.md](programs.md) |
| 7 | Chronicle: diary entries, mood and effort | [chronicle.md](chronicle.md) |
| 8 | Progress: streak and streak shields, this week, personal bests, all time | [progress.md](progress.md) |
| 9 | Coach: weekly check-in, Make this change, its numbers on Progress, lighter weeks, equipment photo, daily limit | [coach.md](coach.md) |
| 10 | Ranks and rewards: XP, ranks, rank-up, bosses, boss loot, achievements, quests | [ranks-and-rewards.md](ranks-and-rewards.md) |
| 11 | Moonwalk: glimmers, pouch, Finds, Starbook, charms | [moonwalk.md](moonwalk.md) |
| 12 | Profile and settings: appearance, workout settings, Your data, sign out, delete account | [profile-and-settings.md](profile-and-settings.md) |
| 13 | Plans from Claude or ChatGPT: the connector and the plan card | [assistant-plans.md](assistant-plans.md) |
| 14 | Phone app: signing in on the phone, and what it shows so far | [phone-app.md](phone-app.md) |
| 15 | Watch app: your sets on a Garmin fenix 7 during a workout on the phone | [watch-app.md](watch-app.md) |
| 15 | Removed: things not to bring back | [removed.md](removed.md) |

## How a spec is laid out

Every spec uses the sections in [_template.md](_template.md), in that order:

1. **What it's for**: one or two sentences.
2. **Where you find it**: the screens and buttons that lead to it.
3. **How it works**: the rules, as short numbered or bulleted points. This is the part to keep exact.
4. **Words on screen**: the labels and messages to reuse word for word, so new screens say the same thing.
5. **Decisions and why**: what was picked, what it was picked over, and the PR. Newest last.
6. **Not doing**: ideas turned down for this area, so they aren't offered again.
7. **Not yet checked**: what hasn't been tried on a phone or with the real service.
8. **For developers**: where the code and data live. Kept last so the rest stays plain.

## Keeping them true

- Build against the spec: the code does what the spec says.
- Spec first: when something needs to work differently, change the spec first, then the code, in the same PR.
- Every new feature gets a spec, in its area's file or a new one from the template, listed above.
- Write for a person: plain words, no code names outside "For developers".
- If the code and a spec disagree, the code is what people have; fix whichever one is wrong and say so in the PR.
