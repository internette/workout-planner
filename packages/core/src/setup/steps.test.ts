import type { Model } from "../types";
import {
  kitChoices,
  newSetup,
  noSuggestionText,
  rhythmText,
  setupBeginsText,
  setupFinale,
  setupProfile,
  suggestionCard,
  toggleDay,
  toggleKit,
  toggleTrain,
  trainChoices,
  type SetupDraft,
} from "./steps";
import type { Suggestion } from "./suggest";

// docs/specs/getting-in.md, rule 7: Customize your experience asks five questions, one step at a time, then suggests a
// built-in program from the answers and ends with a send-off. The web app and the phone both use these.

const WED = new Date(2027, 0, 6); // a Wednesday
const draft = (patch: Partial<SetupDraft> = {}): SetupDraft => ({
  ...newSetup(null, "Toni", "pink", WED),
  ...patch,
});

test("a new draft starts from the sign-in name and the defaults, beginning next Sunday", () => {
  const d = newSetup(null, "Toni", "teal", WED);
  expect(d).toMatchObject({
    step: 0,
    name: "Toni",
    accent: "teal",
    was: "teal",
    trains: ["lift"],
    kit: null,
    days: [1, 3, 5],
    minutes: 45,
    start: "2027-01-10",
  });
  // On a Sunday it begins that day.
  expect(newSetup(null, "", "pink", new Date(2027, 0, 10)).start).toBe(
    "2027-01-10",
  );
});

test("it starts from what they said last time", () => {
  const d = newSetup(
    { name: "Star", trains: ["yoga"], equipment: [], days: [2], minutes: 20 },
    "Toni",
    "pink",
    WED,
  );
  expect(d).toMatchObject({
    name: "Star",
    trains: ["yoga"],
    kit: [],
    days: [2],
    minutes: 20,
  });
  expect(setupProfile({ ...d, name: "  " })).toEqual({
    name: null,
    trains: ["yoga"],
    equipment: [],
    days: [2],
    minutes: 20,
  });
});

test("what they train keeps the list's order, with Run/Walk once the database has it", () => {
  const d = draft({ trains: ["yoga"] });
  expect(toggleTrain(d, "lift")).toEqual(["lift", "yoga"]);
  expect(toggleTrain(d, "yoga")).toEqual([]);
  expect(trainChoices(d, false).map((t) => t.value)).not.toContain("run");
  expect(trainChoices(d, true).find((t) => t.value === "yoga")!.on).toBe(true);
});

test("what they have: Just me is bodyweight only, and each choice adds or takes off its equipment", () => {
  expect(kitChoices(draft()).some((k) => k.on)).toBe(false);
  expect(toggleKit(draft({ kit: ["Dumbbells"] }), "Just me")).toEqual([]);
  expect(
    kitChoices(draft({ kit: [] })).find((k) => k.label === "Just me")!.on,
  ).toBe(true);
  const barbell = toggleKit(draft({ kit: [] }), "Barbell");
  expect(barbell).toEqual(expect.arrayContaining(["Barbell", "Weight plate"]));
  expect(toggleKit(draft({ kit: barbell }), "Barbell")).toEqual([]);
});

test("the days stay in order, and the rhythm line says them", () => {
  expect(toggleDay([1, 5], 3)).toEqual([1, 3, 5]);
  expect(toggleDay([1, 3, 5], 3)).toEqual([1, 5]);
  expect(rhythmText(draft())).toBe("3 days a week, about 45 minutes each.");
  expect(rhythmText(draft({ days: [2], minutes: 60 }))).toBe(
    "1 day a week, about an hour each.",
  );
});

test("the suggested program's card, and why there's none", () => {
  const push = {
    name: "Push",
    icon: "h",
  } as unknown as Suggestion["week"][number];
  const card = suggestionCard({
    program: {
      name: "First Steps",
      weeks: 4,
    } as unknown as Suggestion["program"],
    need: ["Dumbbells"],
    days: 3,
    minutes: 40,
    week: [null, push, null, push, null, push, null],
  });
  expect(card.name).toBe("First Steps");
  expect(card.meta).toBe("4 weeks · 3 days a week · ~40 min");
  expect(card.strip[0]).toEqual({
    letter: "S",
    label: "Sunday: Rest",
    icon: null,
  });
  expect(card.strip[1]).toEqual({
    letter: "M",
    label: "Monday: Push",
    icon: "h",
  });
  expect(noSuggestionText(draft())).toMatch(
    /^None of the ready-made programs fits/,
  );
  expect(noSuggestionText(draft({ trains: ["yoga"] }))).toMatch(
    /^The ready-made programs are all lifting/,
  );
});

test("the send-off: name and rank, what's on the calendar, and the first quest", () => {
  const model = {
    entries: [
      {
        m: 0,
        d: 11,
        iso: "2027-01-11",
        av: {
          name: "Push",
          exKey: "w1",
          time: "45 min",
          program: { name: "First Steps" },
        },
      },
    ],
    EXV: { w1: [{}, {}, {}] },
  } as unknown as Pick<Model, "entries" | "EXV">;
  const none = setupFinale(draft(), "Moonlit novice", "Star seeker", model);
  expect(none.name).toBe("Toni, Moonlit novice");
  expect(none.line).toBe(
    "Plan a workout and that day gets a quest. Every exercise you finish moves you toward Star seeker.",
  );
  expect(none.firstQuest).toBeNull();
  const started = draft({
    started: { name: "First Steps", count: 12, first: "2027-01-11" },
  });
  const f = setupFinale(started, "Moonlit novice", "Star seeker", model);
  expect(f.line).toMatch(/^12 sessions are on your calendar\. /);
  expect(f.firstQuest).toMatchObject({
    when: "Your first quest · Mon, Jan 11",
    line: "Push · 3 exercises · 45 min",
  });
  expect(f.firstQuest!.title).toBeTruthy();
  expect(setupBeginsText(started.started!, new Date(2027, 0, 11))).toBe(
    "“First Steps” begins: 12 sessions on your calendar from Jan 11.",
  );
});
