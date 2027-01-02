import { canMoveDay, moveDayWords } from "./moveDay";

// Calendar spec, rule 23: before a workout starts, its date line moves it to another day.
describe("canMoveDay", () => {
  it("moves only a workout not finished, not started and with nothing done", () => {
    expect(canMoveDay({ finished: false, clockStarted: false, hasProgress: false })).toBe(true);
    expect(canMoveDay({ finished: true, clockStarted: false, hasProgress: false })).toBe(false);
    expect(canMoveDay({ finished: false, clockStarted: true, hasProgress: false })).toBe(false);
    expect(canMoveDay({ finished: false, clockStarted: false, hasProgress: true })).toBe(false);
  });
});

describe("moveDayWords", () => {
  const entries = [{ iso: "2027-01-08", av: { name: "Pull day" } }];

  it("asks for a day until a different one is picked", () => {
    const w = moveDayWords({ name: "Pull day", fromIso: "2027-01-05", toIso: "2027-01-05", entries });
    expect(w.title).toBe("Move “Pull day”");
    expect(w.note).toBe("Pick the day it moves to.");
    expect(w.canSave).toBe(false);
  });

  it("says where it goes and that it stays in its program", () => {
    const w = moveDayWords({ name: "Pull day", program: { name: "Build" }, fromIso: "2027-01-05", toIso: "2027-01-07", entries });
    expect(w.note).toBe("From Tuesday, January 5 to Thursday, January 7. It stays part of Build.");
    expect(w.canSave).toBe(true);
    expect(w.moved).toBe("“Pull day” moved to Thu, Jan 7.");
  });

  it("warns when it's already on that day", () => {
    const w = moveDayWords({ name: "Pull day", fromIso: "2027-01-05", toIso: "2027-01-08", entries });
    expect(w.twice).toBe(true);
    expect(w.note).toContain("It’s already on that day, so it would be there twice.");
  });
});
