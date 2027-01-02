// The Spellbook's exercise editor (docs/specs/spellbook.md, rules 6 and 9–12), as plain data for the phone: New
// exercise, Edit (its form filled from the exercise), a built-in's Copy (under a name of its own), what blocks Save, the
// exercise it saves, and Save's question (Update “Name”, with "Also update upcoming sessions", or Save as a new
// exercise). Saving goes through the server, which runs the web's own data layer. No screen code here.

import {
  countsOk,
  joinSetsReps,
  joinSetsTime,
  plural,
  setsDraft,
  withLb,
  withSec,
} from "../helpers";
import { kitOf } from "../equipment";
import { areaOfMuscle } from "../muscles";
import { bandLevelOf, takesWeight, usesBand } from "../bands";
import type { Exercise, Model } from "../types";
import type { NewDraft } from "../editor/create";

/** An exercise by id, and the saved workout holding it (null for one saved on its own or a built-in). */
export function findExercise(
  model: Model,
  id: string,
): { ex: Exercise; workout: { id: string; name: string } | null } | null {
  for (const w of Object.keys(model.EX)) {
    const hit = (model.EX[w] || []).find((e) => e.id === id);
    if (hit) {
      const saved = model.workouts.find((x) => x.name === w);
      return {
        ex: hit,
        workout: saved ? { id: saved.id, name: saved.name } : null,
      };
    }
  }
  const ex =
    model.library.find((e) => e.id === id) ||
    model.builtins.find((e) => e.id === id);
  return ex ? { ex, workout: null } : null;
}

/** The form filled from an exercise, under `name`. Equipment and muscles stay undefined until the database has them;
 * equipment that isn't known (none, but done with pounds) is not set: null. */
export function draftOfExercise(
  ex: Exercise,
  name: string,
): NewDraft & { equipment?: string[] | null; muscles?: string[] | null } {
  const s = setsDraft(ex.sets);
  return {
    name,
    sets: s.sets,
    reps: s.reps,
    time: s.time,
    weight: /\d/.test(ex.weight || "")
      ? (ex.weight || "").replace(/[^0-9.]/g, "")
      : "",
    rest: (ex.rest || "").replace(/[^0-9]/g, ""),
    areas: ex.areas || [],
    sided: null,
    icon: ex.i,
    ...(ex.band !== undefined ? { band: ex.band } : {}),
    ...(ex.equipment !== undefined ? { equipment: kitOf(ex) } : {}),
    ...(ex.muscles !== undefined ? { muscles: ex.muscles || undefined } : {}),
  } as NewDraft & { equipment?: string[] | null };
}

/** "Lat Pulldown (copy)", or "(copy 2)" … : a name no exercise of theirs or built-in has. */
export function copyNameFor(model: Model, name: string) {
  const taken = new Set(
    model.library
      .concat(model.builtins)
      .map((e) => e.name.trim().toLowerCase()),
  );
  let out = name + " (copy)";
  for (let n = 2; taken.has(out.toLowerCase()); n++)
    out = name + " (copy " + n + ")";
  return out;
}

export type EditMode =
  | { kind: "new" }
  | { kind: "copy" }
  | { kind: "edit"; id: string; workoutName: string | null };

/** A name another exercise in the same place already has, said on the field; '' when it's free. */
export function nameClash(model: Model, name: string, mode: EditMode): string {
  const to = name.trim().toLowerCase();
  if (!to) return "";
  const own = model.library.concat(model.builtins);
  const hit =
    mode.kind !== "edit"
      ? own.find((e) => e.name.trim().toLowerCase() === to)
      : (mode.workoutName ? model.EX[mode.workoutName] || [] : own).find(
          (e) => e.id !== mode.id && e.name.trim().toLowerCase() === to,
        );
  if (!hit) return "";
  return (
    (hit.builtin
      ? "There’s a built-in exercise called “"
      : "You already have an exercise called “") +
    hit.name +
    "”. Give this one another name."
  );
}

/** Why Save can't work yet, or '' (a name clash says so on the field itself). */
export const saveHint = (d: NewDraft) =>
  !d.name.trim()
    ? "Name it to save it."
    : !countsOk(d.sets, d.time ?? d.reps)
      ? d.time !== undefined
        ? "Sets and time need to be at least 1."
        : "Sets and reps need to be at least 1."
      : !d.areas.length
        ? "Pick at least one target area."
        : "";

/** The exercise the form saves. What its equipment doesn't ask for is cleared: no pounds for bodyweight or a band
 * alone, no level without a band. Equipment still not set is left out; muscles only those under its areas. */
export function exerciseFromDraft(
  d: NewDraft & { equipment?: string[] | null; muscles?: string[] | null },
  musclesReady: boolean,
): Exercise {
  const kit = { equipment: d.equipment === undefined ? null : d.equipment };
  const weighted = takesWeight(kit);
  const band = usesBand(kit) || d.equipment === undefined;
  return {
    name: d.name.trim(),
    sets:
      d.time !== undefined
        ? joinSetsTime(d.sets, d.time)
        : joinSetsReps(d.sets, d.reps),
    weight: (weighted && withLb(d.weight)) || "—",
    ...(d.band !== undefined
      ? { band: band && bandLevelOf(d.band) ? d.band : "" }
      : {}),
    rest: withSec(d.rest) || "60 sec",
    i: d.icon || "h",
    areas: d.areas,
    ...(d.equipment != null ? { equipment: d.equipment } : {}),
    ...(musclesReady
      ? {
          muscles: ((m) => (m.length ? m : null))(
            (d.muscles || []).filter((x) => d.areas.includes(areaOfMuscle(x))),
          ),
        }
      : {}),
  };
}

/** Save's question for an exercise edited: how it's saved, and the upcoming sessions switch under Update. */
export function saveChoices(o: {
  exercise: string;
  workoutName: string | null;
  copies: number;
  count: number;
}) {
  return {
    title: "How should this change be saved?",
    options: [
      {
        value: "update" as const,
        title: "Update “" + o.exercise + "”",
        description: o.workoutName
          ? "Changes the exercise in “" +
            o.workoutName +
            "”. Past and completed sessions keep the old version."
          : o.copies
            ? "Changes this exercise. Workouts that use it keep their own copy."
            : "Changes the exercise itself.",
      },
      {
        value: "new" as const,
        title: "Save as a new exercise",
        description: o.workoutName
          ? "“" +
            o.exercise +
            "” in “" +
            o.workoutName +
            "” stays exactly as it is."
          : "Keeps the original as it is.",
      },
    ],
    upcoming:
      o.workoutName && o.count > 0
        ? "Also update " +
          plural(o.count, "upcoming session") +
          " of “" +
          o.workoutName +
          "”."
        : "",
  };
}

/** What's said once it's saved. */
export const savedText = {
  new: (name: string) =>
    "“" + name + "” added to your Spellbook, under “Your own exercises”.",
  copy: (name: string) => "“" + name + "” is written into your Spellbook.",
  edit: (name: string) => "“" + name + "” saved.",
  deleted: (name: string) => "“" + name + "” deleted.",
};

/** Delete exercise's question. */
export const deleteWords = (name: string) => ({
  title: "Delete “" + name + "”?",
  body: "It comes out of your Spellbook. Workouts keep their own copy of any exercise, so none of them change.",
  label: "Delete exercise",
});
