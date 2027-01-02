// What the phone app brings in from a watch through Health Connect (phone-app spec, rules 67–70): heart rate and
// calories for a finished workout, and a run, walk or ride the watch recorded, offered for the day's planned Run/Walk
// or Cycling session. Only reads: nothing is written back. The phone reads Health Connect and passes the records in
// here; these rules don't know where they came from.

import { isoOf, minText } from "../helpers";
import type { Entry, NewWorkout, WorkoutSummary } from "../types";
import { completionCols, numOrNull } from "../plan/convert";
import { DEFAULT_ZONE } from "../planDraft";

export type WatchKind = "run" | "walk" | "ride" | "strength" | "other";

/** A workout the watch recorded, as read from Health Connect. Times are milliseconds since 1970. */
export interface WatchWorkout {
  id: string;
  kind: WatchKind;
  start: number;
  end: number;
  miles: number | null;
  climbFt: number | null;
}

export interface HeartSample {
  t: number;
  bpm: number;
}

/** Saved with a session (plan_entries.watch): what the watch measured, and which watch workout it came from. */
export interface WatchStats {
  avgHr: number | null;
  maxHr: number | null;
  cal: number | null;
  /** The watch workout it was taken from, so it isn't offered again; none when it was read by time alone. */
  from?: string;
  /** When it started and ended, for the card's line. */
  start: number;
  end: number;
}

/** The heart rate during a stretch of time: its average and highest, whole beats a minute. */
export function heartStats(samples: HeartSample[], start: number, end: number): { avg: number; max: number } | null {
  const inside = samples.filter((s) => s.t >= start && s.t <= end && s.bpm > 0);
  if (!inside.length) return null;
  const sum = inside.reduce((a, s) => a + s.bpm, 0);
  return { avg: Math.round(sum / inside.length), max: Math.max(...inside.map((s) => s.bpm)) };
}

/** What to save with a session, or null when the watch has nothing for that time. */
export function watchStatsOf(samples: HeartSample[], calories: number | null, start: number, end: number, from?: string): WatchStats | null {
  const h = heartStats(samples, start, end);
  const cal = calories != null && calories > 0 ? Math.round(calories) : null;
  if (!h && cal == null) return null;
  return { avgHr: h ? h.avg : null, maxHr: h ? h.max : null, cal, ...(from ? { from } : {}), start, end };
}

/** A saved watch entry read back from the database, or null when it isn't one. */
export function watchFrom(v: unknown): WatchStats | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const num = (x: unknown) => (typeof x === "number" && isFinite(x) ? x : null);
  const start = num(o.start);
  const end = num(o.end);
  if (start == null || end == null) return null;
  return { avgHr: num(o.avgHr), maxHr: num(o.maxHr), cal: num(o.cal), ...(typeof o.from === "string" ? { from: o.from } : {}), start, end };
}

/** "6:02 PM" */
export const clockText = (ms: number) => {
  const d = new Date(ms);
  const h = d.getHours();
  return (h % 12 || 12) + ":" + String(d.getMinutes()).padStart(2, "0") + " " + (h < 12 ? "AM" : "PM");
};

/** "6:02 to 6:50 PM", with AM or PM once when both are the same. */
export const spanText = (start: number, end: number) => {
  const a = clockText(start);
  const b = clockText(end);
  return (a.slice(-2) === b.slice(-2) ? a.slice(0, -3) : a) + " to " + b;
};

export interface WatchStat {
  value: string;
  unit: string;
  label: string;
}

/** The finished workout's "From your watch" card: heart rate and calories, and when. */
export function watchCard(w: WatchStats | null | undefined): { title: string; stats: WatchStat[]; line: string } | null {
  if (!w) return null;
  const stats: WatchStat[] = [];
  if (w.avgHr != null) stats.push({ value: String(w.avgHr), unit: "bpm", label: "Average heart rate" });
  if (w.maxHr != null) stats.push({ value: String(w.maxHr), unit: "bpm", label: "Highest" });
  if (w.cal != null) stats.push({ value: String(w.cal), unit: "cal", label: "Calories" });
  if (!stats.length) return null;
  return { title: "From your watch", stats, line: spanText(w.start, w.end) + ", through Health Connect" };
}

/** Whether a watch workout is the kind a session plans: a run or walk for a Run/Walk session, a ride for Cycling. */
export const kindFits = (av: Entry, kind: WatchKind) =>
  !!av.ride && (av.ride.run ? kind === "run" || kind === "walk" : kind === "ride");

const planMinutes = (av: Entry) => (av.ride ? (Number(av.ride.hrs) || 0) * 60 + (Number(av.ride.mins) || 0) : 0);
const minutesOf = (w: WatchWorkout) => Math.max(1, Math.round((w.end - w.start) / 60000));

/**
 * The watch workout to offer for a planned Run/Walk or Cycling session on `iso`: one that day of the right kind that
 * isn't already used by a session or put aside with Not this one, the nearest to the plan's length. None once the
 * session is done.
 */
export function watchMatch(av: Entry, iso: string, workouts: WatchWorkout[], taken: string[]): WatchWorkout | null {
  if (!av.ride || av.s === "c" || av.actual) return null;
  const want = planMinutes(av);
  const fits = workouts.filter((w) => isoOf(new Date(w.start)) === iso && kindFits(av, w.kind) && !taken.includes(w.id));
  if (!fits.length) return null;
  return fits.slice().sort((a, b) => Math.abs(minutesOf(a) - want) - Math.abs(minutesOf(b) - want) || a.start - b.start)[0];
}

/** A watch workout as a ride's or run's done figures, as the Finish sheet saves them. */
export const watchActual = (w: WatchWorkout) => ({
  dist: w.miles != null ? String(Math.round(w.miles * 10) / 10) : "",
  elev: w.climbFt != null ? String(Math.round(w.climbFt)) : "",
  minutes: minutesOf(w),
});

const nounOf = (k: WatchKind) => (k === "ride" ? "ride" : k === "walk" ? "walk" : k === "run" ? "run" : "workout");

/** When, in words: "this morning, 7:12 AM", "this evening, 6:02 PM", or "Dec 31, 7:12 AM" on another day. */
export function whenText(ms: number, todayIso: string): string {
  const d = new Date(ms);
  const h = d.getHours();
  const part = h < 12 ? "this morning" : h < 17 ? "this afternoon" : "this evening";
  const day = isoOf(d) === todayIso ? part : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return day + ", " + clockText(ms);
}

/** The offer on a planned run's or ride's page: "Your watch recorded a run", its figures, Use it or Not this one. */
export function watchOffer(av: Entry, w: WatchWorkout, hr: { avg: number } | null, todayIso: string) {
  const noun = nounOf(w.kind);
  const a = watchActual(w);
  const stats: WatchStat[] = [];
  if (a.dist) stats.push({ value: a.dist, unit: "mi", label: "Distance" });
  stats.push({ value: minText(a.minutes), unit: "", label: "Time" });
  if (hr) stats.push({ value: String(hr.avg), unit: "bpm", label: "Avg heart rate" });
  else if (a.elev) stats.push({ value: a.elev, unit: "ft", label: "Climb" });
  const word = av.ride && av.ride.run ? "run" : "ride";
  return {
    title: "Your watch recorded a " + noun,
    stats,
    line: whenText(w.start, todayIso),
    use: "Use it for this " + word,
    skip: "Not this one",
    done: "Marked done from your watch: " + [a.dist ? a.dist + " mi" : "", minText(a.minutes)].filter(Boolean).join(", ") + ".",
  };
}

/** Runs, walks and rides the watch recorded on `iso` that no session took: "Walk · 1.1 mi, 24 min". */
export function watchOthers(iso: string, workouts: WatchWorkout[], taken: string[]) {
  return workouts
    .filter((w) => isoOf(new Date(w.start)) === iso && (w.kind === "run" || w.kind === "walk" || w.kind === "ride") && !taken.includes(w.id))
    .sort((a, b) => a.start - b.start)
    .map((w) => {
      const a = watchActual(w);
      const noun = nounOf(w.kind);
      return {
        id: w.id,
        title: noun[0].toUpperCase() + noun.slice(1) + " · " + [a.dist ? a.dist + " mi" : "", minText(a.minutes)].filter(Boolean).join(", "),
        meta: clockText(w.start) + ", not in your plan",
      };
    });
}

/** The saved workout a watch run, walk or ride goes on the calendar as (rule 70): "Run", "Walk" or "Ride". */
export const watchWorkoutName = (kind: WatchKind) => (kind === "ride" ? "Ride" : kind === "walk" ? "Walk" : "Run");

/**
 * + Add on Also on your watch today: the saved workout of that name and kind to use, so adding another watch walk
 * doesn't fill the Spellbook with "Walk 2", "Walk 3". Null when there's none yet and one is to be made.
 */
export function watchWorkoutFor(kind: WatchKind, workouts: WorkoutSummary[]): string | null {
  const name = watchWorkoutName(kind).toLowerCase();
  const run = kind !== "ride";
  const w = workouts.find((x) => x.kind === "ride" && x.name.trim().toLowerCase() === name && !!(x.ride && x.ride.run) === run);
  return w ? w.id : null;
}

/** The saved workout to make the first time: a Run/Walk or Cycling workout with the watch workout's figures as its plan. */
export function watchNewWorkout(w: WatchWorkout, iso: string, runReady: boolean): NewWorkout {
  const a = watchActual(w);
  return {
    name: watchWorkoutName(w.kind),
    isRide: true,
    durationMinutes: a.minutes,
    ride: { dist: a.dist, elev: a.elev, zone: DEFAULT_ZONE, ...(runReady ? { run: w.kind !== "ride" } : {}) },
    icon: null,
    iconColor: null,
    exercises: [],
    dates: [iso],
    repeatDays: [],
    notes: "",
  };
}

/** The session's row: on `iso`, done, with the watch workout's distance, time and climb, as the Finish sheet saves them. */
export function watchSessionRow(workoutId: string, iso: string, w: WatchWorkout) {
  const a = watchActual(w);
  return {
    workout_id: workoutId,
    scheduled_date: iso,
    ...completionCols(true),
    actual_minutes: a.minutes,
    actual_distance_miles: numOrNull(a.dist),
    actual_elevation_ft: numOrNull(a.elev),
  };
}

/** What + Add says once the session is on the plan. */
export const watchAddedText = (w: WatchWorkout) => watchWorkoutName(w.kind) + " added to today, done.";

/**
 * The stretch of time a lifting workout took, for its heart rate: a strength or other workout the watch recorded
 * that overlaps it, else the recorded minutes up to when it was finished.
 */
export function workoutWindow(finishedAt: number, minutes: number, workouts: WatchWorkout[]): { start: number; end: number; from?: string } {
  const start = finishedAt - Math.max(1, minutes) * 60000;
  const over = workouts.find((w) => (w.kind === "strength" || w.kind === "other") && w.start < finishedAt && w.end > start);
  return over ? { start: over.start, end: over.end, from: over.id } : { start, end: finishedAt };
}

/** Watch workouts already used by a session, from the plan's saved watch entries. */
export const takenIds = (entries: { av: Entry }[]) => entries.map((e) => (e.av.watch && e.av.watch.from) || "").filter(Boolean);

/** Health Connect's exercise types (ExerciseSessionRecord.exerciseType) as the kinds Moonshot knows. */
export function kindOfExercise(type: number): WatchKind {
  if (type === 56 || type === 57) return "run"; // running, on a treadmill too
  if (type === 79 || type === 37) return "walk"; // walking, hiking
  if (type === 8 || type === 9) return "ride"; // biking, stationary too
  if (type === 70 || type === 81 || type === 13 || type === 36) return "strength"; // strength, weightlifting, calisthenics, HIIT
  return "other";
}

/** What to save from Health Connect's totals for a stretch of time (its average and highest heart rate, calories). */
export function watchStatsFromTotals(t: { avg?: number | null; max?: number | null; cal?: number | null }, start: number, end: number, from?: string): WatchStats | null {
  const ok = (n: number | null | undefined) => (n != null && isFinite(n) && n > 0 ? Math.round(n) : null);
  const avgHr = ok(t.avg);
  const maxHr = ok(t.max);
  const cal = ok(t.cal);
  if (avgHr == null && cal == null) return null;
  return { avgHr, maxHr, cal, ...(from ? { from } : {}), start, end };
}

/** Settings' Watch and health card (rule 67). */
export const healthWords = {
  title: "Watch and health",
  name: "Health Connect",
  about: "Bring in what your watch records through Garmin Connect. Moonshot only reads it, and never changes anything there.",
  connect: "Connect Health Connect",
  connecting: "Connecting…",
  disconnect: "Disconnect",
  garmin: "In Garmin Connect, turn on Health Connect under Settings, Connected apps, so your watch shares with it.",
  missing: "Health Connect isn’t on this phone. Install it from the Play Store, then come back.",
  update: "Health Connect needs an update from the Play Store first.",
  declined: "Moonshot wasn’t allowed to read anything. Try again, and allow workouts, heart rate, calories and distance.",
  connected: (lastRead: number | null, now: number) => {
    if (lastRead == null) return "Connected. Nothing read yet.";
    const min = Math.round((now - lastRead) / 60000);
    return "Connected. Last read " + (min < 1 ? "just now" : min === 1 ? "a minute ago" : min < 60 ? min + " minutes ago" : clockText(lastRead)) + ".";
  },
};
