// Edit for a ride or a run/walk (workout editor spec, rules 30 and 42–45): its plan while it's still open, and what was
// actually ridden or covered. Shared by the web's Edit and the phone's.

import { RIDE_MINUTES } from "../constants";
import { minText, toMinutes } from "../helpers";
import { DEFAULT_ZONE } from "../planDraft";

/** A session's plan can change until it's done or past; a saved workout's always can. */
export const ridePlanOpen = (o: {
  template?: boolean;
  done: boolean;
  past: boolean;
}) => !!o.template || (!o.done && !o.past);

/** Why the plan is shown but not editable. */
export const rideLockNote = (
  done: boolean,
  past: boolean,
  word: "ride" | "run",
) =>
  done
    ? "Done · the plan stays as it was"
    : past
      ? "Past " + word + " · the plan stays as it was"
      : "";

/** How much of the planned distance was covered, in whole percent, or null with nothing entered. */
export const ridePct = (planDist: string, actualDist: string) => {
  const rode = Number(actualDist || 0);
  const plan = Number(planDist || 0);
  return !rode ? null : plan ? Math.round((rode / plan) * 100) : 100;
};

/** The words on "What you actually rode" (or covered): its heading, the figure beside it, the bar, each field's
 * hint and placeholder, and the line under it. */
export function rideActualWords(o: {
  word: "ride" | "run";
  done: boolean;
  plan: { dist: string; elev: string; minutes: number };
  actualDist: string;
}) {
  const pct = ridePct(o.plan.dist, o.actualDist);
  const run = o.word === "run";
  return {
    heading: run ? "What you actually covered" : "What you actually rode",
    pctLabel:
      pct != null ? pct + "% of plan" : o.done ? "Completed" : "Not started",
    barPct: pct == null ? 0 : Math.min(100, pct),
    distHint: o.plan.dist
      ? "Planned " + o.plan.dist + " mi"
      : "No planned distance",
    elevHint: o.plan.elev
      ? "Planned " + o.plan.elev + " ft"
      : "No planned elevation",
    durHint: o.plan.minutes
      ? "Planned " + minText(o.plan.minutes)
      : "No planned duration",
    distPlaceholder: o.plan.dist || "0",
    elevPlaceholder: o.plan.elev || "0",
    note:
      pct == null
        ? run
          ? "Enter how far you went — a partial run still counts."
          : "Enter what you rode — a partial ride still counts."
        : pct >= 100
          ? run
            ? "Full distance covered. Plan met."
            : "Full route ridden. Plan met."
          : pct + "% of the planned distance. The rest stays on the plan.",
    met: pct != null && pct >= 100,
  };
}

/** The plan as Stat rows, when it can't change. */
export const ridePlanStats = (p: {
  dist: string;
  elev: string;
  minutes: number;
  zone?: string;
}) => [
  { label: "Distance", value: p.dist ? p.dist + " mi" : "—" },
  { label: "Duration", value: p.minutes ? minText(p.minutes) : "—" },
  { label: "Elevation", value: p.elev ? p.elev + " ft" : "—" },
  { label: "Target effort", value: p.zone || DEFAULT_ZONE },
];

export interface RideFields {
  dist: string;
  elev: string;
  hrs: string;
  mins: string;
  zone: string;
}

/** What Save sends for a ride: its plan when any of it was changed (a change to the workout, so it asks where), and
 * what was ridden when that was (the session's own, so it doesn't). */
export function rideEdit(o: {
  saved: RideFields;
  /** A run or walk, as picked in "What kind of workout?" or as saved. */
  run: boolean;
  plan: RideFields;
  planEdited: boolean;
  actual: { dist: string; elev: string; hrs: string; mins: string };
  actualEdited: boolean;
  runReady: boolean;
}) {
  return {
    ride: o.planEdited
      ? {
          dist: o.plan.dist,
          elev: o.plan.elev,
          zone: o.plan.zone || o.saved.zone || DEFAULT_ZONE,
          minutes: toMinutes(o.plan.hrs, o.plan.mins),
          ...(o.runReady ? { run: o.run } : {}),
        }
      : null,
    actual: o.actualEdited
      ? {
          dist: o.actual.dist,
          elev: o.actual.elev,
          minutes: toMinutes(o.actual.hrs, o.actual.mins),
        }
      : null,
  };
}

/** A new ride's or run's plan as Save sends it (workout editor spec, rules 1 and 42): its length is the planned
 * duration, or 45 minutes with none. */
export function newRide(o: {
  plan: RideFields;
  run: boolean;
  runReady: boolean;
}) {
  return {
    isRide: true as const,
    durationMinutes: toMinutes(o.plan.hrs, o.plan.mins) || RIDE_MINUTES,
    ride: {
      dist: o.plan.dist,
      elev: o.plan.elev,
      zone: o.plan.zone || DEFAULT_ZONE,
      ...(o.runReady ? { run: o.run } : {}),
    },
  };
}
