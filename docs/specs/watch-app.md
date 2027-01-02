# Watch app (Garmin fenix 7)

_Last checked against the code: 2027-01-02._

## What it's for

You start a workout on the phone app, then run it from your wrist: Done set, +30 sec, skip a rest, pause, resume and
finish, without picking up the phone. You see your rest run out and feel one buzz when it ends.

## Where you find it

- On a Garmin fenix 7, as the Moonshot app in the watch's app list, once it's installed from Garmin Connect IQ.
- It follows the workout open on the phone app over Bluetooth, through Garmin Connect on the phone. It never starts a
  workout itself: you start it on the phone, then control it from the watch (watch option B, picked 2027-01-01, and
  said again 2027-01-02: "start the workout in my app, then to be able to control it from my watch").

## How it works

0. **Either one.** Once a workout is started on the phone, everything in it can be done from the phone or the watch,
   and each shows what the other did within a moment: a set done on the watch is done on the phone, and a rest skipped
   on the phone is gone from the watch. The phone keeps the workout; the watch shows it and sends its button presses. The phone does this while the
   workout's page is open, which is where a workout runs (the phone keeps its screen on there, profile spec). The phone
   needs Garmin Connect installed and paired with the watch.
1. **Nothing going.** With no workout running on the phone, the watch says "Start a workout on your phone".
2. **The set screen.** While a lifting workout runs on the phone, the watch shows the set card's exercise, "Set 2 of 3"
   (or "One set"), and what it'll be logged as ("40 lb × 8"), the same words as the phone's set card. Under it: your
   heart rate, read by the watch, and the workout's clock (picked option B of the watch mockup, 2027-01-02).
3. **Done set.** The START button (top right) is Done set, the same as the phone's button: the set is logged as the
   phone would log it, and the phone's screen follows. For a timed set the START button is Start set, and the watch
   counts the set down as the phone does.
4. **The rest screen.** After a set with a rest, the watch shows "Rest", the time left, a ring that empties as it runs
   out, and "Up next: Set 3 of 3" (or the next exercise, or "Up next: Finish" after the last set). The UP button (middle left) adds 30 seconds ("+30 sec"), as
   on the phone. The watch counts down on its own from the rest's end time, so the phone sends nothing each second.
5. **One buzz.** The watch buzzes once when a rest ends, and never at any other time: no buzz each second, no buzz on a
   set or an update (a workout notification that buzzed the watch every second was removed, see removed.md).
6. **The watch's menu.** Holding UP opens a menu, as Garmin's own apps do: **Pause workout** (or **Resume workout**),
   **Skip rest** while resting, and **Finish workout**. Each does what the phone's button of the same name does, and the
   phone's screen follows. Paused, the watch says "Paused on your phone" over the set or rest, and START and UP do
   nothing until it's resumed, from the watch's menu or the phone.
7. **Finished.** Finish workout on the watch asks "Finish workout?" with **Finish** and **Keep going**. Finish saves the
   workout with the clock's time, as the phone's Finish sheet starts out, and the phone goes on to writing about it,
   where the time can still be changed (Change your time, live-workout spec). When the workout is finished, from either
   one, the watch shows "Workout sealed", the workout's name, its
   minutes, and the average heart rate and calories the watch measured, with "Write about it on your phone". To
   measure them, the watch records a lifting workout as a Strength activity from its first set, the way its own
   activities are recorded, and saves it when the workout is finished. That activity reaches Garmin Connect, and its
   numbers reach the workout through Health Connect, as any watch workout's do (phone-app spec, rule 68).
8. **Rides and runs.** A Run/Walk or Cycling session shows its name, clock and heart rate, and the menu has Pause,
   Resume and Finish workout. Finish opens the phone's Finish sheet, where the distance goes in. The watch's own run
   and ride activities are still how to record a route, and they come in through Health Connect (phone-app spec,
   rule 69), so the Moonshot app records no activity for a ride or run.
9. **Out of reach.** If the phone is out of reach, the watch keeps showing the last screen it had, counts a rest down,
   and says "Reconnecting to your phone" in small type. A button press while out of reach does nothing and says so
   ("Not connected to your phone").
10. **Closing it.** BACK (bottom right) closes the watch app, as in any Garmin app; the workout carries on on the
    phone. If the watch was recording the workout, what it recorded so far is saved, so nothing is lost. Opening the
    app again picks up the workout where the phone has it. Tapping the screen does nothing, so a brush of the wrist
    can't log a set: only the buttons do.

## Words on screen

| Where | Words |
|-------|-------|
| No workout | "Start a workout on your phone" |
| Set screen | "Set 2 of 3", "One set", "40 lb × 8" |
| START hint | "Done set", "Start set" |
| Menu (hold UP) | "Pause workout", "Resume workout", "Skip rest", "Finish workout" |
| Finish question | "Finish workout?", "Finish", "Keep going" |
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

- Starting a workout from the watch, or using it without the phone (turned down 2027-01-01; start on the phone, then
  control from the watch).
- A Moonshot glance in the watch's glance list (option C, not picked 2027-01-02).
- Any buzz but the one when rest ends.

## Not yet checked

- Not tried on a watch yet: the watch app is built on a computer signed in to Garmin's SDK Manager, then put on the
  watch (see `apps/garmin/README.md`).
- The phone's side hasn't been tried with a watch either.

## For developers

- What the phone sends the watch, and what the watch sends back, are built in `packages/core/src/watch/screen.ts`
  from the phone's live workout view (`session/live.ts`), so both stay in step with the phone's set card.
- The phone's side is the local Expo module `apps/native/modules/garmin-watch` (Garmin's Connect IQ companion SDK
  for Android, `com.garmin.connectiq:ciq-companion-app-sdk`), used by `apps/native/src/watch/useWatchLink.ts` on the
  workout and ride pages. Messages carry times as seconds from now (`watchMessage`), and the watch app's id is
  `WATCH_APP_ID`. When the watch app opens it sends "hello", and the phone sends the screen again.
- The watch app itself is Monkey C in `apps/garmin`. Building it needs Garmin's device files, which Garmin's SDK
  Manager downloads with a Garmin account, so it's built on a computer signed in to it, not in a cloud session.
  `apps/garmin/README.md` has the steps. The developer key that signs it stays on that computer and is never
  committed. The watch's colors are the design system's dark-theme tokens (Monkey C can't read them, so
  `source/Colors.mc` copies them), and its type is the watch's own fonts, as Garmin's guidelines ask.
