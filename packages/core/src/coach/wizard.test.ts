import { cleanAnswers, type ProgramDraft } from "../programDraft";
import {
  GOALS_STEP,
  blockLines,
  canNext,
  coachLeft,
  draftDayIcon,
  freshLine,
  startingAnswers,
  summaryRows,
  wizardFlow,
  workoutMeta,
} from "./wizard";

// docs/specs/coach.md, "The program wizard" (rules 21 to 31), "Recommended from your training" (rules 36 to 38) and
// "Your goals in the program" (rule 45): the steps, where answers start, the summary and the look-over's lines.

test("six steps, or seven with goals; from the training, only goals, equipment and the summary", () => {
  expect(wizardFlow(false, false)).toEqual([1, 2, 3, 4, 5, 6]);
  expect(wizardFlow(false, true)).toEqual([1, GOALS_STEP, 2, 3, 4, 5, 6]);
  expect(wizardFlow(true, false)).toEqual([3, 6]);
  expect(wizardFlow(true, true)).toEqual([GOALS_STEP, 3, 6]);
  expect(freshLine(true)).toBe("Answer seven questions.");
});

test("answers start from Customize your experience, else the last ones given", () => {
  const a = startingAnswers(null, {
    days: [1, 3, 5],
    minutes: 60,
    equipment: ["Dumbbells"],
    trains: ["lift", "stretch"],
  });
  expect(a.days).toEqual([1, 3, 5]);
  expect(a.minutes).toBe(60);
  expect(a.equipment).toEqual(["Dumbbells"]);
  expect(a.goals).toEqual(["strength", "mobility"]);
  expect(a.warmup).toBe(true);
  const last = cleanAnswers({ days: [2], goals: ["muscle"] });
  expect(startingAnswers(last, { days: [1, 3, 5] }).days).toEqual([2]);
});

test("a saved profile with nothing set yet starts from the defaults", () => {
  const a = startingAnswers(null, {
    days: null,
    minutes: null,
    equipment: null,
    trains: null,
  });
  expect(a.days.length).toBeGreaterThan(0);
  expect(a.minutes).toBeGreaterThan(0);
  expect(a.goals).toEqual(["strength"]);
});

test("Next needs a goal on step 1, a day on step 2 and days for each other training", () => {
  const a = cleanAnswers({ days: [1], goals: ["strength"] });
  expect(canNext(1, { ...a, goals: [] })).toBe(false);
  expect(canNext(2, { ...a, days: [] })).toBe(false);
  expect(
    canNext(4, {
      ...a,
      cross: [{ what: "climbing", days: [], hard: false, onCalendar: false }],
    }),
  ).toBe(false);
  expect(canNext(3, a)).toBe(true);
});

test("the summary says each step's answers and goes back to it", () => {
  const a = cleanAnswers({
    days: [1, 4],
    minutes: 45,
    weeks: 8,
    goals: ["strength"],
    experience: "months",
    equipment: [],
    warmup: true,
    stretching: "after",
  });
  const rows = summaryRows(a, false);
  expect(rows[0]).toEqual(["For", "Get stronger · a few months", 1]);
  expect(rows[1]).toEqual(["When", "Mon, Thu · 45 min · 8 weeks", 2]);
  expect(rows[2]).toEqual(["Equipment", "Just me (bodyweight only)", 3]);
  expect(rows[3]).toEqual(["Also training", "Nothing else", 4]);
  expect(rows[4][1]).toBe("Warm-up first · a cool-down after each workout");
  expect(summaryRows(a, true)[1]).toEqual(["Goals", "None", GOALS_STEP]);
});

test("coach requests left, and none", () => {
  expect(coachLeft(3)).toBe("Uses 1 coach request · 3 left today");
  expect(coachLeft(0)).toBe("No coach requests left today");
  expect(coachLeft(null)).toBe("");
});

test("the look-over's block headings, climb and workout lines", () => {
  const d = {
    name: "Strong start",
    summary: "",
    workouts: [
      { name: "Push", minutes: 45, exercises: [] },
      { name: "Warm-up", minutes: 10, warmup: true, exercises: [] },
    ],
    blocks: [
      {
        name: "Base",
        weeks: 4,
        by_week: false,
        climb_lb: 0,
        climb_every: 1,
        days: [{ day: 1, workouts: ["Push"] }],
      },
      {
        name: "Build",
        weeks: 1,
        by_week: true,
        climb_lb: 5,
        climb_every: 2,
        days: [
          { day: 1, workouts: ["Warm-up", "Push"] },
          { day: 4, workouts: ["Push"] },
        ],
      },
    ],
  } as unknown as ProgramDraft;
  expect(blockLines(d, 0)).toEqual({
    title: "Base · weeks 1–4",
    kind: "Same every week",
    climb: "",
  });
  expect(blockLines(d, 1)).toEqual({
    title: "Build · week 5",
    kind: "Week by week",
    climb: "Weights go up 5 lb every 2 weeks.",
  });
  expect(workoutMeta(d, 1, d.workouts[0])).toBe(" · Mon, Thu · 45 min");
  expect(workoutMeta(d, 1, d.workouts[1])).toBe(" · Mon · 10 min · warm-up");
  expect(draftDayIcon([d.workouts[1]])).toBe("");
  expect(draftDayIcon(d.workouts)).toBe("h");
});
