import { planFromRows } from "../plan/build";
import type { PlanRows } from "../plan/reads";
import { isDone } from "../streak/now";
import type { BossFight } from "../boss/derive";
import { FINDS } from "./catalog";
import {
  charmDay,
  plannedDaysOf,
  startedToday,
  type CharmDayInput,
} from "./today";

// docs/specs/moonwalk.md, rules 11–14: one charm a day, picked on the Day view; the picker preselects a recommended
// charm (boss charms first during a fight) and can be changed until the charm starts working. Nothing is spent on its
// own. Streak Ward covers a missed planned day; Moon Shift a day missed this week.

const ALL = ["Lat Pulldown", "Seated Row", "Face Pull"];
const ex = (id: string, name: string) => ({
  id,
  workout_id: "w1",
  name,
  sets: "4 × 8",
  reps: 8,
  weight_value: 40,
  weight_unit: "lb",
  rest_seconds: 60,
});
const session = (
  id: string,
  date: string,
  x: Record<string, unknown> = {},
) => ({ id, workout_id: "w1", scheduled_date: date, status: "planned", ...x });
const done = (id: string, date: string) =>
  session(id, date, { done_exercises: ALL, status: "completed" });
const charm = (id: string, key: string, x: Record<string, unknown> = {}) => ({
  id,
  kind: "charm",
  charm: key,
  created_at: "2027-01-01",
  ...x,
});

function model(
  plan: unknown[],
  today: string,
  charms: unknown[],
  found: unknown[] = [],
) {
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
    foundRows: found,
    charmRows: charms,
  } as unknown as PlanRows;
  const [y, m, d] = today.split("-").map(Number);
  return planFromRows(rows, new Date(y, m - 1, d), "#D63479").model;
}

// Wednesday Jan 6 2027.
const WED = "2027-01-06";
function day(m: ReturnType<typeof model>, x: Partial<CharmDayInput> = {}) {
  const d = (av: Parameters<typeof isDone>[1]) => isDone(m, av);
  return charmDay({
    model: m,
    todayIso: WED,
    hour: 8,
    fight: null,
    todayPlan: 0,
    days: plannedDaysOf(m, WED, d),
    shielded: new Set(),
    started: startedToday(m, WED, d),
    declinedWard: false,
    pick: null,
    ...x,
  });
}
const fight: BossFight = {
  k: 0,
  hp: 600,
  dealt: 100,
  daysLeft: 4,
  escapes: 0,
  lastLeft: 0,
  glassed: false,
  banner: false,
};

describe("today’s charm", () => {
  it("isn’t shown to someone with no charm held or in use", () => {
    expect(day(model([session("a", WED)], WED, [])).show).toBe(false);
  });

  it("recommends a held charm from the day’s workouts: XP first with no fight", () => {
    const v = day(
      model([session("a", WED)], WED, [
        charm("c1", "twin-moon"),
        charm("c2", "iron-edge"),
      ]),
    );
    expect(v.show).toBe(true);
    expect(v.rec?.key).toBe("twin-moon");
    expect(v.rec?.reason).toMatch(/^Lifting day with no boss fight/);
  });

  it("puts boss charms first during a fight", () => {
    const v = day(
      model([session("a", WED)], WED, [
        charm("c1", "twin-moon"),
        charm("c2", "iron-edge"),
      ]),
      { fight, todayPlan: 170 },
    );
    expect(v.rec?.key).toBe("iron-edge");
  });

  it("spends nothing on its own: Use saves the recommended charm, and says so", () => {
    const v = day(model([session("a", WED)], WED, [charm("c1", "twin-moon")]));
    expect(v.used).toBeNull();
    expect(v.useRec()).toEqual({
      save: {
        rowId: "c1",
        usedFor: null,
        made: null,
        text: "Twin Moon is today’s charm.",
      },
    });
  });

  it("can be changed until the first set is ticked", () => {
    const inUse = [
      charm("c1", "twin-moon", { used_at: "2027-01-06", used_day: WED }),
    ];
    expect(day(model([session("a", WED)], WED, inUse)).canChange).toBe(true);
    const ticked = day(
      model(
        [session("a", WED, { done_exercises: ["Lat Pulldown"] })],
        WED,
        inUse,
      ),
    );
    expect(ticked.used?.key).toBe("twin-moon");
    expect(ticked.canChange).toBe(false);
  });

  it("asks the Streak Ward question when yesterday was missed with a streak to keep, covering yesterday", () => {
    const plan = [
      done("a", "2027-01-02"),
      done("b", "2027-01-03"),
      done("c", "2027-01-04"),
      session("m", "2027-01-05"),
      session("t", WED),
    ];
    const v = day(
      model(plan, WED, [charm("w", "streak-ward"), charm("t", "twin-moon")]),
    );
    expect(v.ward).toEqual({ streak: 3, held: 1 });
    expect(v.spend("streak-ward")?.usedFor).toBe("2027-01-05");
    // Let it go, keep today's charm: the ward isn't recommended again today.
    const no = day(
      model(plan, WED, [charm("w", "streak-ward"), charm("t", "twin-moon")]),
      { declinedWard: true },
    );
    expect(no.ward).toBeNull();
    expect(no.rec?.key).toBe("twin-moon");
  });

  it("doesn’t ask when the week’s free shield already covers yesterday", () => {
    const plan = [
      done("a", "2027-01-02"),
      done("b", "2027-01-03"),
      done("c", "2027-01-04"),
      session("m", "2027-01-05"),
      session("t", WED),
    ];
    const n = Math.round(Date.UTC(2027, 0, 5) / 864e5);
    expect(
      day(model(plan, WED, [charm("w", "streak-ward")]), {
        shielded: new Set([n]),
      }).ward,
    ).toBeNull();
  });

  it("opens the picker for a charm that makes a Find, and asks for what it makes first", () => {
    const bright = FINDS.find((f) => f.rarity === "bright")!;
    const m = model(
      [],
      WED,
      [charm("r", "mirror-shard")],
      [
        {
          id: "f1",
          find_id: bright.id,
          source: "pouch",
          found_at: "2027-01-01",
        },
      ],
    );
    const open = day(m, { pick: { key: "mirror-shard" } });
    expect(open.picker.targetLabel).toBe("Find to copy");
    expect(open.picker.why).toBe("Pick a Find to copy first.");
    const chosen = day(m, {
      pick: { key: "mirror-shard", target: String(bright.id) },
    });
    expect(chosen.picker.why).toBe("");
    expect(chosen.spend("mirror-shard")?.text).toBe(
      "Mirror Shard is today’s charm: " +
        bright.name +
        " made and it’s in your satchel.",
    );
  });

  it("says why nothing is recommended", () => {
    expect(day(model([], WED, [charm("c1", "twin-moon")])).rest).toBe(
      "Rest day, save your charm.",
    );
  });
});
