// Add exercise's From a photo in Edit (docs/specs/workout-editor.md, rule 20; docs/specs/equipment-scan.md), as plain
// data for the phone. The coach names the equipment in a photo and the exercises it's good for, Spellbook ones first,
// then new ones; picking the equipment by hand does the same from the Spellbook alone. Tick several and add them in one
// go: a Spellbook one goes in as it is there, a new one with 3 × 10 and 60 sec rest, and is saved to the Spellbook too.
// The words are the web editor's (features/editor/PhotoAdd.tsx).

import { exLine, plural } from "../helpers";
import { musclesOf } from "../muscles";
import { forWorkout, splitSide } from "../sides";
import type { Exercise } from "../types";

export type Found = {
  name: string;
  known: boolean;
  areas: string[];
  muscles: string[];
  equipment: string[];
  how: string;
  detail?: string;
};
export type PhotoResult = {
  equipment: string[];
  what: string;
  exercises: Found[];
  fromPhoto: boolean;
};

/** The equipment shown before "More…": the pieces most gyms have. */
export const FIRST_KIT = [
  "Cable machine",
  "Dumbbells",
  "Barbell",
  "Leg press",
  "Bench",
  "Kettlebell",
];
export const ALL = "All";
const AREA_ORDER = ["Legs", "Back", "Chest", "Shoulders", "Arms", "Core"];

const base = (name: string) => splitSide(name).base.trim().toLowerCase();

/** In the workout already, by its name without a side. */
export const inWorkout = (list: Exercise[], name: string) =>
  list.some((x) => base(x.name) === name.trim().toLowerCase());

/** Picking equipment by hand: the Spellbook exercises that use it, A to Z, and what to say when there are none. */
export function byKit(
  addable: Exercise[],
  kit: string,
): { result: PhotoResult; problem: string } {
  const exercises = addable
    .filter((e) => (e.equipment || []).includes(kit))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((e): Found => ({
      name: e.name,
      known: true,
      areas: e.areas || [],
      muscles: musclesOf(e),
      equipment: e.equipment || [],
      how: "",
      detail: exLine(e),
    }));
  return {
    result: { equipment: [kit], what: "", exercises, fromPhoto: false },
    problem: exercises.length
      ? ""
      : "Nothing in your Spellbook uses " +
        kit.toLowerCase() +
        " yet. Try a photo for new ideas.",
  };
}

/** Results start on the workout's first area, when anything found trains it. */
export const startArea = (workoutAreas: string[], found: Found[]) =>
  workoutAreas.find((a) => found.some((x) => x.areas.includes(a))) ?? ALL;

/** What's shown: the ones not in the workout yet (a Spellbook one with its line), the area chips (All first, only when
 * there's more than one area), and the two groups for the area picked. */
export function photoList(
  result: PhotoResult,
  addable: Exercise[],
  list: Exercise[],
  area: string,
) {
  const open = result.exercises
    .filter((x) => !inWorkout(list, x.name))
    .map((x) => {
      const hit =
        x.known && !x.detail
          ? addable.find((e) => e.name.toLowerCase() === x.name.toLowerCase())
          : null;
      return hit ? { ...x, detail: exLine(hit) } : x;
    });
  const areas = [
    ALL,
    ...AREA_ORDER.filter((a) => open.some((x) => x.areas.includes(a))),
  ];
  const shown = open.filter((x) => area === ALL || x.areas.includes(area));
  const groups = [
    { label: "In your Spellbook", items: shown.filter((x) => x.known) },
    { label: "New to you", items: shown.filter((x) => !x.known) },
  ].filter((g) => g.items.length);
  return {
    open,
    areas: areas.length > 2 ? areas : [],
    groups,
    allIn: result.exercises.length > 0 && !open.length,
  };
}

/** A row's second line: its muscles (or areas), then its sets and weight (Spellbook) or how to use it (new). */
export const foundNote = (x: Found) =>
  [x.muscles.join(" · ") || x.areas.join(" · "), x.known ? x.detail : x.how]
    .filter(Boolean)
    .join(" — ");

/** The add button's words. */
export const addLabel = (count: number, workoutName: string) =>
  count
    ? "Add " + count + " to " + (workoutName.trim() || "workout")
    : "Tick the ones you want";

/** The line under it. */
export const addNote = (anyNew: boolean, left: number | null) =>
  [
    anyNew ? "New ones go in your Spellbook too" : "",
    left != null ? plural(left, "coach request") + " left today" : "",
  ]
    .filter(Boolean)
    .join(" · ");

/** The ticked ones put in the workout (each side for one done a side at a time), the new ones to save to the Spellbook,
 * and what's said. Null when nothing goes in. `kit`/`muscles` say whether the database has those columns yet. */
export function addFound(
  list: Exercise[],
  addable: Exercise[],
  picks: Found[],
  has: { kit: boolean; muscles: boolean },
) {
  const items: Exercise[] = [];
  const fresh: Exercise[] = [];
  const names: string[] = [];
  picks.forEach((p) => {
    const hit = addable.find(
      (e) => e.name.toLowerCase() === p.name.trim().toLowerCase(),
    );
    if (hit) {
      items.push(...forWorkout(hit));
      names.push(hit.name);
      return;
    }
    if (inWorkout(list, p.name)) return;
    const item: Exercise = {
      name: p.name.trim(),
      sets: "3 × 10",
      weight: "—",
      rest: "60 sec",
      i: "h",
      areas: p.areas,
      ...(has.kit ? { equipment: p.equipment } : {}),
      ...(has.muscles ? { muscles: p.muscles.length ? p.muscles : null } : {}),
    };
    fresh.push(item);
    items.push(...forWorkout(item));
    names.push(item.name);
  });
  if (!items.length) return null;
  return {
    list: list.concat(items),
    fresh,
    text:
      names.length === 1
        ? names[0] + " added."
        : plural(names.length, "exercise") + " added.",
  };
}
