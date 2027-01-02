import { exerciseIdByName } from "./exerciseId";

// "Last time" and the coach's lifts open an exercise's page by its name (live-workout spec, rule 12).
const model = {
  library: [{ id: "mine", name: "Goblet Squat" }],
  builtins: [
    { id: "built", name: "Goblet Squat" },
    { id: "row", name: "Cable Row" },
  ],
};

it("finds the Spellbook's own exercise first, then the built-ins", () => {
  expect(exerciseIdByName(model, {}, "goblet squat")).toBe("mine");
  expect(exerciseIdByName(model, {}, "Cable Row")).toBe("row");
});

it("finds either side of a Left/Right pair", () => {
  expect(exerciseIdByName(model, {}, "Cable Row · Left")).toBe("row");
});

it("falls back to one only in a workout, and null when there's none", () => {
  expect(exerciseIdByName(model, { w: [{ id: "pal", name: "Pallof Press" }] }, "Pallof Press · Right")).toBe("pal");
  expect(exerciseIdByName(model, { w: [{ name: "Dead Hang" }] }, "Dead Hang")).toBeNull();
});
