import { ACHIEVEMENTS } from "./achievements/catalog";
import { planFromRows } from "./plan/build";
import type { PlanRows } from "./plan/reads";
import { RANK_LADDER } from "./constants";
import { earnedRows } from "./ceremonies";
import { earnedBetween, rankUpWords } from "./earnedBetween";

// Ranks-and-rewards spec, rule 21c: Workout sealed lists what the workout earned, worked out on the phone from the plan
// just before and just after Finish.

const TODAY = "2027-01-06";
const ALL = ["Lat Pulldown", "Seated Row", "Face Pull"];
const ex = (id: string, name: string) => ({
  id,
  workout_id: "w1",
  name,
  sets: 3,
  reps: 8,
  weight_value: 40,
  weight_unit: "lb",
  rest_seconds: 60,
});
function model(plan: unknown[]) {
  const rows = {
    workouts: [
      { id: "w1", name: "Pull day", kind: "lift", duration_minutes: 45 },
    ],
    exercises: [
      ex("e1", "Lat Pulldown"),
      ex("e2", "Seated Row"),
      ex("e3", "Face Pull"),
    ],
    plan,
    diary: [],
    library: [],
    builtins: [],
    builtinWorkoutRows: [],
    repeatDaysProbe: { error: false },
    weeksProbe: { error: false },
    programRows: [],
    blockRows: [],
    runRows: [],
    builtinProgramRows: [],
    profileRows: [],
    foundRows: null,
    charmRows: null,
  } as unknown as PlanRows;
  return planFromRows(rows, new Date(2027, 0, 6), "#D63479").model;
}
const session = (id: string, date: string) => ({
  id,
  workout_id: "w1",
  scheduled_date: date,
  status: "planned",
});
const done = (id: string, date: string) => ({
  ...session(id, date),
  done_exercises: ALL,
  status: "completed",
});

it("lists a first finished workout's first achievement", () => {
  const { earned } = earnedBetween(
    model([session("a", TODAY)]),
    model([done("a", TODAY)]),
    TODAY,
  );
  expect(earned.rank).toBeUndefined();
  expect(earned.achievements?.length).toBeGreaterThan(0);
  // Each keeps its place in the catalog, for its ceremony.
  earned.achievements?.forEach((a) =>
    expect(ACHIEVEMENTS[a.ix!].name).toBe(a.name),
  );
  expect(earnedRows(earned, { rank: "", nextRank: "", boss: "" })[0].key).toBe(
    "achievements",
  );
});

it("lists a new rank once the workout that reaches it is finished, naming the next one", () => {
  const day = (n: number) => "2026-12-" + String(n).padStart(2, "0");
  let found = false;
  for (let n = 1; n <= 30 && !found; n++) {
    const past = Array.from({ length: n - 1 }, (_, i) =>
      done("p" + i, day(i + 1)),
    );
    const r = earnedBetween(
      model([...past, session("t", TODAY)]),
      model([...past, done("t", TODAY)]),
      TODAY,
    );
    if (!r.earned.rank) continue;
    found = true;
    const ix = RANK_LADDER.findIndex((x) => x.name === r.names.rank);
    expect(ix).toBeGreaterThan(0);
    expect(r.rankIx).toBe(ix);
    expect(earnedRows(r.earned, r.names)[0]).toEqual({
      key: "rank",
      title: "New rank: " + r.names.rank,
      meta: "On to " + RANK_LADDER[ix + 1].name,
    });
  }
  expect(found).toBe(true);
});

it("lists nothing when nothing changed", () => {
  const m = model([done("a", "2027-01-04"), session("b", TODAY)]);
  const { earned } = earnedBetween(m, m, TODAY);
  expect(earnedRows(earned, { rank: "x", nextRank: "y", boss: "z" })).toEqual(
    [],
  );
});

it("only counts achievements reached by this workout, not ones already held", () => {
  const before = model([done("a", "2027-01-04"), session("b", TODAY)]);
  const after = model([done("a", "2027-01-04"), done("b", TODAY)]);
  const once =
    earnedBetween(
      model([session("a", "2027-01-04")]),
      before,
      TODAY,
    ).earned.achievements?.map((a) => a.name) ?? [];
  const now =
    earnedBetween(before, after, TODAY).earned.achievements?.map(
      (a) => a.name,
    ) ?? [];
  now.forEach((n) => expect(once).not.toContain(n));
});

// Ranks-and-rewards spec, rule 5: the new rank's transformation, in the web's words.
describe("the rank-up transformation's words", () => {
  it("names the rank, where it sits on the ladder and the next one", () => {
    expect(rankUpWords(1)).toEqual({
      eyebrow: "New rank",
      title: RANK_LADDER[1].name,
      detail:
        "Rank 2 of " +
        RANK_LADDER.length +
        " · On to " +
        RANK_LADDER[2].name +
        ".",
      color: RANK_LADDER[1].color,
    });
  });
  it("at the top, names what comes next the ladder's own way", () => {
    const top = RANK_LADDER.length - 1;
    expect(rankUpWords(top)?.detail).toBe(
      "Rank " +
        RANK_LADDER.length +
        " of " +
        RANK_LADDER.length +
        " · On to " +
        RANK_LADDER[top].next +
        ".",
    );
  });
  it("has nothing for a rank that isn't on the ladder", () => {
    expect(rankUpWords(-1)).toBeNull();
    expect(rankUpWords(RANK_LADDER.length)).toBeNull();
  });
});
