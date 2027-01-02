import { planFromRows } from "../plan/build";
import type { PlanRows } from "../plan/reads";
import { questSeed } from "../helpers";
import { questsPage } from "./quests";

// docs/specs/profile-and-settings.md, rule 3: the Quests page. A day with something planned has one quest, cleared
// once every session on it is done.

const TODAY = "2027-01-06"; // a Wednesday; this week runs Sun Jan 3 to Sat Jan 9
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
const session = (
  id: string,
  date: string,
  x: Record<string, unknown> = {},
) => ({
  id,
  workout_id: "w1",
  scheduled_date: date,
  status: "planned",
  ...x,
});
const done = (id: string, date: string) =>
  session(id, date, { done_exercises: ALL, status: "completed" });

describe("the Quests page (rule 3)", () => {
  it("lists this week's quests by day, days ahead too, and counts the cleared ones", () => {
    const v = questsPage(
      model([
        done("a", "2027-01-04"),
        session("b", "2027-01-06"),
        session("c", "2027-01-08"),
      ]),
      TODAY,
    );
    expect(v.week.map((q) => [q.day, q.done])).toEqual([
      ["MON", true],
      ["WED", false],
      ["FRI", false],
    ]);
    expect(v.week[0].name).toBe(questSeed(4, 0).title);
    expect(v.week[0].aria).toBe(
      "Monday: " + questSeed(4, 0).title + ", cleared",
    );
    expect(v.weekLabel).toBe("1 of 3 cleared");
  });

  it("counts quests cleared all time up to today, not days ahead, with the five cleared most", () => {
    const v = questsPage(
      model([
        done("a", "2026-12-20"),
        done("b", "2027-01-04"),
        session("c", "2027-01-05"),
        session("d", "2027-01-08"),
      ]),
      TODAY,
    );
    expect(v.clearedLabel).toBe("2 of 3");
    expect(v.clearedPct).toBe(67);
    expect(v.stats.reduce((n, s) => n + Number(s.count), 0)).toBe(2);
    expect(v.stats[0].tone).toBe("accent");
    expect(v.hasQuests).toBe(true);
  });

  it("a day is cleared only when every session on it is done", () => {
    const v = questsPage(
      model([done("a", "2027-01-04"), session("b", "2027-01-04")]),
      TODAY,
    );
    expect(v.week[0].done).toBe(false);
    expect(v.clearedLabel).toBe("0 of 1");
  });

  it("has nothing before the first quest", () => {
    const v = questsPage(model([]), TODAY);
    expect(v.week).toEqual([]);
    expect(v.hasQuests).toBe(false);
    expect(v.stats).toEqual([]);
  });
});
