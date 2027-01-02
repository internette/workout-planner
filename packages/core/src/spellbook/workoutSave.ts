// Saving an edit to a saved workout itself, from its Spellbook page (docs/specs/workout-editor.md, rule 32): the
// question Save asks (Update this workout, with "Also update upcoming sessions" when there are any, or Save as a new
// workout), the name a new copy gets, and the notice after. The web's editor and the phone's both word it from here.

import { plural } from "../helpers";
import { programOfWorkout, programPlace } from "../programs";

export const WORKOUT_SAVE_TITLE = "How should this change be saved?";

type Named = { name: string }[];

const taken = (workouts: Named, name: string) =>
  workouts.some(
    (w) => w.name.trim().toLowerCase() === name.trim().toLowerCase(),
  );

/** "Save as a new workout" is named for you: the name typed in Edit if it's new, else "<name> (copy)", then
 * "(copy 2)", "(copy 3)"… until no workout has it. */
export function workoutCopyName(
  typed: string,
  baseName: string,
  workouts: Named,
): string {
  const t = (typed || "").trim();
  if (t && !taken(workouts, t)) return t;
  let name = baseName + " (copy)";
  for (let n = 2; taken(workouts, name); n++)
    name = baseName + " (copy " + n + ")";
  return name;
}

/** What's wrong with the new workout's name, or '' when it can be saved. */
export function workoutCopyNameError(name: string, workouts: Named): string {
  const t = (name || "").trim();
  if (!t) return "Give the new workout a name.";
  return taken(workouts, t)
    ? "You already have a workout called “" + t + "”."
    : "";
}

export interface WorkoutSaveOption {
  value: "update" | "new";
  title: string;
  description: string;
}

/** The two choices. With nothing on the calendar yet, there's no old version to keep. */
export function workoutSaveOptions(
  name: string,
  sessions: number,
): WorkoutSaveOption[] {
  return [
    {
      value: "update",
      title: "Update this workout",
      description:
        sessions === 0
          ? "Changes “" + name + "” in your Spellbook."
          : "Past and completed sessions keep the old version.",
    },
    {
      value: "new",
      title: "Save as a new workout",
      description: "The original and its sessions stay as they are.",
    },
  ];
}

/** The question's line under its title: which workout. */
export const workoutSaveBody = (name: string) => "Editing “" + name + "”.";

/** The switch inside Update this workout, shown only when there are upcoming sessions. */
export const workoutUpcomingLabel = (count: number) =>
  "Also update " + plural(count, "upcoming session");

/** The notice once saved. A program's workout saved as a new one goes to the Spellbook, not the program. */
export function workoutSavedText(
  name: string,
  created: boolean,
  inProgram: boolean,
): string {
  if (!created) return "“" + name + "” saved.";
  return inProgram
    ? "“" + name + "” saved as a new workout in your Spellbook."
    : "“" + name + "” saved as a new workout.";
}

type ProgramsLike = Parameters<typeof programOfWorkout>[0] & {
  programs: {
    blocks: {
      name: string;
      weeks: number;
      workouts: { week?: number | null }[];
    }[];
  }[];
};

/** The line over the name: "Editing · Build, week 2 of 3" for a program's workout for one of its weeks, else
 * "Editing saved workout". */
export function workoutEditEyebrow(model: ProgramsLike, id: string): string {
  const p = programOfWorkout(model, id) as {
    program: { blocks: unknown[] };
    block: { name: string; weeks: number };
    workout: { week?: number | null };
  } | null;
  if (!p || !p.workout.week) return "Editing saved workout";
  return (
    "Editing · " +
    programPlace({
      block: p.program.blocks.length > 1 ? p.block.name : "",
      week: p.workout.week,
      weeks: p.block.weeks,
    })
  );
}
