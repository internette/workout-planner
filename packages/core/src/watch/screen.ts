// What the phone sends the fenix 7 watch app, and what the watch sends back (watch-app spec). Built from the phone's
// live workout view, so the watch says what the phone's set card says. The watch counts rests down on its own from
// their end time, so a screen is sent only when something changes, never each second (rule 4).

import { clockSeconds, type LiveState, type LiveView } from "../session/live";

/** The workout's clock: seconds so far, and when it started running again (null while paused). */
export interface WatchClock {
  sec: number;
  since: number | null;
}

export type WatchScreen =
  | { k: "none"; line: string }
  | { k: "set"; name: string; label: string; what: string; button: "done" | "start" | null; paused: boolean; clock: WatchClock }
  | { k: "rest"; endsAt: number; total: number; pausedAt: number | null; next: string; clock: WatchClock }
  | { k: "hold"; name: string; label: string; startsAt: number | null; endsAt: number; total: number; pausedAt: number | null; clock: WatchClock }
  | { k: "ride"; name: string; clock: WatchClock }
  | { k: "sealed"; name: string; minutes: number; line: string };

/**
 * What the watch sends: START is Done set (or Start set for a timed one), UP during a rest is +30 sec, and the menu
 * (hold UP) pauses, resumes, skips a rest and finishes (rules 3, 4, 6 and 7).
 */
export type WatchPress = "done" | "start" | "plus30" | "pause" | "resume" | "skip" | "finish";

export const watchWords = {
  none: "Start a workout on your phone",
  doneHint: "Done set",
  startHint: "Start set",
  rest: "Rest",
  plus30: "+30 sec",
  paused: "Paused on your phone",
  pause: "Pause workout",
  resume: "Resume workout",
  skip: "Skip rest",
  finish: "Finish workout",
  finishAsk: "Finish workout?",
  finishYes: "Finish",
  finishNo: "Keep going",
  sealed: "Workout sealed",
  write: "Write about it on your phone",
  reconnecting: "Reconnecting to your phone",
  notConnected: "Not connected to your phone",
};

const clockOf = (s: LiveState, now: number): WatchClock => ({
  sec: clockSeconds(s.clock, now),
  since: s.clock && s.clock.runningSince ? now : null,
});

export interface WatchInput {
  /** The session open on the phone, or null with none going. */
  session: null | { id: string; name: string; ride: boolean; view: LiveView; s: LiveState; finishedMinutes: number | null };
  now: number;
}

/** Under the rest: the next set of the same exercise ("Up next: Set 3 of 3"), else the next exercise's name. */
export function restNextText(after: string, rest: { nextName: string; nextLine: string }): string {
  if (!rest.nextName) return "Up next: Finish";
  if (rest.nextName !== after) return "Up next: " + rest.nextName;
  const set = rest.nextLine.split(" · ")[0];
  return "Up next: " + (set.startsWith("Set ") ? set : rest.nextName);
}

/** The screen to send the watch for what the phone shows now. */
export function watchScreen(x: WatchInput): WatchScreen {
  const w = x.session;
  if (!w) return { k: "none", line: watchWords.none };
  if (w.finishedMinutes != null) return { k: "sealed", name: w.name, minutes: w.finishedMinutes, line: watchWords.write };
  if (!w.s.clock && !w.view.liveLayout) return { k: "none", line: watchWords.none };
  const clock = clockOf(w.s, x.now);
  if (w.ride) return { k: "ride", name: w.name, clock };
  const { s } = w;
  if (s.hold && s.hold.id === w.id)
    return { k: "hold", name: w.view.hold ? w.view.hold.name : s.hold.name, label: w.view.hold ? w.view.hold.set : "", startsAt: s.hold.startsAt ?? null, endsAt: s.hold.endsAt, total: s.hold.total, pausedAt: s.hold.pausedAt ?? null, clock };
  if (s.rest && s.rest.id === w.id && w.view.rest)
    return { k: "rest", endsAt: s.rest.endsAt, total: s.rest.total, pausedAt: s.rest.pausedAt ?? null, next: restNextText(s.rest.after, w.view.rest), clock };
  const c = w.view.setCard;
  if (!c) return { k: "none", line: watchWords.none };
  return { k: "set", name: c.name, label: c.label, what: c.logged, button: c.button === "done" || c.button === "start" ? c.button : null, paused: !!s.clock && !s.clock.runningSince, clock };
}

const going = (sc: WatchScreen) => sc.k === "set" || sc.k === "rest" || sc.k === "hold" || sc.k === "ride";
const pausedOn = (sc: WatchScreen) => "clock" in sc && sc.clock.since == null;

/** The watch's menu for a screen (rule 6): Pause or Resume, Skip rest while resting, and Finish. */
export function watchMenu(sc: WatchScreen): { press: WatchPress; label: string }[] {
  if (!going(sc)) return [];
  const out: { press: WatchPress; label: string }[] = [pausedOn(sc) ? { press: "resume", label: watchWords.resume } : { press: "pause", label: watchWords.pause }];
  if (sc.k === "rest" && !pausedOn(sc)) out.push({ press: "skip", label: watchWords.skip });
  out.push({ press: "finish", label: watchWords.finish });
  return out;
}

/** Whether a press from the watch can do anything on this screen; the phone ignores the rest. */
export function watchPressFits(screen: WatchScreen, press: WatchPress): boolean {
  if (press === "plus30") return screen.k === "rest" && !pausedOn(screen);
  if (press === "done" || press === "start") return screen.k === "set" && !screen.paused && screen.button === press;
  return watchMenu(screen).some((m) => m.press === press);
}

/** Whether two screens differ enough to send again: the clock moving on its own doesn't count. */
export function watchChanged(a: WatchScreen | null, b: WatchScreen): boolean {
  if (!a) return true;
  const strip = (x: WatchScreen) => ("clock" in x ? { ...x, clock: { running: x.clock.since != null } } : x);
  return JSON.stringify(strip(a)) !== JSON.stringify(strip(b));
}
