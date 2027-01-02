// What the phone sends for a running program's buttons on its page (docs/specs/programs.md, rules 10 and 15–22):
// Change start, Push it back (and its Undo) and End program. Anything else is turned away before it reaches the database.

const isIso = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isId = (v: unknown): v is string =>
  typeof v === "string" && v.length > 0 && v.length <= 64;
const weeksOk = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 4;

export type ProgramAsk =
  | {
      do: "move";
      programId: string;
      runId: string;
      startIso: string;
      todayIso: string;
    }
  | { do: "push"; runId: string; from: string; weeks: number }
  | { do: "undoPush"; pushId: string; ids: string[]; weeks: number }
  | { do: "end"; runId: string; todayIso: string };

export function readProgram(b: any): ProgramAsk | null {
  if (!b || typeof b.do !== "string") return null;
  switch (b.do) {
    case "move":
      return isId(b.programId) &&
        isId(b.runId) &&
        isIso(b.startIso) &&
        isIso(b.todayIso)
        ? {
            do: "move",
            programId: b.programId,
            runId: b.runId,
            startIso: b.startIso,
            todayIso: b.todayIso,
          }
        : null;
    case "push":
      return isId(b.runId) && isIso(b.from) && weeksOk(b.weeks)
        ? { do: "push", runId: b.runId, from: b.from, weeks: b.weeks }
        : null;
    case "undoPush":
      return isId(b.pushId) &&
        Array.isArray(b.ids) &&
        b.ids.length <= 400 &&
        b.ids.every(isId) &&
        weeksOk(b.weeks)
        ? { do: "undoPush", pushId: b.pushId, ids: [...b.ids], weeks: b.weeks }
        : null;
    case "end":
      return isId(b.runId) && isIso(b.todayIso)
        ? { do: "end", runId: b.runId, todayIso: b.todayIso }
        : null;
    default:
      return null;
  }
}
