import { longDay, shortDay } from "../helpers";

// Moving a workout from its page (calendar spec, rule 23): before it starts, its date line is a chip that moves it to
// another day without opening the editor. Shared by the web's page and the phone's.

const dateOf = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};

/** Whether the date line moves the workout: not finished, its clock not started, nothing done yet. */
export const canMoveDay = (o: { finished: boolean; clockStarted: boolean; hasProgress: boolean }) =>
  !o.finished && !o.clockStarted && !o.hasProgress;

/** The Move sheet's words for moving `name` from `fromIso` to `toIso`. `entries` says what's on each day already. */
export function moveDayWords(o: {
  name: string;
  program?: { name: string } | null;
  fromIso: string;
  toIso: string;
  entries: { iso: string; av: { name: string } }[];
}) {
  const same = o.toIso === o.fromIso;
  const twice = !same && o.entries.some((x) => x.iso === o.toIso && x.av.name === o.name);
  return {
    title: "Move “" + o.name + "”",
    note: same
      ? "Pick the day it moves to."
      : "From " +
        longDay(dateOf(o.fromIso)) +
        " to " +
        longDay(dateOf(o.toIso)) +
        "." +
        (twice ? " It’s already on that day, so it would be there twice." : "") +
        (o.program ? " It stays part of " + o.program.name + "." : ""),
    canSave: !same,
    twice,
    /** The notice once it's moved. */
    moved: "“" + o.name + "” moved to " + shortDay(dateOf(o.toIso)) + ".",
  };
}
