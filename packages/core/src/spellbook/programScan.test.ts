import type { Model } from "../types";
import { blockNames, canMakeProgram, scanCard, scanDoneText, scanFound, scanNaming, scanOf, scanSave, seasonName } from "./programScan";

// docs/specs/programs.md, rule 27: Make it a program from what's left of the calendar's weekly repeats.

const TODAY = "2027-01-04"; // a Monday
const entry = (id: string, iso: string, name: string, workoutId: string, more: object = {}) => ({
  iso,
  m: Number(iso.slice(5, 7)) - 1,
  d: Number(iso.slice(8)),
  av: { id, name, exKey: name, workoutId, s: "p", series: workoutId, repeat: true, ...more },
});
const model = {
  programsReady: true,
  entries: [
    entry("l1", "2027-01-04", "Legs", "wl"),
    entry("l2", "2027-01-11", "Legs", "wl"),
    entry("l3", "2027-01-18", "Legs", "wl"),
    entry("p1", "2027-01-07", "Pull day", "wp"),
    entry("p2", "2027-01-14", "Pull day", "wp"),
    entry("once", "2027-01-09", "Long ride", "wr", { series: undefined, repeat: false }),
  ],
  EXV: { Legs: [{ name: "Squat" }, { name: "Lunge" }], "Pull day": [{ name: "Row" }] },
  workouts: [{ id: "wl" }, { id: "wp" }],
  programs: [],
  programRuns: [],
} as unknown as Model;
const choices = { off: [] as string[], name: null, blockNames: null, keep: true, date: "2027-01-10", endSeries: true };

describe("what the scan found (rule 27)", () => {
  it("offers the card while something repeats outside a program, until put aside", () => {
    const card = scanCard(model, TODAY, []);
    expect(card?.title).toBe("Your calendar has a program in it");
    expect(card?.body).toBe("2 workouts repeat every week through Jan 23, outside any program. Turn them into one to see where you are, share it, or run it again.");
    expect(scanCard(model, TODAY, [card!.key])).toBeNull();
    expect(scanCard({ ...model, programsReady: false } as Model, TODAY, [])).toBeNull();
  });

  it("shows its weeks, each workout with its days, and the one-offs left out", () => {
    const f = scanFound(model, TODAY, choices)!;
    expect(f.title).toBe("3 weeks");
    expect(f.meta).toBe("This week to Jan 23 · 5 sessions left");
    expect(f.blocks[0].workouts.map((w) => [w.name, w.meta, w.on])).toEqual([
      ["Legs", "Mondays · 2 exercises", true],
      ["Pull day", "Thursdays · 1 exercise", true],
    ]);
    expect(f.blocks[0].strip[1]).toMatchObject({ letter: "M", label: "Monday: Legs" });
    expect(f.oneOffs).toBe("Left out: 1 one-off session (Long ride Jan 9)");
    expect(f.canNext).toBe(true);
  });

  it("leaves out a workout ticked out", () => {
    const f = scanFound(model, TODAY, { off: ["Pull day"] })!;
    expect(f.blocks[0].workouts.map((w) => w.name)).toEqual(["Legs"]);
    expect(f.leftOut.map((w) => [w.name, w.on])).toEqual([["Pull day", false]]);
  });
});

describe("naming it and what it saves (rule 27)", () => {
  it("starts from the season's name and says what Keep and Start fresh do", () => {
    const n = scanNaming(model, TODAY, choices)!;
    expect(n.name).toBe("Winter routine");
    expect(seasonName("2027-07-01")).toBe("Summer routine");
    expect(n.keepNote).toContain("The 5 sessions left become its run, through Jan 23");
    expect(n.date).toBe("2027-01-10");
    expect(scanNaming(model, TODAY, { ...choices, date: "2027-01-01" })!.date).toBe(TODAY);
    expect(scanNaming(model, TODAY, { ...choices, name: "  " })!.canMake).toBe(false);
    expect(blockNames(scanOf(model, TODAY)!.scan!)).toEqual(["Block 1"]);
  });

  it("saves its blocks from each workout's latest session, with the sessions left", () => {
    const s = scanSave(model, TODAY, { ...choices, name: " Base " })!;
    expect(s.name).toBe("Base");
    expect(s.blocks[0].workouts.map((w) => [w.days, w.latest.id])).toEqual([
      [[1], "l3"],
      [[4], "p2"],
    ]);
    expect(s.sessions.map((x) => x.id).sort()).toEqual(["l1", "l2", "l3", "p1", "p2"]);
    expect(s.seriesWorkouts.sort()).toEqual(["wl", "wp"]);
    expect(scanSave(model, TODAY, { ...choices, name: "" })).toBeNull();
  });

  it("says what it made", () => {
    expect(scanDoneText("Base", true, 5, "2027-01-23", null, TODAY)).toBe("Made “Base” from your calendar: 5 sessions through Jan 23 are part of it now.");
    expect(scanDoneText("Base", false, 4, "2027-01-23", "2027-01-11", TODAY)).toBe("“Base” begins: 4 sessions on your calendar from Jan 11.");
  });

  it("offers Make this a program only on a series session no program put there", () => {
    expect(canMakeProgram(model, model.entries[0].av)).toBe(true);
    expect(canMakeProgram(model, model.entries[5].av)).toBe(false);
    expect(canMakeProgram(model, { ...model.entries[0].av, program: { programId: "x" } } as never)).toBe(false);
  });
});
