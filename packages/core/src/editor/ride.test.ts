import {
  newRide,
  rideActualWords,
  rideEdit,
  rideLockNote,
  ridePct,
  ridePlanOpen,
  ridePlanStats,
} from "./ride";

// Workout editor spec, rules 30 and 42–45.
describe("Edit for a ride or run", () => {
  it("keeps a session's plan open until it's done or past; a saved workout's always", () => {
    expect(ridePlanOpen({ done: false, past: false })).toBe(true);
    expect(ridePlanOpen({ done: true, past: false })).toBe(false);
    expect(ridePlanOpen({ done: false, past: true })).toBe(false);
    expect(ridePlanOpen({ template: true, done: true, past: true })).toBe(true);
    expect(rideLockNote(true, true, "ride")).toBe(
      "Done · the plan stays as it was",
    );
    expect(rideLockNote(false, true, "run")).toBe(
      "Past run · the plan stays as it was",
    );
  });

  it("measures what was covered against the planned distance", () => {
    expect(ridePct("20", "")).toBeNull();
    expect(ridePct("20", "15")).toBe(75);
    expect(ridePct("", "5")).toBe(100);
    const plan = { dist: "20", elev: "", minutes: 80 };
    expect(
      rideActualWords({ word: "ride", done: false, plan, actualDist: "" }),
    ).toMatchObject({
      pctLabel: "Not started",
      barPct: 0,
      distHint: "Planned 20 mi",
      elevHint: "No planned elevation",
      durHint: "Planned 1 h 20 min",
      note: "Enter what you rode — a partial ride still counts.",
    });
    expect(
      rideActualWords({ word: "run", done: true, plan, actualDist: "" })
        .pctLabel,
    ).toBe("Completed");
    expect(
      rideActualWords({ word: "run", done: false, plan, actualDist: "25" }),
    ).toMatchObject({
      heading: "What you actually covered",
      barPct: 100,
      met: true,
      note: "Full distance covered. Plan met.",
    });
    expect(
      rideActualWords({ word: "ride", done: false, plan, actualDist: "10" })
        .note,
    ).toBe("50% of the planned distance. The rest stays on the plan.");
  });

  it("shows a plan that can't change as its figures", () => {
    expect(ridePlanStats({ dist: "", elev: "600", minutes: 60 })).toEqual([
      { label: "Distance", value: "—" },
      { label: "Duration", value: "1 h" },
      { label: "Elevation", value: "600 ft" },
      { label: "Target effort", value: "Endurance" },
    ]);
  });

  it("sends the plan and what was ridden only when they were changed", () => {
    const saved = {
      dist: "20",
      elev: "600",
      hrs: "1",
      mins: "20",
      zone: "Tempo",
    };
    const base = {
      saved,
      plan: saved,
      run: true,
      planEdited: false,
      actual: { dist: "", elev: "", hrs: "", mins: "" },
      actualEdited: false,
      runReady: true,
    };
    expect(rideEdit(base)).toEqual({ ride: null, actual: null });
    expect(
      rideEdit({ ...base, plan: { ...saved, dist: "24" }, planEdited: true })
        .ride,
    ).toEqual({
      dist: "24",
      elev: "600",
      zone: "Tempo",
      minutes: 80,
      run: true,
    });
    expect(
      rideEdit({ ...base, planEdited: true, runReady: false }).ride,
    ).not.toHaveProperty("run");
    expect(
      rideEdit({
        ...base,
        actual: { dist: "18", elev: "500", hrs: "1", mins: "5" },
        actualEdited: true,
      }).actual,
    ).toEqual({ dist: "18", elev: "500", minutes: 65 });
  });

  it("saves a new ride with its plan, 45 minutes long when no duration is set", () => {
    const plan = { dist: "12", elev: "", hrs: "", mins: "", zone: "" };
    expect(newRide({ plan, run: true, runReady: true })).toEqual({
      isRide: true,
      durationMinutes: 45,
      ride: { dist: "12", elev: "", zone: "Endurance", run: true },
    });
    expect(
      newRide({
        plan: { ...plan, hrs: "1", mins: "30", zone: "Tempo" },
        run: false,
        runReady: false,
      }),
    ).toEqual({
      isRide: true,
      durationMinutes: 90,
      ride: { dist: "12", elev: "", zone: "Tempo" },
    });
  });
});
