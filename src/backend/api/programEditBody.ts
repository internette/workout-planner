// What the phone sends for the program editor (docs/specs/programs.md, rules 1–2 and 5, and Editing a program): + New
// program, Copy to my programs (and Add to my programs on a run's page), keeping the coach's draft, its name and notes, each block's name, weeks and Same every week / Week by week, adding
// and deleting blocks, putting a workout on a day or taking it off, and Delete program. Anything else is turned away
// before it reaches the database.

const isIso = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isId = (v: unknown): v is string =>
  typeof v === "string" && v.length > 0 && v.length <= 64;
const isText = (v: unknown, max: number): v is string =>
  typeof v === "string" && v.length <= max;
const isDay = (v: unknown): v is number =>
  Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 6;

export type ProgramEditAsk =
  | { do: "new" }
  | { do: "copy"; programId: string }
  | { do: "copyRun"; runId: string }
  | { do: "keepDraft"; draftId: string }
  | { do: "rename"; programId: string; name: string }
  | { do: "notes"; programId: string; notes: string }
  | { do: "blockName"; programId: string; blockId: string; name: string }
  | {
      do: "blockWeeks";
      programId: string;
      blockId: string;
      weeks: number;
      todayIso: string;
    }
  | {
      do: "byWeek";
      programId: string;
      blockId: string;
      on: boolean;
      todayIso: string;
    }
  | { do: "addBlock"; programId: string; fromBlockId: string | null }
  | { do: "deleteBlock"; programId: string; blockId: string }
  | {
      do: "addWorkout";
      programId: string;
      blockId: string;
      day: number;
      workoutId: string;
    }
  | {
      do: "removeWorkout";
      programId: string;
      blockId: string;
      workoutId: string;
      day: number;
    }
  | { do: "delete"; programId: string; todayIso: string };

export function readProgramEdit(b: any): ProgramEditAsk | null {
  if (!b || typeof b.do !== "string") return null;
  if (b.do === "new") return { do: "new" };
  // Add to my programs, on a run's page: a copy of the program as it ran.
  if (b.do === "copyRun")
    return isId(b.runId) ? { do: "copyRun", runId: b.runId } : null;
  // Start program or Save for later on the coach's look-over: the waiting draft, kept as a program.
  if (b.do === "keepDraft")
    return isId(b.draftId) ? { do: "keepDraft", draftId: b.draftId } : null;
  if (!isId(b.programId)) return null;
  const programId: string = b.programId;
  switch (b.do) {
    case "copy":
      return { do: "copy", programId };
    case "rename":
      return isText(b.name, 80) && b.name.trim()
        ? { do: "rename", programId, name: b.name }
        : null;
    case "notes":
      return isText(b.notes, 4000)
        ? { do: "notes", programId, notes: b.notes }
        : null;
    case "blockName":
      return isId(b.blockId) && isText(b.name, 40)
        ? { do: "blockName", programId, blockId: b.blockId, name: b.name }
        : null;
    case "blockWeeks":
      return isId(b.blockId) &&
        Number.isInteger(b.weeks) &&
        b.weeks >= 1 &&
        b.weeks <= 52 &&
        isIso(b.todayIso)
        ? {
            do: "blockWeeks",
            programId,
            blockId: b.blockId,
            weeks: b.weeks,
            todayIso: b.todayIso,
          }
        : null;
    case "byWeek":
      return isId(b.blockId) && typeof b.on === "boolean" && isIso(b.todayIso)
        ? {
            do: "byWeek",
            programId,
            blockId: b.blockId,
            on: b.on,
            todayIso: b.todayIso,
          }
        : null;
    case "addBlock":
      return b.fromBlockId === null || isId(b.fromBlockId)
        ? { do: "addBlock", programId, fromBlockId: b.fromBlockId }
        : null;
    case "deleteBlock":
      return isId(b.blockId)
        ? { do: "deleteBlock", programId, blockId: b.blockId }
        : null;
    case "addWorkout":
      return isId(b.blockId) && isDay(b.day) && isId(b.workoutId)
        ? {
            do: "addWorkout",
            programId,
            blockId: b.blockId,
            day: b.day,
            workoutId: b.workoutId,
          }
        : null;
    case "removeWorkout":
      return isId(b.blockId) && isDay(b.day) && isId(b.workoutId)
        ? {
            do: "removeWorkout",
            programId,
            blockId: b.blockId,
            workoutId: b.workoutId,
            day: b.day,
          }
        : null;
    case "delete":
      return isIso(b.todayIso)
        ? { do: "delete", programId, todayIso: b.todayIso }
        : null;
    default:
      return null;
  }
}
