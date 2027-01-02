import type { Model, Program, ProgramRun } from "../types";
import { addPicker, dayList } from "./programAdd";

// docs/specs/programs.md, rule 14: Add a program on Your programs opens a picker (own programs not running, then
// built-in), each with its days and how they sit with what's running.

const TODAY = "2027-01-06";
const w = (name: string, days: number[]) => ({
  id: name,
  name,
  kind: "lift",
  minutes: 45,
  icon: "h",
  iconColor: null,
  days,
  week: null,
  list: [],
  exKey: name,
});
const prog = (
  id: string,
  name: string,
  workouts: ReturnType<typeof w>[],
): Program =>
  ({
    id,
    name,
    notes: "",
    weeks: 4,
    blocks: [
      {
        id: id + "b",
        name: "",
        weeks: 4,
        position: 0,
        byWeek: false,
        workouts,
      },
    ],
  }) as unknown as Program;
const run = (programId: string, x: Partial<ProgramRun> = {}): ProgramRun => ({
  id: "r-" + programId,
  programId,
  name: programId,
  snapshot: null,
  start: "2027-01-03",
  startBlock: 0,
  end: "2027-01-30",
  ended: false,
  endedOn: null,
  pushes: [],
  ...x,
});
const builtin = {
  id: "splits",
  name: "Splits program",
  notes: "",
  weeks: 4,
  blocks: [{ name: "", weeks: 4, days: [[], ["Splits"], [], [], [], [], []] }],
};
const catalog = [
  { id: "bw1", name: "Splits", minutes: 30, icon: "lunge", list: [] },
];
const model = (programs: Program[], runs: ProgramRun[]) =>
  ({
    programs,
    programRuns: runs,
    builtinPrograms: [builtin],
    builtinWorkouts: catalog,
  }) as unknown as Pick<
    Model,
    "programs" | "programRuns" | "builtinPrograms" | "builtinWorkouts"
  >;

const push = prog("p1", "Push Pull", [w("Push", [1]), w("Pull", [4])]);
const legs = prog("p2", "Leg Days", [w("Legs", [1, 3])]);
const yoga = prog("p3", "Morning Yoga", [w("Flow", [0, 6])]);

describe("Add a program (rule 14)", () => {
  it("is Start a program with nothing running, listing yours then built-in, with no tags", () => {
    const v = addPicker(model([legs], []), TODAY, "");
    expect(v.title).toBe("Start a program");
    expect(v.groups.map((g) => g.label)).toEqual(["Yours", "Built-in"]);
    expect(v.groups[0].items[0]).toMatchObject({
      key: "p2",
      name: "Leg Days",
      days: "Mon, Wed",
      tag: null,
    });
    expect(v.groups[1].items[0]).toMatchObject({
      key: "builtin:splits",
      days: "Mon",
      icon: "lunge",
    });
  });

  it("leaves out what’s running, and says which days each shares with it or that it fits around it", () => {
    const v = addPicker(model([push, legs, yoga], [run("p1")]), TODAY, "");
    expect(v.title).toBe("Add a program");
    const yours = v.groups[0].items;
    expect(yours.map((r) => r.key)).toEqual(["p2", "p3"]);
    expect(yours[0].tag).toEqual({ label: "Shares Mon", tone: "neutral" });
    expect(yours[1].tag).toEqual({
      label: "Fits around Push Pull",
      tone: "soft",
    });
  });

  it("says “what’s running” when two run at once", () => {
    const v = addPicker(
      model([push, legs, yoga], [run("p1"), run("p2")]),
      TODAY,
      "",
    );
    expect(v.groups[0].items[0].tag).toEqual({
      label: "Fits around what’s running",
      tone: "soft",
    });
  });

  it("counts a run that ended or is over as not running", () => {
    const v = addPicker(
      model(
        [push],
        [
          run("p1", { ended: true }),
          { ...run("p1"), id: "old", end: "2026-12-01" },
        ],
      ),
      TODAY,
      "",
    );
    expect(v.title).toBe("Start a program");
    expect(v.groups[0].items.map((r) => r.key)).toEqual(["p1"]);
  });

  it("searches by name, and says when nothing matches or everything is running", () => {
    expect(addPicker(model([legs, yoga], []), TODAY, "yoga").groups).toEqual([
      expect.objectContaining({
        label: "Yours",
        items: [expect.objectContaining({ key: "p3" })],
      }),
    ]);
    const none = addPicker(model([legs], []), TODAY, " zzz ");
    expect(none.groups).toEqual([]);
    expect(none.noMatch).toBe("No programs match “zzz”.");
    expect(addPicker(model([], []), TODAY, "").noMatch).toBe(
      "Every program you have is running.",
    );
  });

  it("lists days short, Sunday first", () => {
    expect(dayList([0, 2, 5])).toBe("Sun, Tue, Fri");
  });
});
