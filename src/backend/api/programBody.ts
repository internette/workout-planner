import type { Profile } from "@moonshot/core/types";

// What the phone sends for a running program's buttons on its page (docs/specs/programs.md, rules 10 and 15–22):
// Start program, Change start, Push it back (and its Undo) and End program. Anything else is turned away before it reaches the database.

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
  | { do: "end"; runId: string; todayIso: string }
  | {
      do: "start";
      programId: string;
      date: string;
      block: number;
      days: number[] | null;
      useLast: boolean;
      todayIso: string;
    }
  | {
      // Customize your experience's Start this program (getting-in spec, rule 7): the answers it's picked from.
      do: "setup";
      trains: Profile["trains"];
      equipment: string[] | null;
      days: number[];
      minutes: number;
      start: string;
      todayIso: string;
    };

const TRAINS = ["lift", "ride", "run", "stretch", "yoga"];

const daysOk = (v: unknown): v is number[] =>
  Array.isArray(v) &&
  v.length >= 1 &&
  v.length <= 7 &&
  v.every((d) => Number.isInteger(d) && d >= 0 && d <= 6);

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
    case "start":
      return isId(b.programId) &&
        isIso(b.date) &&
        isIso(b.todayIso) &&
        Number.isInteger(b.block) &&
        b.block >= 0 &&
        b.block <= 50 &&
        (b.days === null || daysOk(b.days)) &&
        typeof b.useLast === "boolean"
        ? {
            do: "start",
            programId: b.programId,
            date: b.date,
            block: b.block,
            days: b.days === null ? null : [...b.days],
            useLast: b.useLast,
            todayIso: b.todayIso,
          }
        : null;
    case "setup":
      return Array.isArray(b.trains) &&
        b.trains.length >= 1 &&
        b.trains.length <= 5 &&
        b.trains.every((t: unknown) => TRAINS.includes(t as string)) &&
        (b.equipment === null ||
          (Array.isArray(b.equipment) &&
            b.equipment.length <= 40 &&
            b.equipment.every(isId))) &&
        daysOk(b.days) &&
        Number.isInteger(b.minutes) &&
        b.minutes > 0 &&
        b.minutes <= 240 &&
        isIso(b.start) &&
        isIso(b.todayIso)
        ? {
            do: "setup",
            trains: [...b.trains],
            equipment: b.equipment === null ? null : [...b.equipment],
            days: [...b.days],
            minutes: b.minutes,
            start: b.start,
            todayIso: b.todayIso,
          }
        : null;
    default:
      return null;
  }
}
