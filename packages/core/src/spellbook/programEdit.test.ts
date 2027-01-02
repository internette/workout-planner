import { programEditor, programPicker } from "./programEdit";

// docs/specs/programs.md, rules 1–2 and Editing a program. Today is Saturday Jan 2, 2027.
const today = "2027-01-02";
const w = (
  id: string,
  name: string,
  days: number[],
  week: number | null = null,
  list: any[] = [],
) =>
  ({
    id,
    name,
    days,
    week,
    list,
    kind: "lift",
    minutes: 30,
    icon: null,
    iconColor: null,
  }) as any;
const program = {
  id: "p1",
  name: "Strong",
  notes: "",
  blocks: [
    {
      id: "b1",
      name: "Base",
      weeks: 2,
      byWeek: false,
      workouts: [
        w("a", "Upper", [1, 3], null, [
          { name: "Bench Press", sets: "3 × 8", weight: "100 lb" },
        ]),
      ],
    },
    {
      id: "b2",
      name: "",
      weeks: 3,
      byWeek: true,
      workouts: [
        w("c1", "Lower", [2], 1, [
          { name: "Squat", sets: "3 × 5", weight: "135 lb" },
        ]),
        w("c2", "Lower", [2], 2, [
          { name: "Squat", sets: "3 × 5", weight: "145 lb" },
        ]),
      ],
    },
  ],
};
const model = (more: any = {}) =>
  ({ programs: [program], programRuns: [], weeksReady: true, ...more }) as any;

describe("Editing a program", () => {
  it("is only for the person's own programs", () => {
    expect(programEditor(model(), "builtin:splits", today)).toBeNull();
  });

  it("lists each block's week, Sunday first, with its workouts and how to add one", () => {
    const e = programEditor(model(), "p1", today)!;
    const b = e.blocks[0];
    expect(b.heading).toBe("Block 1 of 2");
    expect(b.days[1]).toMatchObject({
      day: "Monday",
      addText: "Add another",
      addLabel: "Add a workout on Monday",
    });
    expect(b.days[1].workouts[0]).toMatchObject({
      name: "Upper",
      meta: "1 exercise",
      removeLabel: "Take Upper off Monday",
    });
    expect(b.days[0].addText).toBe("Add workout");
    expect(b.weekList).toBeNull();
  });

  it("lists every week of a week by week block, each with its own lifts (rule 2)", () => {
    const b = programEditor(model(), "p1", today)!.blocks[1];
    expect(b.weekList!.map((k) => k.label)).toEqual([
      "Week 1",
      "Week 2",
      "Week 3",
    ]);
    expect(b.weekList![1].workouts[0]).toMatchObject({
      name: "Tue · Lower",
      meta: "Squat 145 lb",
      removeLabel: "Take Lower off Tuesday in week 2",
    });
  });

  it("asks before a week by week block loses a week or its weeks' own numbers", () => {
    const [same, byWeek] = programEditor(model(), "p1", today)!.blocks;
    expect(same.fewerAsk).toBeNull();
    expect(byWeek.fewerAsk!.title).toBe("Take off week 3?");
    expect(byWeek.sameAsk!.body).toBe(
      "Every week does week 1’s workouts. Weeks 2–3 lose their own weights and reps.",
    );
    expect(same.sameAsk).toBeNull();
  });

  it("offers Week by week only once its migration has run", () => {
    expect(
      programEditor(model({ weeksReady: false }), "p1", today)!.blocks[0]
        .weekModes,
    ).toBeNull();
  });

  it("keeps the last block, and says a running program ends when deleted", () => {
    const e = programEditor(
      model({
        programRuns: [
          {
            id: "r1",
            programId: "p1",
            start: "2026-12-27",
            end: "2027-01-30",
            ended: false,
          },
        ],
      }),
      "p1",
      today,
    )!;
    expect(e.blocks[1].deleteAsk!.title).toBe("Delete Block 2?");
    expect(e.runningNote).toMatch(/^It’s running\./);
    expect(e.deleteAsk.body).toMatch(/^It ends where it’s running/);
    const one = programEditor(
      model({ programs: [{ ...program, blocks: [program.blocks[0]] }] }),
      "p1",
      today,
    )!;
    expect(one.blocks[0].deleteAsk).toBeNull();
    expect(one.deleteAsk.body).toBe(
      "Sessions you’ve done stay in your history. A link you shared stops working.",
    );
  });
});

describe("Picking a workout for a day", () => {
  const m = {
    workouts: [
      {
        id: "w1",
        name: "Push Day",
        kind: "lift",
        exercises: ["a", "b"],
        time: "40 min",
        icon: null,
        iconColor: null,
      },
    ],
    builtinWorkouts: [
      {
        id: "bw",
        name: "Easy Ride",
        kind: "ride",
        exercises: [],
        time: "30 min",
        icon: null,
        iconColor: null,
      },
    ],
  } as any;

  it("lists your workouts, then built-in ones, matching the search", () => {
    const p = programPicker(m, 2, "");
    expect(p.title).toBe("Add to Tuesday");
    expect(p.days).toBeNull();
    expect(p.groups.map((g) => g.label)).toEqual(["Your workouts", "Built-in"]);
    expect(p.groups[0].items[0].meta).toBe("2 exercises · 40 min");
    expect(programPicker(m, 2, "ride").groups.map((g) => g.label)).toEqual([
      "Built-in",
    ]);
    expect(programPicker(m, 2, "zzz").empty).toBe("No workouts match.");
  });

  it("picks the day too for every week", () => {
    const p = programPicker(m, null, "");
    expect(p.title).toBe("Add to every week");
    expect(p.days!.map((d) => d.label)).toEqual([
      "Sun",
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
    ]);
  });
});
