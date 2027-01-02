import {
  workoutCopyName,
  workoutCopyNameError,
  workoutEditEyebrow,
  workoutSavedText,
  workoutSaveOptions,
  workoutUpcomingLabel,
} from "./workoutSave";

// docs/specs/workout-editor.md, rule 32: a saved workout edited from the Spellbook.
const workouts = [
  { name: "Pull Day" },
  { name: "Pull Day (copy)" },
  { name: "Legs" },
];

describe("Save as a new workout's name (rule 32)", () => {
  it("uses the name typed when it's new", () => {
    expect(workoutCopyName("Pull Day B", "Pull Day", workouts)).toBe(
      "Pull Day B",
    );
  });
  it("else the first free “(copy)” name", () => {
    expect(workoutCopyName("Pull Day", "Pull Day", workouts)).toBe(
      "Pull Day (copy 2)",
    );
    expect(workoutCopyName(" legs ", "Legs", workouts)).toBe("Legs (copy)");
    expect(workoutCopyName("", "Legs", workouts)).toBe("Legs (copy)");
  });
  it("needs a name no other workout has", () => {
    expect(workoutCopyNameError("  ", workouts)).toBe(
      "Give the new workout a name.",
    );
    expect(workoutCopyNameError("legs", workouts)).toBe(
      "You already have a workout called “legs”.",
    );
    expect(workoutCopyNameError("Arms", workouts)).toBe("");
  });
});

describe("The question (rule 32)", () => {
  it("offers Update this workout or Save as a new workout", () => {
    const [u, n] = workoutSaveOptions("Pull Day", 3);
    expect(u).toEqual({
      value: "update",
      title: "Update this workout",
      description: "Past and completed sessions keep the old version.",
    });
    expect(n.title).toBe("Save as a new workout");
    expect(workoutSaveOptions("Pull Day", 0)[0].description).toBe(
      "Changes “Pull Day” in your Spellbook.",
    );
  });
  it("counts the upcoming sessions for the switch", () => {
    expect(workoutUpcomingLabel(1)).toBe("Also update 1 upcoming session");
    expect(workoutUpcomingLabel(4)).toBe("Also update 4 upcoming sessions");
  });
  it("says what was saved", () => {
    expect(workoutSavedText("Pull Day", false, false)).toBe(
      "“Pull Day” saved.",
    );
    expect(workoutSavedText("Pull Day B", true, false)).toBe(
      "“Pull Day B” saved as a new workout.",
    );
    expect(workoutSavedText("Pull Day B", true, true)).toBe(
      "“Pull Day B” saved as a new workout in your Spellbook.",
    );
  });
});

describe("The line over the name", () => {
  const model = {
    workouts: [{ id: "a" }, { id: "b" }, { id: "c" }],
    programs: [
      {
        id: "p",
        blocks: [
          {
            id: "b1",
            name: "Base",
            weeks: 3,
            workouts: [{ id: "a", week: 2 }],
          },
          { id: "b2", name: "Build", weeks: 2, workouts: [{ id: "b" }] },
        ],
      },
    ],
  };
  it("names a program workout's week, else says it's a saved workout", () => {
    expect(workoutEditEyebrow(model, "a")).toBe("Editing · Base, week 2 of 3");
    expect(workoutEditEyebrow(model, "b")).toBe("Editing saved workout");
    expect(workoutEditEyebrow(model, "c")).toBe("Editing saved workout");
  });
});
