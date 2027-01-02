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

/** The watch app's id in Connect IQ, written as its manifest has it (apps/garmin/manifest.xml): 32 hex digits, no dashes. Not a secret: it names the app. */
export const WATCH_APP_ID = "3c1167c7f9a94403b4ffb67d2d50a7bd";

/** A value the watch can take in a message: Connect IQ sends strings, whole numbers, true/false and dictionaries. */
export type WatchValue = string | number | boolean;

/**
 * A screen as the message sent to the watch: times are seconds from now, since the watch's clock and the phone's may
 * differ and the watch can't hold the phone's milliseconds, and there are no empty values (rule 4).
 */
export function watchMessage(sc: WatchScreen, now: number): Record<string, WatchValue> {
  const secs = (ms: number) => Math.max(0, Math.ceil(ms / 1000));
  const clock = (c: WatchClock) => ({ sec: c.sec, run: c.since != null });
  switch (sc.k) {
    case "none":
      return { k: "none", line: sc.line };
    case "sealed":
      return { k: "sealed", name: sc.name, min: sc.minutes, line: sc.line };
    case "ride":
      return { k: "ride", name: sc.name, ...clock(sc.clock) };
    case "set":
      return { k: "set", name: sc.name, label: sc.label, what: sc.what, button: sc.button || "", paused: sc.paused, ...clock(sc.clock) };
    case "rest":
      return { k: "rest", left: secs(sc.endsAt - (sc.pausedAt ?? now)), total: sc.total, paused: sc.pausedAt != null, next: sc.next, ...clock(sc.clock) };
    case "hold":
      return { k: "hold", name: sc.name, label: sc.label, lead: sc.startsAt != null ? secs(sc.startsAt - (sc.pausedAt ?? now)) : 0, left: secs(sc.endsAt - (sc.pausedAt ?? now)), total: sc.total, paused: sc.pausedAt != null, ...clock(sc.clock) };
  }
}

/** A press the watch sent, if it's one the watch knows; anything else is ignored. */
export function watchPressOf(message: unknown): WatchPress | null {
  const p = message && typeof message === "object" ? (message as { press?: unknown }).press : message;
  return p === "done" || p === "start" || p === "plus30" || p === "pause" || p === "resume" || p === "skip" || p === "finish" ? p : null;
}
