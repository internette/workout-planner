import { readProgram } from "./programBody";

describe("readProgram", () => {
  it("takes Change start with the program, run and new start", () => {
    expect(
      readProgram({
        do: "move",
        programId: "p1",
        runId: "r1",
        startIso: "2027-01-10",
        todayIso: "2027-01-02",
      }),
    ).toEqual({
      do: "move",
      programId: "p1",
      runId: "r1",
      startIso: "2027-01-10",
      todayIso: "2027-01-02",
    });
  });

  it("takes a push of 1 to 4 weeks from a day, and nothing longer", () => {
    expect(
      readProgram({ do: "push", runId: "r1", from: "2027-01-02", weeks: 2 }),
    ).toEqual({ do: "push", runId: "r1", from: "2027-01-02", weeks: 2 });
    expect(
      readProgram({ do: "push", runId: "r1", from: "2027-01-02", weeks: 5 }),
    ).toBeNull();
    expect(
      readProgram({ do: "push", runId: "r1", from: "soon", weeks: 1 }),
    ).toBeNull();
  });

  it("takes an Undo with the push and the workouts it moved", () => {
    expect(
      readProgram({
        do: "undoPush",
        pushId: "n1",
        ids: ["e1", "e2"],
        weeks: 1,
      }),
    ).toEqual({ do: "undoPush", pushId: "n1", ids: ["e1", "e2"], weeks: 1 });
    expect(
      readProgram({ do: "undoPush", pushId: "n1", ids: [""], weeks: 1 }),
    ).toBeNull();
  });

  it("takes End program, and turns away anything else", () => {
    expect(
      readProgram({ do: "end", runId: "r1", todayIso: "2027-01-02" }),
    ).toEqual({ do: "end", runId: "r1", todayIso: "2027-01-02" });
    expect(readProgram({ do: "delete", runId: "r1" })).toBeNull();
    expect(readProgram(null)).toBeNull();
  });

  it("takes Start program with its day, block, the days it moves to and the last-numbers answer", () => {
    const ok = {
      do: "start",
      programId: "builtin:splits",
      date: "2027-01-03",
      block: 1,
      days: [0, 2, 4],
      useLast: true,
      todayIso: "2027-01-02",
    };
    expect(readProgram(ok)).toEqual(ok);
    expect(readProgram({ ...ok, days: null })).toEqual({ ...ok, days: null });
    expect(readProgram({ ...ok, days: [7] })).toBeNull();
    expect(readProgram({ ...ok, days: [] })).toBeNull();
    expect(readProgram({ ...ok, block: -1 })).toBeNull();
    expect(readProgram({ ...ok, useLast: "yes" })).toBeNull();
  });
  it("reads Customize your experience's answers, and turns away anything else", () => {
    const ok = {
      do: "setup",
      trains: ["lift", "yoga"],
      equipment: ["Dumbbells"],
      days: [1, 3, 5],
      minutes: 45,
      start: "2027-01-10",
      todayIso: "2027-01-06",
    };
    expect(readProgram(ok)).toEqual(ok);
    expect(readProgram({ ...ok, equipment: null })).toMatchObject({ equipment: null });
    expect(readProgram({ ...ok, trains: [] })).toBeNull();
    expect(readProgram({ ...ok, trains: ["dance"] })).toBeNull();
    expect(readProgram({ ...ok, days: [] })).toBeNull();
    expect(readProgram({ ...ok, minutes: 0 })).toBeNull();
    expect(readProgram({ ...ok, start: "soon" })).toBeNull();
  });
  it("reads Make it a program's choices, and turns away anything else", () => {
    const ok = {
      do: "fromCalendar",
      off: ["Pull day"],
      name: "Winter routine",
      blockNames: null,
      keep: true,
      date: "2027-01-10",
      endSeries: true,
      todayIso: "2027-01-06",
    };
    expect(readProgram(ok)).toEqual(ok);
    expect(readProgram({ ...ok, name: null, blockNames: ["Base", "Build"] })).toMatchObject({ name: null, blockNames: ["Base", "Build"] });
    expect(readProgram({ ...ok, off: "Pull day" })).toBeNull();
    expect(readProgram({ ...ok, keep: "yes" })).toBeNull();
    expect(readProgram({ ...ok, date: "soon" })).toBeNull();
    expect(readProgram({ ...ok, name: "x".repeat(200) })).toBeNull();
  });
});
