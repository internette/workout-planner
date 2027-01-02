import type { SharedProgram } from "../sharedProgram";
import {
  nameToShow,
  pdfButton,
  shareButton,
  shareIntro,
  shareLink,
  sharedCopy,
  sharedLine,
  shareReady,
  shareTitle,
} from "./share";

// docs/specs/programs.md, rules 29–31: one link per program (or run), updated to show it as it is now, with notes
// and the person's name only when chosen; the phone's Share sheet (phone-app spec) uses the same words.

const program = (blocks: number, weeks: number): SharedProgram => ({
  v: 2,
  by: null,
  workouts: [
    {
      name: "Push",
      kind: "lift",
      minutes: 45,
      icon: "h",
      iconColor: null,
      notes: "Slow on the way down",
      warmup: false,
      stretch: false,
      yoga: false,
      ride: null,
      exercises: [],
    } as unknown as SharedProgram["workouts"][number],
  ],
  blocks: Array.from({ length: blocks }, (_, i) => ({
    name: "Block " + (i + 1),
    weeks,
    days: [[0], [], [], [], [], [], []],
  })) as unknown as SharedProgram["blocks"],
});

test("the link opens /p/ on the app's address", () => {
  expect(shareLink("https://moonshot.app", "abc123")).toBe(
    "https://moonshot.app/p/abc123",
  );
  expect(shareLink("https://moonshot.app/", "abc123")).toBe(
    "https://moonshot.app/p/abc123",
  );
  expect(shareTitle("Push Pull")).toBe("Share Push Pull");
});

test("the name shown: chosen in the app, else the sign-in's, else the email's start", () => {
  expect(nameToShow({ name: "Toni", email: "t@x.com" }, " Star ")).toBe("Star");
  expect(nameToShow({ name: "Toni", email: "t@x.com" }, "")).toBe("Toni");
  // Apple hides the name and the email stands in: that doesn't count as a name.
  expect(nameToShow({ name: "t@x.com", email: "t@x.com" })).toBe("t");
  expect(nameToShow(null)).toBe("You");
});

test("notes stay off the link unless included, and the name only when shown", () => {
  const p = program(1, 4);
  const off = sharedCopy(p, { notes: false, by: null });
  expect(off.workouts[0].notes).toBe("");
  expect(off.by).toBeNull();
  const on = sharedCopy(p, { notes: true, by: "Toni" });
  expect(on.workouts[0].notes).toBe("Slow on the way down");
  expect(on.by).toBe("Toni");
  // The program itself is left as it was.
  expect(p.workouts[0].notes).toBe("Slow on the way down");
});

test("the form says what a new link holds, or that updating shows it as it is now", () => {
  expect(shareIntro(program(1, 4), false, false)).toBe(
    "Its 4 weeks and their workouts, as they are now. Your history, diary and moods stay private.",
  );
  expect(shareIntro(program(2, 3), true, false)).toBe(
    "Its 2 blocks, 6 weeks and their workouts, as you ran them. Your history, diary and moods stay private.",
  );
  expect(shareIntro(program(1, 4), false, true)).toBe(
    "The link will show the program as it is now.",
  );
});

test("the buttons and notices", () => {
  expect(shareButton(false)).toBe("Create link");
  expect(shareButton(true)).toBe("Update link");
  expect(pdfButton(false)).toBe("Save as PDF");
  expect(pdfButton(true)).toBe("Making PDF…");
  expect(shareReady("Push Pull")).toBe(
    "Link ready. Anyone with it can see “Push Pull”.",
  );
});

test("the line under the link says when it was shared and how often it was opened", () => {
  const at = new Date(2027, 0, 2, 9, 0).toISOString();
  expect(
    sharedLine({ id: "a", name: "Push Pull", opens: 1, updatedAt: at }),
  ).toBe("“Push Pull”, shared Jan 2 · opened 1 time");
  expect(
    sharedLine({ id: "a", name: "Push Pull", opens: 3, updatedAt: at }),
  ).toBe("“Push Pull”, shared Jan 2 · opened 3 times");
});
