import type { Exercise, Model } from "../types";
import { newDraft } from "../editor/create";
import {
  copyNameFor,
  draftOfExercise,
  exerciseFromDraft,
  findExercise,
  nameClash,
  saveChoices,
  saveHint,
} from "./exerciseEdit";

// docs/specs/spellbook.md, rules 6 and 9–12: New exercise, Edit with Save's question, a built-in's copy, and names.

const ex = (x: Partial<Exercise>): Exercise => ({
  name: "Row",
  sets: "3 × 10",
  weight: "40 lb",
  rest: "60 sec",
  i: "h",
  areas: ["Back"],
  ...x,
});
const model = {
  EX: { "Pull day": [ex({ id: "e1", name: "Seated Row" })] },
  workouts: [
    { id: "w1", name: "Pull day", kind: "lift", exercises: ["Seated Row"] },
  ],
  library: [ex({ id: "l1", name: "Face Pull" })],
  builtins: [
    ex({ id: "b1", name: "Lat Pulldown", builtin: true }),
    ex({ id: "b2", name: "Lat Pulldown (copy)", builtin: true }),
  ],
} as unknown as Model;

describe("the exercise editor", () => {
  it("finds an exercise and the workout holding it", () => {
    expect(findExercise(model, "e1")?.workout).toEqual({
      id: "w1",
      name: "Pull day",
    });
    expect(findExercise(model, "l1")?.workout).toBeNull();
    expect(findExercise(model, "nope")).toBeNull();
  });

  it("fills the form from the exercise, reps or a time per set", () => {
    const d = draftOfExercise(
      ex({ sets: "4 × 8", weight: "45 lb", rest: "90 sec" }),
      "Row",
    );
    expect(d).toMatchObject({
      name: "Row",
      sets: "4",
      reps: "8",
      time: undefined,
      weight: "45",
      rest: "90",
      areas: ["Back"],
    });
    expect(
      draftOfExercise(ex({ sets: "3 × 45 sec", weight: "—" }), "Plank"),
    ).toMatchObject({ sets: "3", time: "45", weight: "" });
  });

  it("copies a built-in under a name of its own (rule 10)", () => {
    expect(copyNameFor(model, "Lat Pulldown")).toBe("Lat Pulldown (copy 2)");
    expect(copyNameFor(model, "Row")).toBe("Row (copy)");
  });

  it("won’t take a name another exercise in the same place has", () => {
    expect(nameClash(model, "face pull", { kind: "new" })).toBe(
      "You already have an exercise called “Face Pull”. Give this one another name.",
    );
    expect(nameClash(model, "Lat Pulldown", { kind: "copy" })).toBe(
      "There’s a built-in exercise called “Lat Pulldown”. Give this one another name.",
    );
    expect(
      nameClash(model, "Face Pull", {
        kind: "edit",
        id: "l1",
        workoutName: null,
      }),
    ).toBe("");
    // In a workout, only that workout's exercises count.
    expect(
      nameClash(model, "Face Pull", {
        kind: "edit",
        id: "e1",
        workoutName: "Pull day",
      }),
    ).toBe("");
  });

  it("says what’s missing before Save", () => {
    expect(saveHint(newDraft())).toBe("Name it to save it.");
    expect(saveHint({ ...newDraft("Row"), reps: "0" })).toBe(
      "Sets and reps need to be at least 1.",
    );
    expect(saveHint(newDraft("Row"))).toBe("Pick at least one target area.");
    expect(saveHint({ ...newDraft("Row"), areas: ["Back"] })).toBe("");
  });

  it("saves no pounds for a bodyweight exercise", () => {
    const d = {
      ...newDraft("Push-up"),
      weight: "20",
      areas: ["Chest"],
      equipment: [] as string[],
    };
    expect(exerciseFromDraft(d, false)).toEqual({
      name: "Push-up",
      sets: "3 × 10",
      weight: "—",
      rest: "60 sec",
      i: "h",
      areas: ["Chest"],
      equipment: [],
    });
    expect(
      exerciseFromDraft({ ...d, equipment: ["Dumbbells"] }, false).weight,
    ).toBe("20 lb");
  });

  it("asks how to save: Update, with the upcoming sessions in its workout, or Save as a new exercise (rule 9)", () => {
    const q = saveChoices({
      exercise: "Seated Row",
      workoutName: "Pull day",
      copies: 0,
      count: 3,
    });
    expect(q.options.map((o) => o.title)).toEqual([
      "Update “Seated Row”",
      "Save as a new exercise",
    ]);
    expect(q.upcoming).toBe("Also update 3 upcoming sessions of “Pull day”.");
    expect(
      saveChoices({
        exercise: "Face Pull",
        workoutName: null,
        copies: 2,
        count: 0,
      }).options[0].description,
    ).toBe("Changes this exercise. Workouts that use it keep their own copy.");
    expect(
      saveChoices({
        exercise: "Face Pull",
        workoutName: null,
        copies: 0,
        count: 0,
      }).upcoming,
    ).toBe("");
  });
});
