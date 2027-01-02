import { endWords, movedText, moveSheet, pushSheet } from "./programRun";

// docs/specs/programs.md, rules 10 and 15–22. Today is Saturday Jan 2, 2027; the run started Sunday Dec 27, so its
// week is Dec 27 – Jan 2 and its next week starts Sunday Jan 3.
const today = "2027-01-02";
const run = { id: "r1", start: "2026-12-27", startBlock: 0, end: "2027-01-23" };
const entry = (
  id: string,
  iso: string,
  more: { s?: string; runId?: string; program?: string } = {},
) =>
  ({
    m: 0,
    d: 0,
    iso,
    av: {
      id,
      name: id,
      s: more.s ?? "p",
      icon: null,
      iconColor: null,
      program: {
        runId: more.runId ?? "r1",
        programId: "p",
        name: more.program ?? "Strong",
        block: "Base",
        week: 1,
        weeks: 4,
      },
    },
  }) as any;
const blocks = [
  { id: "b1", name: "Base", weeks: 2, byWeek: false, workouts: [] },
  { id: "b2", name: "Build", weeks: 2, byWeek: false, workouts: [] },
] as any;

describe("Change start (rule 10)", () => {
  it("lays the whole run out again from the new day, block by block", () => {
    const m = moveSheet(blocks, run, "2027-01-10");
    expect(m.summary).toBe("Jan 10 – Feb 6 · 4 weeks");
    expect(m.lands).toBe("Base Jan 10 – Jan 23 · Build Jan 24 – Feb 6");
    expect(m.changed).toBe(true);
    expect(moveSheet(blocks, run, run.start).changed).toBe(false);
  });

  it("says when its next session is once moved", () => {
    expect(movedText("Strong", "2027-01-10", "2027-01-11")).toBe(
      "“Strong” starts Jan 10 now: its next session is Jan 11.",
    );
    expect(movedText("Strong", "2027-01-10", null)).toBe(
      "“Strong” starts Jan 10 now.",
    );
  });
});

describe("End program (rule 10)", () => {
  it("asks first, and says what stays", () => {
    expect(endWords("Strong")).toMatchObject({
      title: "End “Strong” here?",
      label: "End program",
      done: "“Strong” ended. What you did stays yours.",
    });
  });
});

describe("Push it back (rules 15–21)", () => {
  const model = {
    entries: [
      entry("legs", "2026-12-28", { s: "c" }),
      entry("push", "2026-12-30"),
      entry("pull", "2027-01-04"),
      entry("run", "2027-01-11", { runId: "r2", program: "Miles" }),
    ],
  };

  it("offers what was missed this week first, then today and next week (rule 16)", () => {
    const m = pushSheet(model, { name: "Strong" }, run, today, {
      from: null,
      weeks: 1,
    });
    expect(m.choices.map((c) => c.value)).toEqual(["missed", "today", "next"]);
    expect(m.choices[0].note).toBe(
      "push on Wed, Dec 30, and everything after it",
    );
    expect(m.from).toBe("2026-12-30");
  });

  it("moves only workouts still to do, by whole weeks, and says the new end (rules 17–20)", () => {
    const m = pushSheet(model, { name: "Strong" }, run, today, {
      from: "missed",
      weeks: 1,
    });
    expect(m.summary).toBe("2 workouts move a week later.");
    expect(m.detail).toBe(
      "push is now Wed, Jan 6. Ends Sat, Jan 30 instead of Jan 23.",
    );
    expect(m.saveLabel).toBe("Push back a week");
    // This week shows the done one where it is; next week has the moved one ringed.
    expect(m.strips[0].days[1]).toMatchObject({
      label: "Monday, Dec 28: legs, done",
      flag: false,
    });
    expect(m.strips[1].days[3]).toMatchObject({
      label: "Wednesday, Jan 6: push, moved here",
      flag: true,
    });
  });

  it("says when another program has a workout on a day one lands on, and leaves it be (rule 20)", () => {
    const m = pushSheet(model, { name: "Strong" }, run, today, {
      from: "next",
      weeks: 1,
    });
    expect(m.summary).toBe("1 workout moves a week later.");
    expect(m.shared).toBe(
      "Mon will also have “Miles”, which stays where it is.",
    );
  });

  it("keeps How long between 1 and 4 weeks (rule 15)", () => {
    const m = pushSheet(model, { name: "Strong" }, run, today, {
      from: "today",
      weeks: 9,
    });
    expect(m.weeks).toBe(4);
    expect(m.canMore).toBe(false);
    expect(m.strips[1].label).toBe("In 4 weeks");
  });

  it("says what saving did, with Undo putting them back (rule 21)", () => {
    const m = pushSheet(model, { name: "Strong" }, run, today, {
      from: "missed",
      weeks: 2,
    });
    expect(
      m.savedText({ pushId: "n1", ids: ["push", "pull"], first: "2027-01-13" }),
    ).toBe("“Strong” is 2 weeks later now. Next up: push on Wed, Jan 13.");
    expect(m.savedText({ pushId: null, ids: [], first: null })).toBe(
      "Nothing of “Strong” is left to push from then, so nothing moved.",
    );
    expect(m.undoneText).toBe("“Strong” is back on its days.");
  });
});
