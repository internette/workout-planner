import type { Exercise } from "../types";
import { canTick, tickAnnounce, ticksToSave, toggleTick } from "./ticks";

const ex = (name: string) => ({ name, sets: "3 × 10" }) as Exercise;
const list = [ex("Row"), ex("Curl"), ex("Plank")];

describe("ticking exercises off in Edit (workout editor spec, rule 41)", () => {
  it("has ticks for a session today or on a day gone by, not ahead", () => {
    expect(canTick("2027-01-01", "2027-01-01")).toBe(true);
    expect(canTick("2026-12-30", "2027-01-01")).toBe(true);
    expect(canTick("2027-01-02", "2027-01-01")).toBe(false);
  });

  it("ticks and unticks, saying how many are done", () => {
    const on = toggleTick(["Row"], "Curl", 3);
    expect(on).toEqual({
      names: ["Row", "Curl"],
      announce: "Curl marked done. 2 of 3 done.",
    });
    const off = toggleTick(on.names, "Row", 3);
    expect(off).toEqual({
      names: ["Curl"],
      announce: "Row unmarked. 1 of 3 done.",
    });
    expect(tickAnnounce("Plank", true, 3, 3)).toBe(
      "Plank marked done. 3 of 3 done.",
    );
  });

  it("saves nothing when the ticks were not touched", () => {
    expect(ticksToSave(null, list, false)).toBeNull();
  });

  it("keeps only names still in the list, and is done once all are ticked", () => {
    expect(ticksToSave(["Row", "Gone"], list, false)).toEqual({
      names: ["Row"],
      completed: false,
    });
    expect(ticksToSave(["Row", "Curl", "Plank"], list, false)).toEqual({
      names: ["Row", "Curl", "Plank"],
      completed: true,
    });
  });

  it("keeps a finished session done while its ticks change", () => {
    expect(ticksToSave([], list, true)).toEqual({ names: [], completed: true });
  });

  it("is not done with an empty list", () => {
    expect(ticksToSave([], [], false)).toEqual({ names: [], completed: false });
  });
});
