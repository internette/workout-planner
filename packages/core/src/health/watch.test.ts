import { healthWords, heartStats, kindOfExercise, watchStatsFromTotals, spanText, takenIds, watchActual, watchCard, watchFrom, watchMatch, watchOffer, watchOthers, watchStatsOf, whenText, workoutWindow, watchWorkoutName, watchWorkoutFor, watchNewWorkout, watchSessionRow, watchAddedText, type WatchWorkout } from "./watch";
import type { Entry, WorkoutSummary } from "../types";

// Phone-app spec, rules 67–70: what a watch adds through Health Connect, read only.

const at = (h: number, m = 0, day = 1) => new Date(2027, 0, day, h, m).getTime();
const run = (p: Partial<Entry> = {}): Entry =>
  ({ id: "e1", workoutId: "w1", name: "Easy Run", exKey: "k", s: "t", time: "30 min", icon: null, iconColor: null, areas: [], repeat: false, actual: null, notes: "", warmup: false, stretch: false, yoga: false, ride: { dist: "3", elev: "", hrs: "0", mins: "30", zone: "", run: true }, ...p }) as Entry;
const ww = (p: Partial<WatchWorkout>): WatchWorkout => ({ id: "x", kind: "run", start: at(7, 12), end: at(7, 43), miles: 3.24, climbFt: 41.6, ...p });

describe("watch stats for a workout", () => {
  it("averages the heart rate inside the workout's time only", () => {
    const s = [{ t: at(5, 59), bpm: 60 }, { t: at(6, 5), bpm: 120 }, { t: at(6, 30), bpm: 162 }, { t: at(6, 40), bpm: 101 }, { t: at(7), bpm: 70 }];
    expect(heartStats(s, at(6, 2), at(6, 50))).toEqual({ avg: 128, max: 162 });
    expect(heartStats(s, at(9), at(10))).toBeNull();
  });

  it("saves heart rate and calories, or nothing when the watch has neither", () => {
    expect(watchStatsOf([{ t: at(6, 10), bpm: 130 }], 311.6, at(6, 2), at(6, 50), "s1")).toEqual({ avgHr: 130, maxHr: 130, cal: 312, from: "s1", start: at(6, 2), end: at(6, 50) });
    expect(watchStatsOf([], null, at(6), at(7))).toBeNull();
    expect(watchStatsOf([], 0, at(6), at(7))).toBeNull();
  });

  it("reads a saved entry back, and ignores anything else", () => {
    expect(watchFrom({ avgHr: 128, maxHr: 162, cal: 312, start: 1, end: 2, from: "s1" })).toEqual({ avgHr: 128, maxHr: 162, cal: 312, from: "s1", start: 1, end: 2 });
    expect(watchFrom({ avgHr: 128 })).toBeNull();
    expect(watchFrom(null)).toBeNull();
  });

  it("shows From your watch with what it has, and when", () => {
    expect(spanText(at(18, 2), at(18, 50))).toBe("6:02 to 6:50 PM");
    expect(spanText(at(11, 40), at(12, 20))).toBe("11:40 AM to 12:20 PM");
    expect(watchCard({ avgHr: 128, maxHr: 162, cal: null, start: at(18, 2), end: at(18, 50) })).toEqual({
      title: "From your watch",
      stats: [
        { value: "128", unit: "bpm", label: "Average heart rate" },
        { value: "162", unit: "bpm", label: "Highest" },
      ],
      line: "6:02 to 6:50 PM, through Health Connect",
    });
    expect(watchCard(null)).toBeNull();
  });

  it("times a lifting workout by the watch's own session when one overlaps, else by its recorded minutes", () => {
    const lift = ww({ id: "s1", kind: "strength", start: at(18), end: at(18, 48) });
    expect(workoutWindow(at(18, 50), 45, [lift])).toEqual({ start: at(18), end: at(18, 48), from: "s1" });
    expect(workoutWindow(at(18, 50), 45, [])).toEqual({ start: at(18, 5), end: at(18, 50) });
  });
});

describe("a run or ride the watch recorded", () => {
  it("offers a watch run of the right kind that day, nearest the plan's length, once", () => {
    const short = ww({ id: "a", end: at(7, 22) });
    const near = ww({ id: "b", start: at(17), end: at(17, 31) });
    const ride = ww({ id: "c", kind: "ride" });
    const other = ww({ id: "d", start: at(7, 12, 2), end: at(7, 43, 2) });
    expect(watchMatch(run(), "2027-01-01", [short, near, ride, other], [])?.id).toBe("b");
    expect(watchMatch(run(), "2027-01-01", [short, near], ["b"])?.id).toBe("a");
    expect(watchMatch(run({ ride: { dist: "14", elev: "", hrs: "1", mins: "0", zone: "" } as Entry["ride"] }), "2027-01-01", [short, ride], [])?.id).toBe("c");
    expect(watchMatch(run({ s: "c" }), "2027-01-01", [near], [])).toBeNull();
  });

  it("words the offer and fills in the figures as the Finish sheet saves them", () => {
    expect(watchActual(ww({}))).toEqual({ dist: "3.2", elev: "42", minutes: 31 });
    const o = watchOffer(run(), ww({}), { avg: 141 }, "2027-01-01");
    expect(o.title).toBe("Your watch recorded a run");
    expect(o.stats.map((s) => s.label)).toEqual(["Distance", "Time", "Avg heart rate"]);
    expect(o.line).toBe("this morning, 7:12 AM");
    expect(o.use).toBe("Use it for this run");
    expect(whenText(at(18, 2, 31 + 0), "2027-01-02")).toMatch(/, 6:02 PM$/);
  });

  it("lists the day's other runs, walks and rides that no session took", () => {
    const walk = ww({ id: "w", kind: "walk", start: at(12, 40), end: at(13, 4), miles: 1.1 });
    const lift = ww({ id: "l", kind: "strength" });
    expect(watchOthers("2027-01-01", [walk, lift, ww({ id: "b" })], ["b"])).toEqual([{ id: "w", title: "Walk · 1.1 mi, 24 min", meta: "12:40 PM, not in your plan" }]);
  });

  it("knows which watch workouts sessions already used", () => {
    expect(takenIds([{ av: run({ watch: { avgHr: 1, maxHr: 1, cal: null, start: 0, end: 1, from: "b" } }) }, { av: run() }])).toEqual(["b"]);
  });
});

describe("reading Health Connect", () => {
  it("sorts Health Connect's exercise types into runs, walks, rides and strength", () => {
    expect([56, 57, 79, 37, 8, 9, 70, 81, 0].map(kindOfExercise)).toEqual(["run", "run", "walk", "walk", "ride", "ride", "strength", "strength", "other"]);
  });

  it("saves the totals it has, rounded, or nothing", () => {
    expect(watchStatsFromTotals({ avg: 127.6, max: 162, cal: 311.6 }, 1, 2, "s")).toEqual({ avgHr: 128, maxHr: 162, cal: 312, from: "s", start: 1, end: 2 });
    expect(watchStatsFromTotals({ avg: 0, max: 0, cal: 0 }, 1, 2)).toBeNull();
  });

  it("says when it last read", () => {
    const now = at(18);
    expect(healthWords.connected(null, now)).toBe("Connected. Nothing read yet.");
    expect(healthWords.connected(now - 2 * 60000, now)).toBe("Connected. Last read 2 minutes ago.");
    expect(healthWords.connected(at(9, 5), now)).toBe("Connected. Last read 9:05 AM.");
  });
});

describe("+ Add from the watch", () => {
  const saved = (p: Partial<WorkoutSummary>): WorkoutSummary =>
    ({ id: "s", name: "Walk", kind: "ride", time: "", minutes: 30, areas: [], icon: null, iconColor: null, exercises: [], notes: "", warmup: false, stretch: false, yoga: false, ride: { dist: "", elev: "", zone: "Endurance", run: true }, ...p }) as WorkoutSummary;

  it("names the session by what the watch recorded", () => {
    expect([watchWorkoutName("run"), watchWorkoutName("walk"), watchWorkoutName("ride")]).toEqual(["Run", "Walk", "Ride"]);
  });

  it("reuses a saved workout of the same name and kind", () => {
    expect(watchWorkoutFor("walk", [saved({ id: "a", name: " walk " })])).toBe("a");
    expect(watchWorkoutFor("walk", [saved({ id: "b", kind: "lift", ride: undefined })])).toBeNull();
    expect(watchWorkoutFor("ride", [saved({ id: "c", name: "Ride" })])).toBeNull();
    expect(watchWorkoutFor("ride", [saved({ id: "d", name: "Ride", ride: { dist: "", elev: "", zone: "Endurance" } })])).toBe("d");
  });

  it("makes a Run/Walk or Cycling workout with the watch's figures the first time", () => {
    const w = ww({ kind: "walk", miles: 1.14, climbFt: null, start: at(12, 40), end: at(13, 4) });
    expect(watchNewWorkout(w, "2027-01-01", true)).toMatchObject({ name: "Walk", isRide: true, durationMinutes: 24, ride: { dist: "1.1", elev: "", run: true }, exercises: [], dates: ["2027-01-01"], repeatDays: [] });
    expect(watchNewWorkout(ww({ kind: "ride" }), "2027-01-01", false).ride).not.toHaveProperty("run");
  });

  it("saves the session done with its distance, time and climb", () => {
    expect(watchSessionRow("s", "2027-01-01", ww({}))).toMatchObject({ workout_id: "s", scheduled_date: "2027-01-01", status: "completed", actual_minutes: 31, actual_distance_miles: 3.2, actual_elevation_ft: 42 });
    expect(watchAddedText(ww({ kind: "walk" }))).toBe("Walk added to today, done.");
  });
});
