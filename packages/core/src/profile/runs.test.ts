import type { SharedProgram } from "../sharedProgram";
import type { Model, ProgramRun } from "../types";
import {
  programRunPage,
  programRunsPage,
  RUNS_EMPTY,
  runAddedText,
} from "./runs";

// docs/specs/programs.md, History (rules 28–29) and Add a program (rule 14's button): Your programs and a run's page,
// worked out from the plan alone, for the web app and the phone.

const TODAY = "2027-01-06";
const lift = (name: string, n: number) => ({
  name,
  kind: "lift" as const,
  minutes: 45,
  icon: "h",
  iconColor: null,
  notes: "",
  warmup: false,
  stretch: false,
  yoga: false,
  ride: null,
  exercises: Array.from({ length: n }, (_, i) => ({
    name: "Ex " + (i + 1),
    sets: "3 × 8",
    weight: "40 lb",
    rest: "60 sec",
    i: "h",
    areas: [],
  })),
});
// Two workouts, Mon and Thu, over one 4-week block: 8 sessions.
const program = (name = "Base"): SharedProgram =>
  ({
    v: 2,
    by: null,
    workouts: [lift("Push", 2), lift("Pull", 3)],
    blocks: [{ name, weeks: 4, days: [[], [0], [], [], [1], [], []] }],
  }) as unknown as SharedProgram;
const run = (id: string, x: Partial<ProgramRun>): ProgramRun => ({
  id,
  programId: null,
  name: "Run " + id,
  snapshot: program(),
  start: "2026-12-06",
  startBlock: 0,
  end: "2027-01-02",
  ended: false,
  endedOn: null,
  pushes: [],
  ...x,
});
const sessions = (runId: string, done: number, open = 0) =>
  Array.from({ length: done + open }, (_, i) => ({
    iso: "2026-12-0" + ((i % 9) + 1),
    av: { name: "Push", s: i < done ? "c" : "p", program: { runId } },
  }));
const model = (
  runs: ProgramRun[],
  entries: unknown[] = [],
  programs: unknown[] = [],
) =>
  ({ programRuns: runs, entries, programs }) as unknown as Pick<
    Model,
    "programRuns" | "entries" | "programs"
  >;

describe("Your programs (rule 28)", () => {
  it("says so when none has run, and offers to start one", () => {
    const v = programRunsPage(model([]), TODAY);
    expect(v.empty).toBe(true);
    expect(v.addLabel).toBe("Start a program");
    expect(RUNS_EMPTY).toMatch(/^None run yet\./);
  });

  it("lists the running one first, then the ones done, newest first, with a summary line", () => {
    const live = run("a", {
      programId: "p1",
      start: "2026-12-27",
      end: "2027-01-23",
    });
    const older = run("b", { end: "2026-11-28", start: "2026-11-01" });
    const newer = run("c", { end: "2026-12-26", start: "2026-11-29" });
    const v = programRunsPage(
      model(
        [older, live, newer],
        [...sessions("c", 7), ...sessions("b", 2)],
        [{ id: "p1", blocks: [] }],
      ),
      TODAY,
    );
    expect(v.running.map((r) => r.key)).toEqual(["a"]);
    expect(v.done.map((r) => r.key)).toEqual(["c", "b"]);
    expect(v.summary).toBe("3 programs run · 1 arc complete · 9 sessions done");
    expect(v.addLabel).toBe("Add a program");
    // A running one opens its program; one that's done, its own page.
    expect(v.running[0]).toMatchObject({
      status: "week 2 of 4",
      statusTone: "accent",
      programId: "p1",
    });
    expect(v.done[0].programId).toBeNull();
  });

  it("counts a run past its end as complete only with three in four sessions done", () => {
    const v = programRunsPage(
      model(
        [run("a", {}), run("b", {})],
        [...sessions("a", 6), ...sessions("b", 5)],
      ),
      TODAY,
    );
    const byKey = Object.fromEntries(v.done.map((r) => [r.key, r]));
    expect(byKey.a).toMatchObject({
      status: "Arc complete",
      done: 6,
      total: 8,
      pct: 75,
      statusTone: "muted",
    });
    expect(byKey.b.status).toBe("Left unfinished");
  });

  it("says how many of its weeks a run ended early lasted", () => {
    const v = programRunsPage(
      model([run("a", { ended: true, endedOn: "2026-12-19" })]),
      TODAY,
    );
    expect(v.done[0].dates).toBe("Dec 6 – Dec 19 · 2 of 4 weeks");
  });

  it("leaves out a run with nothing kept of its program", () => {
    expect(
      programRunsPage(
        model([run("a", { snapshot: null, programId: "gone" })]),
        TODAY,
      ).empty,
    ).toBe(true);
  });
});

describe("a run’s page (rule 29)", () => {
  it("shows a finished run as it ran, with its moment", () => {
    const v = programRunPage(
      model([run("a", {})], sessions("a", 8)),
      "a",
      TODAY,
    )!;
    expect(v.eyebrow).toBe("Dec 6 – Jan 2");
    expect(v.complete).toBe(
      "“Run a” is done: 8 of 8 sessions. Every one of them is in you now.",
    );
    expect(v.chips).toEqual(["4 weeks", "2 days a week", "8 of 8 done"]);
    expect(v.bar).toEqual([{ name: "Base", length: 4 }]);
    const b = v.blocks[0];
    expect(b.range).toBe("Weeks 1–4 · 2 workouts, 2 days a week");
    expect(b.strip[1]).toMatchObject({
      letter: "M",
      label: "Monday: Push",
      icon: "h",
    });
    expect(b.strip[0]).toMatchObject({ label: "Sunday: Rest", icon: null });
    expect(b.workouts[1]).toMatchObject({
      name: "Pull",
      meta: "Thu · 3 exercises · ~45 min",
    });
    expect(b.workouts[1].lines).toHaveLength(3);
    expect(b.workouts[1].lines[0]).toMatch(/^Ex 1 — 3.×.8.·.40.lb/);
  });

  it("says a run was left unfinished in its eyebrow, without the moment", () => {
    const v = programRunPage(
      model([run("a", { ended: true, endedOn: "2026-12-19" })]),
      "a",
      TODAY,
    )!;
    expect(v.eyebrow).toBe("Left unfinished · Dec 6 – Dec 19");
    expect(v.complete).toBe("");
  });

  it("is null for a run that isn’t kept", () => {
    expect(programRunPage(model([]), "x", TODAY)).toBeNull();
  });

  it("says where the copy went after Add to my programs", () => {
    expect(runAddedText("Base")).toBe(
      "“Base” is in your programs. Change it, or start it from here.",
    );
  });
});
