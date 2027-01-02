import {
  copiedWorkoutText,
  deletedWorkoutText,
  deleteWorkoutAsk,
} from "./workoutDelete";

// docs/specs/spellbook.md, rule 18: Delete workout.
const ex = (name: string) =>
  ({ name, sets: "3 × 10", weight: "", rest: "60 sec", areas: [] }) as any;
const entry = (name: string) =>
  ({ iso: "2026-12-01", av: { id: name + Math.random(), name } }) as any;
const model = {
  EX: {
    "Pull Day": [
      ex("Lat Pulldown"),
      ex("Face Pull · Left"),
      ex("Face Pull · Right"),
      ex("Row"),
    ],
    "Back Day": [ex("Row")],
  },
  library: [],
  builtins: [ex("Lat Pulldown")],
  entries: [entry("Pull Day"), entry("Pull Day"), entry("Pull Day")],
} as any;

describe("Delete workout (rule 18)", () => {
  it("says past sessions stay, and keeps exercises made only in it, once each without a side", () => {
    const q = deleteWorkoutAsk(model, { id: "w1", name: "Pull Day" }, 1);
    expect(q.title).toBe("Delete “Pull Day”?");
    expect(q.keepExercises.map((e) => e.name)).toEqual(["Face Pull"]);
    expect(q.body).toBe(
      "It comes out of your Spellbook. Its 2 past sessions stay in your history. “Face Pull” isn’t in any other workout, so it moves to Your own exercises.",
    );
    expect(q.label).toBe("Delete workout");
  });

  it("offers to keep its upcoming sessions, only when it has any", () => {
    expect(
      deleteWorkoutAsk(model, { id: "w1", name: "Pull Day" }, 2).option!.label,
    ).toBe("Also remove its 2 upcoming sessions from the calendar");
    expect(
      deleteWorkoutAsk(model, { id: "w1", name: "Pull Day" }, 1).option!.label,
    ).toBe("Also remove its upcoming session from the calendar");
    expect(
      deleteWorkoutAsk(model, { id: "w1", name: "Pull Day" }, 0).option,
    ).toBeNull();
  });

  it("says when its upcoming sessions stayed", () => {
    expect(deletedWorkoutText("Pull Day", 2, true)).toBe(
      "“Pull Day” deleted. Its upcoming sessions stay on your calendar.",
    );
    expect(deletedWorkoutText("Pull Day", 2, false)).toBe(
      "“Pull Day” deleted.",
    );
  });
});

describe("A built-in workout's Copy (rule 17)", () => {
  it("says it's yours to edit now", () => {
    expect(copiedWorkoutText("Easy Ride")).toBe(
      "“Easy Ride” copied to your workouts. Edit it to make it your own.",
    );
  });
});
