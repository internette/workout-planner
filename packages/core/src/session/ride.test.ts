import type { Entry } from "../types";
import {
  rideDoneLabel,
  rideFigures,
  rideFinishNote,
  rideFinishStart,
  rideRecap,
  rideStats,
  rideWordOf,
  unmarkQuestion,
} from "./ride";

// docs/specs/live-workout.md rule 41 and calendar rule 7: a ride's or run's figures, marking it done, and its Finish.

const ride = (o: Partial<Entry> = {}): Entry =>
  ({
    id: "e1",
    workoutId: "w1",
    name: "Loop",
    exKey: "Loop",
    s: "p",
    time: "1 h",
    icon: null,
    iconColor: null,
    areas: [],
    ride: { dist: "14", hrs: "1", mins: "0", elev: "600", zone: "Tempo" },
    repeat: false,
    actual: null,
    notes: "",
    warmup: false,
    stretch: false,
    yoga: false,
    ...o,
  }) as Entry;

describe("a ride's page", () => {
  it("shows its plan, then what was ridden with the plan beside what differs", () => {
    expect(rideStats(ride(), false).map((s) => s.value)).toEqual([
      "14 mi",
      "1 h",
      "600 ft",
      "Tempo",
    ]);
    const done = rideStats(
      ride({ actual: { dist: "15.2", elev: "600", hrs: "1", mins: "10" } }),
      true,
    );
    expect(done[0]).toEqual({
      label: "Distance",
      value: "15.2 mi",
      note: "Planned 14 mi",
    });
    expect(done[1]).toMatchObject({ value: "1 h 10 min", note: "Planned 1 h" });
    expect(done[2].note).toBe("");
    expect(rideFigures(ride())).toBe("14 mi · 1 h · 600 ft climb");
  });

  it("says ride or run", () => {
    expect(rideWordOf({ run: true })).toBe("run");
    expect(rideDoneLabel(false, {})).toBe("Mark ride complete");
    expect(rideDoneLabel(true, { run: true })).toBe("Run completed");
  });

  it("fills the Finish sheet from the clock, else the plan", () => {
    expect(rideFinishStart(ride(), 65 * 60)).toMatchObject({
      hrs: "1",
      mins: "5",
      dist: "14",
      elev: "600",
      fromTimer: true,
    });
    const planned = rideFinishStart(ride(), null);
    expect(planned).toMatchObject({
      hrs: "1",
      mins: "0",
      fromTimer: false,
      correcting: false,
    });
    expect(rideFinishNote(planned)).toBe(
      "Filled in from your plan. Change anything that went differently.",
    );
    expect(rideFinishStart(ride(), null, "13.1").dist).toBe("13.1");
    const again = rideFinishStart(
      ride({ actual: { dist: "12", elev: "", hrs: "0", mins: "50" } }),
      null,
    );
    expect(again).toMatchObject({ mins: "50", dist: "12", correcting: true });
  });

  it("recaps what was done", () => {
    expect(rideRecap({ dist: "14", elev: "600" }, 65)).toEqual({
      stats: [
        { value: "1 h 5 min", label: "Time" },
        { value: "14 mi", label: "Distance" },
        { value: "600 ft", label: "Climb" },
      ],
      line: "14 mi in 1 h 5 min.",
    });
  });

  it("asks before unmarking, saying what goes", () => {
    expect(unmarkQuestion(ride()).body).toBe("It goes back to planned.");
    expect(
      unmarkQuestion(
        ride({
          actual: { dist: "1", elev: "", hrs: "0", mins: "5" },
          ride: { dist: "", hrs: "", mins: "", elev: "", zone: "", run: true },
        }),
      ).title,
    ).toBe("Mark this run not done?");
  });
});
