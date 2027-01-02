// Make it a program (docs/specs/programs.md, rule 27): what's left of the calendar's weekly repeats, as the scan shows
// it (its weeks, the workouts to tick in or out), then naming it and choosing what happens to the sessions already
// there. The words and what gets saved, shared by the web app, the phone app and the server route that saves it for
// the phone. No screen code here: icons are named (kind and color), and each app draws them.

import { DOW3, DOWFULL } from "../constants";
import { isoDay, plural, fromIso } from "../helpers";
import { typeIcon } from "../editor/icon";
import { programOfWorkout } from "../programs";
import { dayNames } from "../schedule";
import { scanCalendar, scanKey, type Scan, type ScanSession } from "../scan";
import type { Entry, Model } from "../types";

export interface ScanChoices {
  /** Workouts ticked out, by name. */
  off: string[];
  /** The name typed, or null for the season's. */
  name: string | null;
  /** Each block's name typed, or null for the defaults. */
  blockNames: string[] | null;
  /** Keep them, as this program; or start it fresh from `date`. */
  keep: boolean;
  date: string;
  /** Starting fresh: also end the weekly series the sessions came from. */
  endSeries: boolean;
}

export interface ScanIcon {
  icon: string;
  color: string | null;
}

const weeksLabel = (from: number, weeks: number) => (weeks === 1 ? "Week " + from : "Weeks " + from + "–" + (from + weeks - 1));
/** "Mondays", "Tuesdays and Thursdays". */
export const daysPlural = (days: number[]) => dayNames(days).replace(/day\b/g, "days");

/** The name a program made in this season gets to start with. */
export const seasonName = (iso: string) =>
  ["Winter", "Winter", "Spring", "Spring", "Spring", "Summer", "Summer", "Summer", "Fall", "Fall", "Fall", "Winter"][fromIso(iso).getMonth()] + " routine";

/** Blocks' first names: plain steps up for two or three, numbered past that. A block with nothing in it is a rest. */
export const blockNames = (s: Scan) =>
  s.blocks.map((b, i) => (!b.workouts.length ? "Rest" : s.blocks.length === 1 ? "Block 1" : s.blocks.length <= 3 ? ["Base", "Build", "Peak"][i] : "Block " + (i + 1)));

/** The calendar's sessions as the scan reads them. */
export function scanSessions(model: Model): ScanSession[] {
  return model.entries.map(({ iso, av }) => ({
    id: av.id,
    iso,
    name: av.name,
    series: !!av.series,
    done: av.s === "c",
    inProgram: !!av.program || !!programOfWorkout(model, av.workoutId),
  }));
}

/** Everything the calendar holds that could be a program, or null when nothing repeats (or programs can't be saved
 * yet). `off` ticks workouts out. */
export function scanOf(model: Model, todayIso: string, off: string[] = []) {
  if (!model.programsReady) return null;
  const sessions = scanSessions(model);
  const all = scanCalendar(sessions, todayIso);
  if (!all) return null;
  const out = new Set(off);
  const scan = scanCalendar(sessions, todayIso, new Set(all.names.filter((n) => !out.has(n))));
  return { all, scan };
}

/** The Programs tab's card: "Your calendar has a program in it". `hidden` holds the keys put aside with Not now. */
export function scanCard(model: Model, todayIso: string, hidden: (string | null | undefined)[]) {
  const s = scanOf(model, todayIso);
  if (!s || hidden.includes(scanKey(s.all))) return null;
  const offer = s.all;
  return {
    key: scanKey(offer),
    title: "Your calendar has a program in it",
    body:
      plural(offer.names.length, "workout") +
      (offer.names.length === 1 ? " repeats" : " repeat") +
      " every week through " +
      isoDay(offer.end) +
      ", outside any program. Turn them into one to see where you are, share it, or run it again.",
  };
}

/** Make this a program, on a session's page: only a session in a weekly series that no program put there. */
export const canMakeProgram = (model: Model, av: Entry | null | undefined) =>
  !!model.programsReady && !!av && !!av.series && !av.program && !programOfWorkout(model, av.workoutId);

/** A workout as the scan shows it: from its latest session (the version the program copies). */
export function latestOf(model: Model, all: Scan, name: string): { iso: string; av: Entry } | null {
  const byId: Record<string, { iso: string; av: Entry }> = {};
  model.entries.forEach((e) => (byId[e.av.id] = e));
  const pickFrom = all.series
    .map((id) => byId[id])
    .filter((e) => e && e.av.name === name)
    .sort((a, b) => (a.iso < b.iso ? 1 : -1));
  return pickFrom.find((e) => model.workouts.some((w) => w.id === e.av.workoutId)) || pickFrom[0] || null;
}

const iconOf = (av: Entry | undefined): ScanIcon => ({ icon: av?.icon || typeIcon(av?.ride), color: av?.iconColor || null });

/** What the scan found (rule 27): its weeks in blocks, each with its week strip, what changed from the block before and
 * the workouts new to it, with the ones ticked out and the one-off sessions left out. Null when nothing repeats. */
export function scanFound(model: Model, todayIso: string, choices: Pick<ScanChoices, "off">) {
  const s = scanOf(model, todayIso, choices.off);
  if (!s || !s.scan) return null;
  const { all, scan } = s;
  const off = new Set(choices.off);
  const byId: Record<string, { iso: string; av: Entry }> = {};
  model.entries.forEach((e) => (byId[e.av.id] = e));
  const row = (name: string, days: number[] | null) => {
    const av = latestOf(model, all, name)?.av;
    const meta = av ? (av.ride ? [av.ride.dist ? av.ride.dist + " mi" : "", av.time].filter(Boolean)[0] || "" : plural((model.EXV[av.exKey] || []).length, "exercise")) : "";
    return { name, meta: (days ? daysPlural(days) + " · " : "") + meta, ...iconOf(av), on: !off.has(name) };
  };
  const seen = new Set<string>();
  let before = 0;
  const blocks = scan.blocks.map((b, i) => {
    const from = before + 1;
    before += b.weeks;
    const prev = i > 0 ? scan.blocks[i - 1] : null;
    const fresh = b.workouts.filter((w) => !seen.has(w.name));
    fresh.forEach((w) => seen.add(w.name));
    // From the second block on: what changed from the one before.
    let change = "";
    if (prev) {
      const gone = prev.workouts.filter((w) => !b.workouts.some((x) => x.name === w.name)).map((w) => w.name);
      const moved = b.workouts
        .filter((w) => {
          const p = prev.workouts.find((x) => x.name === w.name);
          return p && p.days.join() !== w.days.join();
        })
        .map((w) => w.name + " on " + daysPlural(w.days));
      const added = b.workouts.filter((w) => !prev.workouts.some((x) => x.name === w.name));
      const seenAdded = added.filter((w) => !fresh.includes(w)).map((w) => w.name + " on " + daysPlural(w.days));
      const parts = [gone.length ? "without " + gone.join(", ") : "", ...moved, ...seenAdded.map((x) => "plus " + x)].filter(Boolean);
      change = !b.workouts.length ? "Nothing repeats these weeks." : "The same" + (parts.length ? ", " + parts.join(", ") : "") + (fresh.length ? ", plus:" : ".");
    }
    return {
      title: weeksLabel(from, b.weeks),
      strip: Array.from({ length: 7 }, (_, d) => {
        const on = b.workouts.filter((w) => w.days.includes(d));
        const e = on.length ? latestOf(model, all, on[0].name) : null;
        return {
          letter: DOW3[d].charAt(0),
          label: DOWFULL[d] + ": " + (on.length ? on.map((w) => w.name).join(", ") : "Rest"),
          icon: e ? iconOf(e.av) : null,
        };
      }),
      change,
      workouts: fresh.map((w) => row(w.name, w.days)),
    };
  });
  const oneOffs = scan.oneOffs.map((id) => byId[id]).filter(Boolean);
  const listed = oneOffs.slice(0, 3).map((e) => e.av.name + " " + isoDay(e.iso));
  return {
    title: plural(scan.weeks, "week") + (scan.blocks.length > 1 ? ", " + plural(scan.blocks.length, "block") : ""),
    meta: scan.weeks ? "This week to " + isoDay(scan.end) + " · " + plural(scan.sessions.length, "session") + " left" : "Nothing ticked",
    bar: scan.blocks.map((b, i) => ({ name: weeksLabel(scan.blocks.slice(0, i).reduce((n, x) => n + x.weeks, 0) + 1, b.weeks), length: b.weeks })),
    blocks,
    leftOut: all.names.filter((n) => off.has(n)).map((n) => row(n, null)),
    oneOffs: oneOffs.length
      ? "Left out: " + plural(oneOffs.length, "one-off session") + " (" + listed.join(", ") + (oneOffs.length > listed.length ? " and " + (oneOffs.length - listed.length) + " more" : "") + ")"
      : "",
    canNext: scan.blocks.some((b) => b.workouts.length > 0),
  };
}

/** Naming it (rule 27): the name to start from, each block's name, and what Keep and Start fresh do. */
export function scanNaming(model: Model, todayIso: string, choices: ScanChoices) {
  const s = scanOf(model, todayIso, choices.off);
  if (!s || !s.scan) return null;
  const { scan } = s;
  const defaults = blockNames(scan);
  const names = choices.blockNames && choices.blockNames.length === scan.blocks.length ? choices.blockNames : defaults;
  const name = choices.name ?? seasonName(scan.start);
  return {
    name,
    blockNames: scan.blocks.length > 1 ? names : [],
    keepNote:
      (scan.sessions.length === 1 ? "The session left becomes" : "The " + scan.sessions.length + " sessions left become") +
      " its run, through " +
      isoDay(scan.end) +
      ": tagged, and any workout ending sooner is added to the weeks it misses. Past ones stay as they are.",
    freshNote: "The sessions left come off, and the program starts from a date you pick. Past ones stay.",
    date: choices.date < todayIso ? todayIso : choices.date,
    canMake: !!name.trim(),
  };
}

/** What Make program saves, but for each workout's copy, which the caller makes from the latest session (`latest`). */
export function scanSave(model: Model, todayIso: string, choices: ScanChoices) {
  const s = scanOf(model, todayIso, choices.off);
  const naming = scanNaming(model, todayIso, choices);
  if (!s || !s.scan || !naming || !naming.canMake) return null;
  const { all, scan } = s;
  const byId: Record<string, { iso: string; av: Entry }> = {};
  model.entries.forEach((e) => (byId[e.av.id] = e));
  const names = choices.blockNames && choices.blockNames.length === scan.blocks.length ? choices.blockNames : blockNames(scan);
  return {
    name: naming.name.trim(),
    blocks: scan.blocks.map((b, i) => ({
      name: (names[i] || "").trim(),
      weeks: b.weeks,
      workouts: b.workouts.map((w) => ({ days: w.days, latest: latestOf(model, all, w.name)!.av })),
    })),
    start: scan.start,
    end: scan.end,
    sessions: scan.sessions.map((id) => ({ id, iso: byId[id].iso, name: byId[id].av.name })),
    taken: model.entries.map((e) => e.av.name + "|" + e.iso),
    seriesWorkouts: Array.from(new Set(scan.sessions.map((id) => byId[id]?.av).filter((av) => av && av.repeat).map((av) => av!.workoutId))),
    keep: choices.keep,
    freshStart: naming.date,
    endSeries: choices.endSeries,
    todayIso,
  };
}

/** What it says once made, on the program's page. */
export const scanDoneText = (name: string, keep: boolean, count: number, end: string, first: string | null, date: string) =>
  keep
    ? "Made “" + name + "” from your calendar: " + plural(count, "session") + " through " + isoDay(end) + (count === 1 ? " is" : " are") + " part of it now."
    : "“" + name + "” begins: " + plural(count, "session") + " on your calendar from " + isoDay(first || date) + ".";

export const scanNothing = {
  title: "No pattern to make a program from",
  body: "Nothing left on your calendar outside a program repeats on the same day week to week.",
  notice: "Pick a week, then use “Save as program” to make it one.",
};
