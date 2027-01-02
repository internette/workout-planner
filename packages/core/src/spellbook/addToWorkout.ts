// An exercise's "Add to workout" (docs/specs/spellbook.md, rule 12), as plain data for the web and the phone: which
// workout it goes in (a saved lifting workout, or a new one), what goes in (both sides of one done on each side), and
// what the editor says once it opens with the exercise added.

import { plural } from "../helpers";
import { forWorkout, splitSide } from "../sides";
import type { Exercise } from "../types";

/** How much of an exercise a workout's names already hold. A sided copy ("Pallof Press · Left") counts as the
 * exercise itself. */
export const sidesIn = (names: string[], name: string) =>
  names.filter((n) => splitSide(n).base === name);

/** What adding says: both sides when it went in twice. */
export const sidesWord = (count: number) =>
  count > 1 ? " (left and right sides)" : "";

/** An exercise as a workout holds it: just what it's made of, without its id or where it came from (as the
 * Spellbook's exercise draft has it). */
const asHeld = (e: Exercise): Exercise => ({
  name: e.name,
  sets: e.sets,
  weight: e.weight,
  ...(e.band !== undefined ? { band: e.band } : {}),
  rest: e.rest,
  i: e.i,
  areas: e.areas || [],
  ...(e.equipment !== undefined ? { equipment: e.equipment } : {}),
  ...(e.muscles !== undefined ? { muscles: e.muscles } : {}),
});

/** What goes in a workout: the exercise as a workout holds it, once for each side when it's done a side at a time. */
export const addItems = (e: Exercise) => forWorkout(asHeld(e));

/** The sheet's title: "Add “Face Pull” to…". */
export const addToTitle = (name: string) => "Add “" + name + "” to…";

/** The saved workout's editor, opened with it added: "“Face Pull” added to “Pull Day”. Save to keep it." */
export const addedToSaved = (e: Exercise, workout: string) =>
  "“" +
  e.name +
  "”" +
  sidesWord(addItems(e).length) +
  " added to “" +
  workout +
  "”. Save to keep it.";

/** New workout, opened with it in: "“Face Pull” is in a new workout. Name it and save to keep it." */
export const addedToNew = (e: Exercise) =>
  "“" +
  e.name +
  "”" +
  sidesWord(addItems(e).length) +
  " is in a new workout. Name it and save to keep it.";

export interface AddChoice {
  id: string;
  name: string;
  meta: string;
  disabled: boolean;
}

/** The sheet's choices: lifting workouts only, each with how many exercises it has; one that already has this
 * exercise says so and can't be picked. */
export function addChoices(
  workouts: { id: string; name: string; kind: string; exercises: string[] }[],
  name: string,
): AddChoice[] {
  return workouts
    .filter((w) => w.kind === "lift")
    .map((w) => {
      const has = sidesIn(w.exercises, name).length > 0;
      return {
        id: w.id,
        name: w.name,
        meta: has ? "Already in it" : plural(w.exercises.length, "exercise"),
        disabled: has,
      };
    });
}

/** The exercise an exercise's page shows, by its id: one of a workout's, the person's own, or a built-in. */
export function exerciseById(
  model: {
    EX: Record<string, Exercise[]>;
    library: Exercise[];
    builtins: Exercise[];
  },
  id: string,
): Exercise | null {
  for (const w of Object.keys(model.EX)) {
    const hit = (model.EX[w] || []).find((e) => e.id === id);
    if (hit) return hit;
  }
  return (
    model.library.find((e) => e.id === id) ||
    model.builtins.find((e) => e.id === id) ||
    null
  );
}
