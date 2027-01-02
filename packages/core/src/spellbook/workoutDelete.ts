// Delete workout on a saved workout's page (spellbook spec, rule 18): what it asks, the exercises made in it and
// nowhere else (kept as the person's own, one of each without its side), the switch for its upcoming sessions, and
// what it says once deleted. Shared by the web app and the phone; deleting stays with each app.
import { splitSide } from "../sides";
import type { Exercise, Model } from "../types";

/**
 * The question for one saved workout. `ahead` is how many of its sessions are still ahead on the calendar (the server
 * counts them); the rest of its sessions stay in the history.
 */
export function deleteWorkoutAsk(
  model: Pick<Model, "EX" | "library" | "builtins" | "entries">,
  w: { id: string; name: string },
  ahead: number,
) {
  const EX = model.EX;
  const kept = Math.max(
    0,
    model.entries.filter((x) => x.av.name === w.name).length - ahead,
  );
  const key = (name: string) => splitSide(name).base.trim().toLowerCase();
  const elsewhere = new Set(
    Object.keys(EX)
      .filter((n) => n !== w.name)
      .flatMap((n) => EX[n] || [])
      .concat(model.library, model.builtins)
      .map((e) => key(e.name)),
  );
  const keepExercises: Exercise[] = [];
  (EX[w.name] || []).forEach((e) => {
    if (elsewhere.has(key(e.name))) return;
    elsewhere.add(key(e.name));
    keepExercises.push({ ...e, name: splitSide(e.name).base });
  });
  const keptNames = keepExercises.map((e) => "“" + e.name + "”");
  return {
    title: "Delete “" + w.name + "”?",
    body:
      "It comes out of your Spellbook." +
      (kept === 1
        ? " Its past session stays in your history."
        : kept
          ? " Its " + kept + " past sessions stay in your history."
          : "") +
      (keptNames.length === 1
        ? " " +
          keptNames[0] +
          " isn’t in any other workout, so it moves to Your own exercises."
        : keptNames.length
          ? " " +
            keptNames.length +
            " exercises that aren’t in any other workout (" +
            (keptNames.length > 3
              ? keptNames.slice(0, 3).join(", ") + " and more"
              : keptNames.join(", ")) +
            ") move to Your own exercises."
          : ""),
    keepExercises,
    /** "Also remove its upcoming sessions from the calendar", on to begin with, when it has any. */
    option: ahead
      ? {
          label:
            ahead === 1
              ? "Also remove its upcoming session from the calendar"
              : "Also remove its " +
                ahead +
                " upcoming sessions from the calendar",
        }
      : null,
    ahead,
    label: "Delete workout",
  };
}

/** What it says once deleted: its upcoming sessions stay when the switch was turned off. */
export const deletedWorkoutText = (
  name: string,
  ahead: number,
  keepUpcoming: boolean,
) =>
  keepUpcoming && ahead
    ? "“" +
      name +
      "” deleted. " +
      (ahead === 1
        ? "Its upcoming session stays"
        : "Its upcoming sessions stay") +
      " on your calendar."
    : "“" + name + "” deleted.";

/** What a built-in workout's Copy says on the copy's page (rule 17). */
export const copiedWorkoutText = (name: string) =>
  "“" + name + "” copied to your workouts. Edit it to make it your own.";
