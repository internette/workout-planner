import { readFileSync } from "fs";
import { join } from "path";
import type { Exercise } from "../types";
import { doneSetLive, endRest, liveView, sessionFrom, toggleClock, type LiveState } from "../session/live";
import { WATCH_APP_ID, restNextText, watchChanged, watchMenu, watchMessage, watchPressOf, watchPressFits, watchScreen, watchWords, type WatchScreen } from "./screen";

// docs/specs/watch-app.md: what the fenix 7 shows while a workout runs on the phone.

const ex = (name: string, sets = "3 × 8", weight = "40 lb", rest = "60 sec"): Exercise => ({ name, sets, weight, rest, i: "h", areas: [] }) as Exercise;
const list = [ex("Goblet Squat"), ex("Lunge", "2 × 10", "20 lb", "30 sec")];
const T = 1_000_000;
const screen = (s: LiveState, now = T, finishedMinutes: number | null = null) =>
  watchScreen({ session: { id: "p1", name: "Legs and Glutes", ride: false, view: liveView({ id: "p1", list, s, finished: finishedMinutes != null, now }), s, finishedMinutes }, now });
const started = () => toggleClock(sessionFrom(list, [], {}), T).s;

describe("the watch's screens", () => {
  it("says to start on the phone with nothing going (rule 1)", () => {
    expect(watchScreen({ session: null, now: T })).toEqual({ k: "none", line: "Start a workout on your phone" });
    expect(screen(sessionFrom(list, [], {})).k).toBe("none");
  });

  it("shows the set card's exercise, set and weight, with Done set on START (rules 2 and 3)", () => {
    expect(screen(started(), T + 5000)).toEqual({ k: "set", name: "Goblet Squat", label: "Set 1 of 3", what: "40 lb × 8", button: "done", paused: false, clock: { sec: 5, since: T + 5000 } });
  });

  it("shows the rest with its end time, so the watch counts down itself (rule 4)", () => {
    const s = doneSetLive(started(), "p1", list, "Goblet Squat", T + 10_000, false, true)!.s;
    const r = screen(s, T + 12_000) as Extract<WatchScreen, { k: "rest" }>;
    expect(r).toMatchObject({ k: "rest", endsAt: T + 70_000, total: 60, pausedAt: null, next: "Up next: Set 2 of 3" });
  });

  it("names the next exercise, or Finish, under the last set's rest (rule 4)", () => {
    expect(restNextText("Goblet Squat", { nextName: "Lunge", nextLine: "Set 1 of 2 · 20 lb" })).toBe("Up next: Lunge");
    expect(restNextText("Lunge", { nextName: "", nextLine: "" })).toBe("Up next: Finish");
    expect(restNextText("Lunge", { nextName: "Lunge", nextLine: "Set 2 of 2 · 20 lb" })).toBe("Up next: Set 2 of 2");
  });

  it("shows paused, and its buttons do nothing, while the phone's clock is paused (rule 6)", () => {
    const paused = toggleClock(started(), T + 3000).s;
    const sc = screen(paused, T + 9000);
    expect(sc).toMatchObject({ k: "set", paused: true, clock: { sec: 3, since: null } });
    expect(watchPressFits(sc, "done")).toBe(false);
    expect(watchWords.paused).toBe("Paused on your phone");
  });

  it("says Workout sealed with the minutes once finished (rule 7)", () => {
    expect(screen(started(), T, 48)).toEqual({ k: "sealed", name: "Legs and Glutes", minutes: 48, line: "Write about it on your phone" });
  });

  it("shows only the clock for a ride or run (rule 8)", () => {
    const s = started();
    expect(watchScreen({ session: { id: "p1", name: "Easy Run", ride: true, view: liveView({ id: "p1", list: [], s, finished: false, now: T }), s, finishedMinutes: null }, now: T })).toEqual({ k: "ride", name: "Easy Run", clock: { sec: 0, since: T } });
  });
});

describe("the watch's buttons", () => {
  it("START is Done set on a set, UP is +30 sec on a running rest (rules 3 and 4)", () => {
    const set = screen(started());
    expect(watchPressFits(set, "done")).toBe(true);
    expect(watchPressFits(set, "plus30")).toBe(false);
    const rest = screen(doneSetLive(started(), "p1", list, "Goblet Squat", T, false, true)!.s);
    expect(watchPressFits(rest, "plus30")).toBe(true);
    expect(watchPressFits(rest, "done")).toBe(false);
  });
});

describe("the watch's menu", () => {
  it("offers Pause and Finish on a set, and Skip rest while resting (rule 6)", () => {
    expect(watchMenu(screen(started())).map((m) => m.label)).toEqual(["Pause workout", "Finish workout"]);
    const rest = screen(doneSetLive(started(), "p1", list, "Goblet Squat", T, false, true)!.s);
    expect(watchMenu(rest).map((m) => m.label)).toEqual(["Pause workout", "Skip rest", "Finish workout"]);
    expect(watchPressFits(rest, "skip")).toBe(true);
  });

  it("offers Resume once paused, and nothing before a workout or once it's sealed (rules 1, 6 and 7)", () => {
    const paused = screen(toggleClock(started(), T + 3000).s, T + 4000);
    expect(watchMenu(paused).map((m) => m.press)).toEqual(["resume", "finish"]);
    expect(watchPressFits(paused, "pause")).toBe(false);
    expect(watchMenu(watchScreen({ session: null, now: T }))).toEqual([]);
    expect(watchMenu(screen(started(), T, 48))).toEqual([]);
    expect(watchWords.finishAsk).toBe("Finish workout?");
  });
});

describe("sending screens", () => {
  it("sends again only when something changes, not as the clock ticks (rule 4)", () => {
    const s = started();
    expect(watchChanged(null, screen(s))).toBe(true);
    expect(watchChanged(screen(s, T), screen(s, T + 7000))).toBe(false);
    const rest = doneSetLive(s, "p1", list, "Goblet Squat", T, false, true)!.s;
    expect(watchChanged(screen(s), screen(rest))).toBe(true);
    expect(watchChanged(screen(rest), screen(endRest(rest, list).s))).toBe(true);
  });
});

describe("the message to the watch", () => {
  it("sends times as seconds from now, with nothing empty (rule 4)", () => {
    const s = doneSetLive(started(), "p1", list, "Goblet Squat", T + 10_000, false, true)!.s;
    expect(watchMessage(screen(s, T + 12_000), T + 12_000)).toEqual({ k: "rest", left: 58, total: 60, paused: false, next: "Up next: Set 2 of 3", sec: 12, run: true });
    expect(watchMessage(screen(started(), T + 5000), T + 5000)).toEqual({ k: "set", name: "Goblet Squat", label: "Set 1 of 3", what: "40 lb × 8", button: "done", paused: false, sec: 5, run: true });
    expect(watchMessage(watchScreen({ session: null, now: T }), T)).toEqual({ k: "none", line: "Start a workout on your phone" });
  });

  it("keeps a paused rest's time where it stopped (rule 6)", () => {
    const s = toggleClock(doneSetLive(started(), "p1", list, "Goblet Squat", T, false, true)!.s, T + 20_000).s;
    expect(watchMessage(screen(s, T + 50_000), T + 50_000)).toMatchObject({ k: "rest", left: 40, paused: true, run: false });
  });

  it("takes only the presses the watch knows", () => {
    expect(watchPressOf({ press: "done" })).toBe("done");
    expect(watchPressOf("skip")).toBe("skip");
    expect(watchPressOf({ press: "delete" })).toBeNull();
    expect(watchPressOf(null)).toBeNull();
  });
});

describe("the watch app's id", () => {
  it("is the id in the watch app's manifest, so the phone finds the app", () => {
    const manifest = readFileSync(join(__dirname, "../../../../apps/garmin/manifest.xml"), "utf8");
    expect(manifest).toContain(`<iq:application id="${WATCH_APP_ID}"`);
    expect(WATCH_APP_ID).toMatch(/^[0-9a-f]{32}$/);
  });
});
