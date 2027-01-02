import { daysThen, firstStartDay, startSheet } from "./programStart";

// docs/specs/programs.md, rules 5 and 11–13. Today is Saturday Jan 2, 2027.
const today = "2027-01-02";
const bench = { name: "Bench Press", sets: "3 × 8", weight: "100 lb" };
const workout = (
  id: string,
  name: string,
  days: number[],
  list: any[] = [],
) => ({
  id,
  name,
  icon: null,
  iconColor: null,
  days,
  week: null,
  list,
});
const strong = {
  id: "p1",
  name: "Strong",
  blocks: [
    {
      id: "b1",
      name: "",
      weeks: 2,
      byWeek: false,
      workouts: [workout("a", "Upper", [1, 3], [bench])],
    },
  ],
};
const miles = {
  id: "p2",
  name: "Miles",
  blocks: [
    {
      id: "b2",
      name: "",
      weeks: 8,
      byWeek: false,
      workouts: [workout("r", "Run", [1, 5])],
    },
  ],
};
const milesRun = {
  id: "r9",
  programId: "p2",
  name: "Miles",
  snapshot: null,
  start: "2026-12-27",
  startBlock: 0,
  end: "2027-02-20",
  ended: false,
  endedOn: null,
  pushes: [],
};
const model = (more: any = {}) =>
  ({
    programs: [strong],
    programRuns: [],
    entries: [],
    setLog: {},
    builtinPrograms: [],
    builtinWorkouts: [],
    ...more,
  }) as any;

describe("Start program (rule 11)", () => {
  it("offers the coming Sunday first, and never a day gone by", () => {
    expect(firstStartDay(new Date(2027, 0, 2))).toBe("2027-01-03");
    expect(
      startSheet(model(), "p1", today, { date: "2026-12-01", block: 0 })!.date,
    ).toBe(today);
  });

  it("says when it runs and what it puts on the calendar", () => {
    const s = startSheet(model(), "p1", today, {
      date: "2027-01-03",
      block: 0,
    })!;
    expect(s.title).toBe("Start Strong");
    expect(s.summary).toBe("Jan 3 – Jan 16 · 2 weeks, 4 sessions");
    expect(s.blocks).toBeNull();
    expect(s.week).toBeNull();
    expect(s.clash).toBeNull();
    expect(s.canStart).toBe(true);
    expect(s.send).toEqual({
      programId: "p1",
      date: "2027-01-03",
      block: 0,
      days: null,
    });
    expect(s.doneText(4, "2027-01-04", false)).toBe(
      "“Strong” begins: 4 sessions on your calendar from Jan 4.",
    );
  });

  it("won't start a program with nothing in it", () => {
    const empty = {
      ...strong,
      blocks: [{ ...strong.blocks[0], workouts: [] }],
    };
    const s = startSheet(model({ programs: [empty] }), "p1", today, {
      date: "2027-01-03",
      block: 0,
    })!;
    expect(s.canStart).toBe(false);
    expect(s.whyNot).toBe(
      "Add workouts to it first: it has nothing to put on the calendar.",
    );
  });

  it("starts a built-in program by its own name (rule 5)", () => {
    const m = model({
      programs: [],
      builtinPrograms: [
        {
          id: "bp",
          name: "Splits",
          notes: "",
          weeks: 1,
          blocks: [
            { name: "", weeks: 1, days: [["Stretch"], [], [], [], [], [], []] },
          ],
        },
      ],
      builtinWorkouts: [
        {
          id: "w1",
          name: "Stretch",
          icon: null,
          minutes: 20,
          list: [],
          builtin: true,
          category: "",
        },
      ],
    });
    const s = startSheet(m, "builtin:bp", today, {
      date: "2027-01-03",
      block: 0,
    })!;
    expect(s.builtin).toBe(true);
    expect(s.summary).toBe("Jan 3 – Jan 9 · 1 week, 1 session");
    expect(
      startSheet(m, "nope", today, { date: "2027-01-03", block: 0 }),
    ).toBeNull();
  });
});

describe("Running two at once (rule 13)", () => {
  const two = model({ programs: [strong, miles], programRuns: [milesRun] });

  it("knows which weekdays the other program has then", () => {
    expect([...daysThen(miles as any, milesRun, today).keys()].sort()).toEqual([
      1, 5,
    ]);
  });

  it("moves to the free days on a shared day, unless both are kept", () => {
    const s = startSheet(two, "p1", today, { date: "2027-01-03", block: 0 })!;
    expect(s.clash).toMatchObject({
      title: "Mon is taken by Miles",
      value: "move",
      bothNote: "Two workouts on Mon.",
    });
    expect(s.send.days).toEqual([0, 2, 3, 4, 6]);
    expect(s.week![1].flag).toBe(false);

    const both = startSheet(two, "p1", today, {
      date: "2027-01-03",
      block: 0,
      both: true,
    })!;
    expect(both.clash!.value).toBe("both");
    expect(both.send.days).toBeNull();
    expect(both.week![1]).toMatchObject({
      letter: "M",
      label: "Monday: Run and Upper",
      flag: true,
    });
    expect(both.weekNote).toBe("Your week with Miles. Ringed days have both.");
  });

  it("asks for enough days to fit", () => {
    const s = startSheet(two, "p1", today, {
      date: "2027-01-03",
      block: 0,
      days: [2],
    })!;
    expect(s.canStart).toBe(false);
    expect(s.whyNot).toBe("It needs 2 days a week: pick 1 more.");
    expect(s.clash!.daysNoteTone).toBe("danger");
  });

  it("just says the other runs then too without shared days", () => {
    const apart = {
      ...miles,
      blocks: [{ ...miles.blocks[0], workouts: [workout("r", "Run", [5])] }],
    };
    const s = startSheet(
      model({ programs: [strong, apart], programRuns: [milesRun] }),
      "p1",
      today,
      { date: "2027-01-03", block: 0 },
    )!;
    expect(s.clash).toBeNull();
    expect(s.overlap).toBe("“Miles” runs then too, on other days.");
  });
});

describe("Pick up where you left off? (rule 12)", () => {
  it("offers the lifts that were different last time", () => {
    const m = model({
      entries: [{ iso: "2026-12-30", av: { id: "e1" } }],
      setLog: {
        e1: {
          "Bench Press": [
            { w: 110, r: 8 },
            { w: 110, r: 8 },
            { w: 110, r: 8 },
          ],
        },
      },
    });
    const s = startSheet(m, "p1", today, { date: "2027-01-03", block: 0 })!;
    expect(s.offers.map((o) => o.last)).toEqual(["3 × 8 · 110 lb"]);
    expect(s.doneText(4, null, true)).toBe(
      "“Strong” begins: 4 sessions on your calendar from Jan 3, starting from your last numbers ✨",
    );
  });
});
