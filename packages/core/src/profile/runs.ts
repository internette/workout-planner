// Your programs, from the Profile (docs/specs/programs.md, Your programs): every program run, the ones running and the
// ones done, and each run's page with the program as it was when it ran. Shared by the web app and the phone; each
// draws its own icons from the icon names here.

import { DOW3, DOWFULL } from "../constants";
import { dayAbbr, exLine, fromIso, isoDay, minText, plural } from "../helpers";
import { programSnapshot } from "../programSnapshot";
import { runPlace, runWeeks } from "../programs";
import {
  blockWorkouts,
  daysOf,
  programWeeks,
  trainingDays,
  type SharedProgram,
} from "../sharedProgram";
import type { Model, ProgramRun } from "../types";

type RunsModel = Pick<Model, "programs" | "programRuns" | "entries">;
export type RunStatus = "running" | "finished" | "ended" | "lapsed";
export interface KeptRun {
  r: ProgramRun;
  shown: SharedProgram;
}

const DAY = 86400000;
const blockLabel = (b: { name: string }, i: number) =>
  b.name || "Block " + (i + 1);

/** Every run with something kept of its program, and what's said of each. */
export function keptRuns(model: RunsModel, todayIso: string) {
  const programById = new Map((model.programs || []).map((p) => [p.id, p]));
  // The program a run shows: as it was when it started, or (for a run from before that was kept) as it is now.
  const shownOf = (r: ProgramRun): SharedProgram | null => {
    if (r.snapshot) return r.snapshot;
    const p = r.programId ? programById.get(r.programId) : null;
    return p ? programSnapshot(p, { notes: true, by: null }) : null;
  };
  const runs: KeptRun[] = (model.programRuns || []).flatMap((r) => {
    const shown = shownOf(r);
    return shown ? [{ r, shown }] : [];
  });
  const sessionsOf = (runId: string) =>
    model.entries.filter((e) => e.av.program?.runId === runId);
  const doneOf = (runId: string) =>
    sessionsOf(runId).filter((e) => e.av.s === "c").length;
  // Every session it would put on the calendar, from the block it started at.
  const totalOf = (r: ProgramRun, p: SharedProgram) =>
    p.blocks
      .slice(r.startBlock)
      .reduce((n, b) => n + b.weeks * b.days.flat().length, 0);
  const running = (r: ProgramRun) => !r.ended && r.end >= todayIso;
  const endOf = (r: ProgramRun) => (r.ended && r.endedOn ? r.endedOn : r.end);
  const where = (r: ProgramRun, p: SharedProgram) => {
    if (r.start > todayIso) return "Starts " + isoDay(r.start);
    const at = runPlace(p.blocks, r.start, r.startBlock, todayIso, r.pushes);
    if (!at) return "";
    return (
      (p.blocks.length > 1
        ? blockLabel(p.blocks[at.block], at.block) + " · "
        : "") +
      "week " +
      at.week +
      " of " +
      at.weeks
    );
  };
  // Weeks it lasted: to its end, or to the day it was ended early.
  const weeksRun = (r: ProgramRun, p: SharedProgram) => {
    const all = runWeeks(p.blocks, r.startBlock);
    if (!r.ended || !r.endedOn) return all;
    return Math.max(
      0,
      Math.min(
        all,
        Math.ceil(
          (fromIso(r.endedOn).getTime() - fromIso(r.start).getTime() + DAY) /
            DAY /
            7,
        ),
      ),
    );
  };
  // Past its end, a run is complete only if most of it was done (three in four sessions): one left to run out on its
  // own with few sessions done was let go, not completed.
  const completed = (r: ProgramRun, p: SharedProgram) => {
    const total = totalOf(r, p);
    return total > 0 && doneOf(r.id) >= total * 0.75;
  };
  const statusOf = (r: ProgramRun, p: SharedProgram): RunStatus =>
    running(r)
      ? "running"
      : r.ended
        ? "ended"
        : completed(r, p)
          ? "finished"
          : "lapsed";
  // A running one opens its program (where it can be moved or ended), while that program is still there.
  const opensProgram = (r: ProgramRun) =>
    running(r) && r.programId && programById.has(r.programId)
      ? r.programId
      : null;
  return {
    runs,
    programById,
    sessionsOf,
    doneOf,
    totalOf,
    running,
    endOf,
    where,
    weeksRun,
    statusOf,
    opensProgram,
  };
}

export interface RunRow {
  key: string;
  name: string;
  status: string;
  statusTone: "accent" | "muted";
  dates: string;
  icon: string;
  iconColor: string | null;
  done: number;
  total: number;
  pct: number;
  /** The program a running run opens; null opens the run's own page. */
  programId: string | null;
}

export const RUNS_TITLE = "Your programs";
export const RUNS_EMPTY =
  "None run yet. Start one and it shows here, and stays here once it’s done.";

/** Your programs: a summary line, then the ones running and the ones done (newest first). */
export function programRunsPage(model: RunsModel, todayIso: string) {
  const k = keptRuns(model, todayIso);
  const rowOf = ({ r, shown }: KeptRun): RunRow => {
    const status = k.statusOf(r, shown);
    const total = k.totalOf(r, shown);
    const done = k.doneOf(r.id);
    const all = runWeeks(shown.blocks, r.startBlock);
    return {
      key: r.id,
      name: r.name,
      status:
        status === "running"
          ? k.where(r, shown)
          : status === "finished"
            ? "Arc complete"
            : "Left unfinished",
      statusTone: status === "running" ? "accent" : "muted",
      dates:
        isoDay(r.start) +
        " – " +
        isoDay(k.endOf(r)) +
        " · " +
        (status === "ended"
          ? k.weeksRun(r, shown) + " of " + plural(all, "week")
          : plural(all, "week")),
      icon: shown.workouts[0]?.icon || "h",
      iconColor: shown.workouts[0]?.iconColor || null,
      done,
      total,
      pct: total ? Math.round((done / total) * 100) : 0,
      programId: k.opensProgram(r),
    };
  };
  const running = k.runs.filter(({ r }) => k.running(r)).map(rowOf);
  const done = k.runs
    .filter(({ r }) => !k.running(r))
    .sort((a, b) => (k.endOf(a.r) < k.endOf(b.r) ? 1 : -1))
    .map(rowOf);
  const finished = k.runs.filter(
    ({ r, shown }) => k.statusOf(r, shown) === "finished",
  ).length;
  const sessionsDone = k.runs.reduce((n, { r }) => n + k.doneOf(r.id), 0);
  return {
    summary: [
      plural(k.runs.length, "program") + " run",
      finished ? plural(finished, "arc") + " complete" : "",
      plural(sessionsDone, "session") + " done",
    ]
      .filter(Boolean)
      .join(" · "),
    running,
    done,
    empty: !k.runs.length,
    /** The button under what's running: another to run alongside it, or with none running, one to start. */
    addLabel: (model.programRuns || []).some((r) => k.running(r))
      ? "Add a program"
      : "Start a program",
  };
}

export const RUN_GONE_TITLE = "Not in your programs";
export const RUN_GONE_INTRO =
  "This link is to a program someone else ran, or one that’s no longer kept.";
export const RUN_NOTE =
  "As it was when you ran it. Adding it makes a copy you can change and start again.";
/** After Add to my programs, on the copy's page. */
export const runAddedText = (name: string) =>
  "“" + name + "” is in your programs. Change it, or start it from here.";

export interface RunWorkout {
  key: string;
  name: string;
  meta: string;
  icon: string;
  iconColor: string | null;
  lines: string[];
  notes: string;
}

/** A run's page: the program as it ran, read-only, with how it went. Null for a run that isn't kept. */
export function programRunPage(
  model: RunsModel,
  runId: string,
  todayIso: string,
) {
  const k = keptRuns(model, todayIso);
  const page = k.runs.find(({ r }) => r.id === runId);
  if (!page) return null;
  const { r, shown } = page;
  const status = k.statusOf(r, shown);
  const done = k.doneOf(r.id);
  const total = k.totalOf(r, shown);
  let before = 0;
  return {
    runId: r.id,
    // The program as it ran, in the shared format: what its Share link shows.
    shown,
    // Finished, the card under the name says so: the eyebrow keeps to the dates.
    eyebrow:
      (status === "running"
        ? "Running · "
        : status === "finished"
          ? ""
          : "Left unfinished · ") +
      isoDay(r.start) +
      " – " +
      isoDay(k.endOf(r)),
    name: r.name,
    // Finished: its moment, said on its page.
    complete:
      status === "finished"
        ? "“" +
          r.name +
          "” is done: " +
          done +
          " of " +
          total +
          " sessions. Every one of them is in you now."
        : "",
    chips: [
      plural(programWeeks(shown), "week"),
      plural(trainingDays(shown), "day") + " a week",
      done + " of " + total + " done",
    ],
    bar: shown.blocks.map((b, i) => ({
      name: blockLabel(b, i),
      length: b.weeks,
    })),
    note: RUN_NOTE,
    blocks: shown.blocks.map((b, bi) => {
      const from = before + 1;
      before += b.weeks;
      const ixs = blockWorkouts(b);
      return {
        key: String(bi),
        name: blockLabel(b, bi),
        range:
          (b.weeks === 1
            ? "Week " + from
            : "Weeks " + from + "–" + (from + b.weeks - 1)) +
          " · " +
          plural(ixs.length, "workout") +
          ", " +
          plural(b.days.filter((d) => d.length).length, "day") +
          " a week",
        strip: Array.from({ length: 7 }, (_, d) => {
          const w = b.days[d].length ? shown.workouts[b.days[d][0]] : null;
          return {
            day: DOWFULL[d],
            letter: DOW3[d].charAt(0),
            label:
              DOWFULL[d] +
              ": " +
              (b.days[d].length
                ? b.days[d].map((ix) => shown.workouts[ix].name).join(", ")
                : "Rest"),
            icon: w ? w.icon : null,
            iconColor: w ? w.iconColor || null : null,
          };
        }),
        workouts: ixs.map((ix): RunWorkout => {
          const w = shown.workouts[ix];
          return {
            key: bi + ":" + ix,
            name: w.name,
            meta: [
              daysOf(b, ix)
                .map((d) => dayAbbr(d))
                .join(", "),
              w.kind === "ride" ? "" : plural(w.exercises.length, "exercise"),
              "~" + minText(w.minutes),
            ]
              .filter(Boolean)
              .join(" · "),
            icon: w.icon,
            iconColor: w.iconColor || null,
            lines:
              w.kind === "ride"
                ? [
                    [
                      w.ride?.dist ? w.ride.dist + " mi" : "",
                      w.ride?.zone || "",
                    ]
                      .filter(Boolean)
                      .join(" · "),
                  ]
                : w.exercises.map((e) => e.name + " — " + exLine(e, true)),
            notes: w.notes,
          };
        }),
      };
    }),
  };
}
