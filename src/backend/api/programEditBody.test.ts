import { readProgramEdit } from "./programEditBody";

// docs/specs/programs.md, rules 1–2 and 5 and Editing a program: what the phone may send to the program editor.
describe("readProgramEdit", () => {
  it("takes Add to my programs from a run's page, with the run's id", () => {
    expect(readProgramEdit({ do: "copyRun", runId: "r1" })).toEqual({
      do: "copyRun",
      runId: "r1",
    });
    expect(readProgramEdit({ do: "copyRun" })).toBeNull();
    expect(readProgramEdit({ do: "copyRun", runId: "" })).toBeNull();
  });

  it("takes keeping the coach's waiting draft, by its id (coach spec, rule 32)", () => {
    expect(readProgramEdit({ do: "keepDraft", draftId: "42" })).toEqual({
      do: "keepDraft",
      draftId: "42",
    });
    expect(readProgramEdit({ do: "keepDraft" })).toBeNull();
    expect(readProgramEdit({ do: "keepDraft", draftId: 42 })).toBeNull();
  });

  it("takes + New program and Copy to my programs", () => {
    expect(readProgramEdit({ do: "new" })).toEqual({ do: "new" });
    expect(
      readProgramEdit({ do: "copy", programId: "builtin:splits" }),
    ).toEqual({ do: "copy", programId: "builtin:splits" });
    expect(readProgramEdit({ do: "copy" })).toBeNull();
  });

  it("takes a name (never empty) and notes", () => {
    expect(
      readProgramEdit({ do: "rename", programId: "p1", name: "Strong" }),
    ).toEqual({ do: "rename", programId: "p1", name: "Strong" });
    expect(
      readProgramEdit({ do: "rename", programId: "p1", name: "  " }),
    ).toBeNull();
    expect(
      readProgramEdit({ do: "rename", programId: "p1", name: "x".repeat(81) }),
    ).toBeNull();
    expect(
      readProgramEdit({ do: "notes", programId: "p1", notes: "" }),
    ).toEqual({ do: "notes", programId: "p1", notes: "" });
  });

  it("takes a block's name, its weeks (1 to 52) and Same every week / Week by week", () => {
    expect(
      readProgramEdit({
        do: "blockName",
        programId: "p1",
        blockId: "b1",
        name: "Build",
      }),
    ).toMatchObject({ blockId: "b1", name: "Build" });
    const weeks = {
      do: "blockWeeks",
      programId: "p1",
      blockId: "b1",
      weeks: 3,
      todayIso: "2027-01-02",
    };
    expect(readProgramEdit(weeks)).toEqual(weeks);
    expect(readProgramEdit({ ...weeks, weeks: 0 })).toBeNull();
    expect(readProgramEdit({ ...weeks, weeks: 53 })).toBeNull();
    expect(
      readProgramEdit({
        do: "byWeek",
        programId: "p1",
        blockId: "b1",
        on: true,
        todayIso: "2027-01-02",
      }),
    ).toMatchObject({ on: true });
    expect(
      readProgramEdit({
        do: "byWeek",
        programId: "p1",
        blockId: "b1",
        on: "yes",
        todayIso: "2027-01-02",
      }),
    ).toBeNull();
  });

  it("takes adding a block (empty or a copy) and deleting one", () => {
    expect(
      readProgramEdit({ do: "addBlock", programId: "p1", fromBlockId: null }),
    ).toEqual({ do: "addBlock", programId: "p1", fromBlockId: null });
    expect(
      readProgramEdit({ do: "addBlock", programId: "p1", fromBlockId: "b1" }),
    ).toMatchObject({ fromBlockId: "b1" });
    expect(readProgramEdit({ do: "addBlock", programId: "p1" })).toBeNull();
    expect(
      readProgramEdit({ do: "deleteBlock", programId: "p1", blockId: "b1" }),
    ).toMatchObject({ blockId: "b1" });
  });

  it("takes putting a workout on a weekday and taking it off", () => {
    const add = {
      do: "addWorkout",
      programId: "p1",
      blockId: "b1",
      day: 3,
      workoutId: "w1",
    };
    expect(readProgramEdit(add)).toEqual(add);
    expect(readProgramEdit({ ...add, day: 7 })).toBeNull();
    expect(
      readProgramEdit({
        do: "removeWorkout",
        programId: "p1",
        blockId: "b1",
        workoutId: "w1",
        day: 0,
      }),
    ).toMatchObject({ day: 0 });
  });

  it("takes Delete program, and turns away anything else", () => {
    expect(
      readProgramEdit({
        do: "delete",
        programId: "p1",
        todayIso: "2027-01-02",
      }),
    ).toEqual({ do: "delete", programId: "p1", todayIso: "2027-01-02" });
    expect(readProgramEdit({ do: "delete", programId: "p1" })).toBeNull();
    expect(readProgramEdit({ do: "share", programId: "p1" })).toBeNull();
    expect(readProgramEdit(null)).toBeNull();
  });
});
