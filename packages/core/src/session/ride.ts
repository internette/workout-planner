// A ride's or run's workout page (live-workout spec, rule 41; calendar spec, rule 7): its figures, marking it done,
// and the Finish sheet filled in from the clock or its plan. Shared by the web's workout page and the phone's.

import { minText, toMinutes } from "../helpers";
import { DEFAULT_ZONE } from "../planDraft";
import type { Entry } from "../types";
import { finishMinutes } from "./finish";

/** "ride" or "run", for its buttons and questions. */
export const rideWordOf = (r: { run?: boolean } | null | undefined) =>
  r && r.run ? "run" : "ride";

const actualMinutes = (av: Entry) =>
  av.actual ? toMinutes(av.actual.hrs, av.actual.mins) : 0;

/** A stat next to its plan, once it's done and what was done differs from it. */
const vsPlan = (actual: string, planned: string, unit: string) =>
  actual && planned && actual !== planned ? "Planned " + planned + unit : "";

export interface RideStat {
  label: string;
  value: string;
  note: string;
}

/** Distance, Duration, Elevation and Effort: as planned, or once it's done as ridden, with the plan beside what
 * differs. */
export function rideStats(av: Entry, done: boolean): RideStat[] {
  const r = av.ride;
  if (!r) return [];
  const a = done && av.actual ? av.actual : null;
  const took = a ? actualMinutes(av) : 0;
  const dist = a && a.dist ? a.dist : r.dist;
  return [
    {
      label: "Distance",
      value: dist ? dist + " mi" : "—",
      note: a ? vsPlan(a.dist, r.dist, " mi") : "",
    },
    {
      label: "Duration",
      value: took ? minText(took) : av.time || "—",
      note:
        took && took !== toMinutes(r.hrs, r.mins) ? "Planned " + av.time : "",
    },
    {
      label: "Elevation",
      value: (a && a.elev) || r.elev ? ((a && a.elev) || r.elev) + " ft" : "—",
      note: a ? vsPlan(a.elev, r.elev, " ft") : "",
    },
    { label: "Effort", value: r.zone || DEFAULT_ZONE, note: "" },
  ];
}

/** Its plan in a line: "14 mi · 1 h · 600 ft climb". */
export const rideFigures = (av: Entry) => {
  const r = av.ride;
  return r
    ? [
        r.dist ? r.dist + " mi" : "",
        av.time,
        r.elev ? r.elev + " ft climb" : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
};

export interface RideFinish {
  hrs: string;
  mins: string;
  dist: string;
  elev: string;
  fromTimer: boolean;
  correcting: boolean;
}

/** The Finish sheet's start: the clock's time (else what was recorded, else the plan's), and the distance and climb
 * recorded, else a distance measured by GPS, else the plan's. */
export function rideFinishStart(
  av: Entry,
  clockSec: number | null,
  gpsMiles?: string,
): RideFinish {
  const r = av.ride;
  const planned = r ? toMinutes(r.hrs, r.mins) : 0;
  const { minutes, fromTimer, correcting } = finishMinutes(
    clockSec,
    actualMinutes(av),
    planned,
  );
  const a = av.actual || { dist: "", elev: "" };
  return {
    hrs: minutes >= 60 ? String(Math.floor(minutes / 60)) : "",
    mins: minutes ? String(minutes % 60) : "",
    dist: a.dist || gpsMiles || (r && r.dist) || "",
    elev: a.elev || (r && r.elev) || "",
    fromTimer: !!fromTimer,
    correcting,
  };
}

/** What was done, for the Finish sheet: Time, Distance and Climb, and the line after it ("14 mi in 1 h."). */
export function rideRecap(f: { dist: string; elev: string }, minutes: number) {
  const stats = [{ value: minText(minutes) || "—", label: "Time" }];
  if (parseFloat(f.dist) > 0)
    stats.push({ value: f.dist + " mi", label: "Distance" });
  if (parseFloat(f.elev) > 0)
    stats.push({ value: f.elev + " ft", label: "Climb" });
  const line = [parseFloat(f.dist) > 0 ? f.dist + " mi" : "", minText(minutes)]
    .filter(Boolean)
    .join(" in ");
  return {
    stats,
    line: line ? line.charAt(0).toUpperCase() + line.slice(1) + "." : "",
  };
}

/** The Finish sheet's note: filled in from the plan unless the clock timed it. */
export const rideFinishNote = (f: {
  fromTimer: boolean;
  correcting: boolean;
}) =>
  f.correcting
    ? "Change what you recorded."
    : f.fromTimer
      ? ""
      : "Filled in from your plan. Change anything that went differently.";

/** The button under its figures: "Mark ride complete", then "Ride completed" (or a run's). */
export const rideDoneLabel = (
  done: boolean,
  r: { run?: boolean } | null | undefined,
) =>
  done
    ? r && r.run
      ? "Run completed"
      : "Ride completed"
    : "Mark " + rideWordOf(r) + " complete";

/** Unmarking it asks first, since what was recorded for it goes too. */
export const unmarkQuestion = (av: Entry) => ({
  title: "Mark this " + rideWordOf(av.ride) + " not done?",
  body:
    actualMinutes(av) > 0
      ? "The distance and time you recorded for it will be cleared."
      : "It goes back to planned.",
  label: "Mark not done",
});
