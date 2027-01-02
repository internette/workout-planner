// A weekly series on a workout's page (live-workout spec; calendar spec, Weekly series): when it repeats, and what
// End series takes off the calendar. Shared by the web app and the phone app; each reads and deletes the rows with its
// own database client.

import { isoWeekday } from "../helpers";
import { dayNames } from "../schedule";

/** "Repeats every Monday and Thursday.", from the series' own days (or, with none kept, the session's own day). */
export const seriesRepeats = (days: number[] | null | undefined, ownIso: string) =>
  "Repeats every " + dayNames(days && days.length ? days : [isoWeekday(ownIso)]) + ".";

export const seriesWords = {
  chip: "Weekly series",
  aside: "Ending it takes the repeats still ahead off the calendar.",
  end: "End series",
  title: "End this weekly series?",
  body: "Its repeats still ahead come off the calendar. This one, past ones, and any you’ve started or written about stay.",
  ended: "Weekly series ended. Its repeats still ahead are off the calendar.",
};

/** A session row as End series reads it. */
export interface SeriesRow {
  id: string;
  scheduled_date: string;
  status?: string | null;
  actual_minutes?: number | null;
  done_exercises?: string[] | null;
}

/** Finished: completed, or with a recorded time (sessions finished before Finish marked lifts completed have only it). */
export const rowFinished = (r: SeriesRow) => r.status === "completed" || r.actual_minutes != null;

/** The series' sessions after `afterIso` that End series takes off: from today on, on the series' own weekdays (a
 * session of the same workout put on another day stays), not finished and with nothing ticked. Any of these written
 * about in the Chronicle stay too, which the caller checks against the diary. */
export function seriesRowsToEnd(later: SeriesRow[], afterIso: string, todayIso: string, days: number[]): SeriesRow[] {
  const on = days.length ? days : [isoWeekday(afterIso)];
  return later.filter(
    (r) =>
      r.scheduled_date > afterIso &&
      r.scheduled_date >= todayIso &&
      !rowFinished(r) &&
      !(r.done_exercises || []).length &&
      on.includes(isoWeekday(r.scheduled_date)),
  );
}
