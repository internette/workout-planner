import {
  addChoices,
  addedToNew,
  addedToSaved,
  addItems,
  addToTitle,
  exerciseById,
} from "./addToWorkout";
import type { Exercise } from "../types";

// docs/specs/spellbook.md, rule 12: Add to workout asks which workout (a saved lift, or a new one) and opens its editor
// with the exercise added; one done on each side goes in for both sides.

const ex = (name: string, id = name): Exercise =>
  ({
    id,
    name,
    sets: "3 × 10",
    weight: "20 lb",
    rest: "60 sec",
    i: "dumbbell",
    areas: ["Back"],
  }) as Exercise;

describe("Add to workout", () => {
  it("lists only lifting workouts, with how many exercises each has", () => {
    const rows = addChoices(
      [
        { id: "a", name: "Pull Day", kind: "lift", exercises: ["Row", "Curl"] },
        { id: "b", name: "Sunday Ride", kind: "ride", exercises: [] },
        { id: "c", name: "Legs", kind: "lift", exercises: ["Squat"] },
      ],
      "Face Pull",
    );
    expect(rows).toEqual([
      { id: "a", name: "Pull Day", meta: "2 exercises", disabled: false },
      { id: "c", name: "Legs", meta: "1 exercise", disabled: false },
    ]);
  });

  it("says a workout that already has the exercise, even one side of it, and can't pick it", () => {
    const rows = addChoices(
      [
        {
          id: "a",
          name: "Core",
          kind: "lift",
          exercises: ["Pallof Press · Left", "Plank"],
        },
      ],
      "Pallof Press",
    );
    expect(rows[0]).toMatchObject({ meta: "Already in it", disabled: true });
  });

  it("puts in both sides of one done on each side, and says so", () => {
    const pallof = ex("Pallof Press");
    expect(addItems(pallof).map((x) => x.name)).toEqual([
      "Pallof Press · Left",
      "Pallof Press · Right",
    ]);
    expect(addedToSaved(pallof, "Core")).toBe(
      "“Pallof Press” (left and right sides) added to “Core”. Save to keep it.",
    );
    expect(addedToNew(pallof)).toBe(
      "“Pallof Press” (left and right sides) is in a new workout. Name it and save to keep it.",
    );
  });

  it("puts in one of a plain exercise, without where it came from", () => {
    const items = addItems(ex("Face Pull", "x1"));
    expect(items).toHaveLength(1);
    expect(items[0].name).toBe("Face Pull");
    expect(items[0].id).toBeUndefined();
    expect(addToTitle("Face Pull")).toBe("Add “Face Pull” to…");
    expect(addedToSaved(ex("Face Pull"), "Pull Day")).toBe(
      "“Face Pull” added to “Pull Day”. Save to keep it.",
    );
  });

  it("finds the exercise by its id in a workout, the person's own, or the built-ins", () => {
    const model = {
      EX: { "Pull Day": [ex("Row", "r1")] },
      library: [ex("Face Pull", "f1")],
      builtins: [ex("Plank", "b1")],
    };
    expect(exerciseById(model, "r1")?.name).toBe("Row");
    expect(exerciseById(model, "f1")?.name).toBe("Face Pull");
    expect(exerciseById(model, "b1")?.name).toBe("Plank");
    expect(exerciseById(model, "nope")).toBeNull();
  });
});
