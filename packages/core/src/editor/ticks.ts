import type { Exercise } from "../types";

// Ticking exercises off in Edit (workout editor spec, rule 41): a session on the calendar, today or a day gone by,
// shows a tick on each exercise. Ticks are part of the edit until Save, so Cancel and Discard leave them as they were.
// Shared by the web and the phone.

/** Only a session on the calendar, today or before, has ticks to give. */
export const canTick = (entryIso: string, todayIso: string) =>
  entryIso <= todayIso;

/** What a screen reader hears: "Row marked done. 2 of 5 done." */
export const tickAnnounce = (
  name: string,
  nowDone: boolean,
  count: number,
  total: number,
) =>
  name +
  (nowDone ? " marked done" : " unmarked") +
  ". " +
  count +
  " of " +
  total +
  " done.";

/** One exercise ticked or unticked in Edit: the names ticked now, and what's announced. */
export function toggleTick(ticked: string[], name: string, total: number) {
  const nowDone = !ticked.includes(name);
  const names = nowDone
    ? ticked.concat([name])
    : ticked.filter((n) => n !== name);
  return { names, announce: tickAnnounce(name, nowDone, names.length, total) };
}

/** What Save keeps of the ticks: only names still in the list, and done once all are ticked (a finished session stays
 * done). Null when the ticks weren't touched, so nothing is saved for them. */
export function ticksToSave(
  ticked: string[] | null,
  list: Exercise[],
  finished: boolean,
) {
  if (!ticked) return null;
  const names = ticked.filter((n) => list.some((e) => e.name === n));
  return {
    names,
    completed: (list.length > 0 && names.length === list.length) || finished,
  };
}
