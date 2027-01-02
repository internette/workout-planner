// Add a program, on Your programs (docs/specs/programs.md, rule 14): a picker of the person's own programs not running,
// then the built-in ones, each with its days and how they sit with what's running. Picking one opens its Start sheet.
// Shared by the web app and the phone; each draws its own icons from the icon names here.

import { dayAbbr } from "../helpers";
import { runPlace } from "../programs";
import type { Model, Program, ProgramRun } from "../types";
import { metaOf, shownBuiltin, shownOwn, type Shown } from "./program";

/** "Mon", "Mon, Wed, Fri". */
export const dayList = (days: number[]) =>
  days.map((d) => dayAbbr(d)).join(", ");

/** A running program's weekdays on and after `iso` (or its start, if later): each day's workouts, in the block it's at
 * then; every block's, when it has ended by then. */
export function daysThen(p: Program, r: ProgramRun, iso: string) {
  const at = runPlace(
    p.blocks,
    r.start,
    r.startBlock,
    iso > r.start ? iso : r.start,
    r.pushes,
  );
  const map = new Map<number, Program["blocks"][number]["workouts"]>();
  for (const b of at ? [p.blocks[at.block]] : p.blocks)
    for (const w of b.workouts.filter(
      (x) => x.week == null || x.week === (at?.week ?? 1),
    ))
      for (const d of w.days)
        if (!(map.get(d) || []).some((x) => x.name === w.name))
          map.set(d, [...(map.get(d) || []), w]);
  return map;
}

export interface AddRow {
  key: string;
  name: string;
  meta: string;
  days: string;
  icon: string;
  iconColor: string | null;
  /** Next to what's running: the days it shares, or that it fits around it. */
  tag: { label: string; tone: "neutral" | "soft" } | null;
}

export const ADD_SEARCH = "Search programs";

/** The picker, searched by `q`. */
export function addPicker(
  model: Pick<
    Model,
    "programs" | "programRuns" | "builtinPrograms" | "builtinWorkouts"
  >,
  todayIso: string,
  q: string,
) {
  const live = (r: ProgramRun) => !r.ended && r.end >= todayIso;
  const runsOf = (id: string) =>
    (model.programRuns || []).filter((r) => r.programId === id);
  const runningNow = (model.programs || []).flatMap((p) =>
    runsOf(p.id)
      .filter(live)
      .map((r) => ({ p, r })),
  );
  const busyNow = new Set(
    runningNow.flatMap(({ p, r }) => [...daysThen(p, r, todayIso).keys()]),
  );
  const own = (model.programs || []).map(shownOwn);
  const builtins = (model.builtinPrograms || []).map((p) =>
    shownBuiltin(p, model.builtinWorkouts || []),
  );
  const aq = q.trim().toLowerCase();
  const rowOf = (p: Shown): AddRow => {
    const days = [
      ...new Set(p.blocks[0]?.workouts.flatMap((w) => w.days) ?? []),
    ].sort((a, b) => a - b);
    const shared = days.filter((d) => busyNow.has(d));
    return {
      key: p.id,
      name: p.name,
      meta: metaOf(p),
      days: days.length ? dayList(days) : "",
      icon: p.blocks[0]?.workouts[0]?.icon || "h",
      iconColor: p.blocks[0]?.workouts[0]?.iconColor || null,
      tag:
        !runningNow.length || !days.length
          ? null
          : shared.length
            ? { label: "Shares " + dayList(shared), tone: "neutral" }
            : {
                label:
                  runningNow.length === 1
                    ? "Fits around " + runningNow[0].p.name
                    : "Fits around what’s running",
                tone: "soft",
              },
    };
  };
  const hit = (p: Shown) => !aq || p.name.toLowerCase().includes(aq);
  const title = runningNow.length ? "Add a program" : "Start a program";
  return {
    title,
    label: title,
    groups: [
      { label: "Yours", items: own.filter((p) => !runsOf(p.id).some(live)) },
      { label: "Built-in", items: builtins },
    ]
      .map((g) => ({ label: g.label, items: g.items.filter(hit).map(rowOf) }))
      .filter((g) => g.items.length),
    noMatch: aq
      ? "No programs match “" + q.trim() + "”."
      : "Every program you have is running.",
  };
}
