import {
  FIRST_RUN,
  TOUR_END,
  TOUR_STOPS,
  isFirstRun,
  stopLabel,
  stopNext,
  tourSendOff,
  tourStep,
  tourWelcome,
} from "./stops";

// docs/specs/getting-in.md, rules 6, 8 and 9, and calendar spec rule 11: a new account is welcomed once (customize,
// the tour, or neither); the tour has seven stops and a send-off, passing over a stop whose thing isn't on screen.

test("seven stops, in the web's order, then the send-off", () => {
  expect(TOUR_STOPS.map((s) => s.target)).toEqual([
    "views",
    "add",
    "programs",
    "chronicle",
    "spellbook",
    "progress",
    "profile",
  ]);
  expect(TOUR_END).toBe(8);
  expect(stopLabel(2)).toBe("Stop 2 of 7");
  expect(stopNext(6)).toBe("Next");
  expect(stopNext(7)).toBe("Finish");
});

test("a stop whose thing isn't on screen is passed over, either way", () => {
  const all = () => true;
  expect(tourStep(0, 1, all)).toBe(1);
  expect(tourStep(7, 1, all)).toBe(8);
  expect(tourStep(1, -1, all)).toBe(0);
  // A calendar with workouts has no Start a program: 2 goes to 4, and back from 4 to 2.
  const noPrograms = (t: string) => t !== "programs";
  expect(tourStep(2, 1, noPrograms)).toBe(4);
  expect(tourStep(4, -1, noPrograms)).toBe(2);
  // Nothing on screen: straight to the send-off.
  expect(tourStep(0, 1, () => false)).toBe(8);
});

test("the welcome names them when it can, and offers three ways in", () => {
  expect(tourWelcome("Toni").eyebrow).toBe("Welcome, Toni");
  expect(tourWelcome("").eyebrow).toBe("Welcome");
  expect(tourWelcome("").choices.map((c) => c.title)).toEqual([
    "Customize your experience",
    "Take the tour",
    "Go straight to the app",
  ]);
});

test("the send-off offers the first workout only to an empty calendar", () => {
  expect(tourSendOff(true).body).toBe(
    "Plan your first workout and that day gets a quest. You can take this tour again from Settings.",
  );
  expect(tourSendOff(false).body).toBe(
    "You can take this tour again from Settings.",
  );
});

test("a brand-new account has nothing saved and nothing planned", () => {
  expect(isFirstRun({ workouts: [], entries: [] })).toBe(true);
  expect(isFirstRun({ workouts: [{}], entries: [] })).toBe(false);
  expect(isFirstRun({ workouts: [], entries: [{}] })).toBe(false);
  expect(FIRST_RUN.plan).toBe("Plan your first workout");
});
