# Watch app (Garmin fenix 7)

_Last checked against the code: 2027-01-02. Being built in steps: this spec comes first._

## What it's for

Your sets on your wrist during a workout that's running on the phone app, so you can press a button for Done set
without picking up the phone, see your rest run out, and feel one buzz when it ends.

## Where you find it

- On a Garmin fenix 7, as the Moonshot app in the watch's app list, once it's installed from Garmin Connect IQ.
- It follows the workout open on the phone app over Bluetooth, through Garmin Connect on the phone. It never starts a
  workout itself: that stays on the phone (watch option B, picked 2027-01-01).

## How it works

1. **Nothing going.** With no workout running on the phone, the watch says "Start a workout on your phone".
2. **The set screen.** While a lifting workout runs on the phone, the watch shows the set card's exercise, "Set 2 of 3"
   (or "One set"), and what it'll be logged as ("40 lb × 8"), the same words as the phone's set card. Under it: your
   heart rate, read by the watch, and the workout's clock (picked option B of the watch mockup, 2027-01-02).
3. **Done set.** The START button (top right) is Done set, the same as the phone's button: the set is logged as the
   phone would log it, and the phone's screen follows. For a timed set the START button is Start set, and the watch
   counts the set down as the phone does.
4. **The rest screen.** After a set with a rest, the watch shows "Rest", the time left, a ring that empties as it runs
   out, and "Up next: Set 3 of 3" (or the next exercise, or "Up next: Finish" after the last set). The UP button (top left) adds 30 seconds ("+30 sec"), as on
   the phone. The watch counts down on its own from the rest's end time, so the phone sends nothing each second.
5. **One buzz.** The watch buzzes once when a rest ends, and never at any other time: no buzz each second, no buzz on a
   set or an update (a workout notification that buzzed the watch every second was removed, see removed.md).
6. **Paused.** When the workout's clock is paused on the phone, the watch shows the set or rest as paused and its
   buttons do nothing until it's resumed on the phone.
7. **Finished.** When the workout is finished on the phone, the watch shows "Workout sealed", the workout's name, its
   minutes, and the average heart rate and calories the watch measured, with "Write about it on your phone". Its
   numbers reach the workout through Health Connect, as any watch workout's do (phone-app spec, rule 68).
8. **Rides and runs.** A Run/Walk or Cycling session shows its clock and heart rate only; the watch's own run and ride
   activities are still how to record those, and they come in through Health Connect (phone-app spec, rule 69).
9. **Out of reach.** If the phone is out of reach, the watch keeps showing the last screen it had, counts a rest down,
   and says "Reconnecting to your phone" in small type. A button press while out of reach does nothing and says so.

## Words on screen

| Where | Words |
|-------|-------|
| No workout | "Start a workout on your phone" |
| Set screen | "Set 2 of 3", "One set", "40 lb × 8" |
| START hint | "Done set", "Start set" |
| Rest screen | "Rest", "Up next: Set 3 of 3", "Up next: Finish", "+30 sec" |
| Paused | "Paused on your phone" |
| Finished | "Workout sealed", "Write about it on your phone" |
| Out of reach | "Reconnecting to your phone", "Not connected to your phone" |

## Decisions and why

- **2027-01-01:** watch option B from the native app mockup: your sets on the watch, one buzz when rest ends, started
  from the phone (over data only, or starting from the watch without the phone).
- **2027-01-02:** watch screens option B of the fenix 7 mockup: the set screen with heart rate and the clock, and a rest
  ring (over sets only, or adding a Moonshot glance).

## Not doing

- Starting a workout from the watch, or using it without the phone (turned down 2027-01-01).
- A Moonshot glance in the watch's glance list (option C, not picked 2027-01-02).
- Any buzz but the one when rest ends.

## Not yet checked

- Nothing is built yet.

## For developers

- What the phone sends the watch, and what the watch sends back, are built in `packages/core/src/watch/screen.ts`
  from the phone's live workout view (`session/live.ts`), so both stay in step with the phone's set card.
- The watch app itself is Monkey C in `apps/garmin`. Building it needs Garmin's device files, which Garmin's SDK
  Manager downloads with a Garmin account, so it's built on a computer signed in to it, not in a cloud session.
