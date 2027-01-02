// What the phone sends for the Calendar's Week view (docs/specs/calendar.md, rules 16–16e): Push this week back (and its
// Undo) and Save as program. Anything else is turned away before it reaches the database.

const isIso = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64;
const list = (v: unknown, max: number): v is unknown[] => Array.isArray(v) && v.length <= max;
const ids = (v: unknown, max: number): v is string[] => list(v, max) && v.every(isId);
const weeksOk = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 4;

/** What a push did, as the data layer returns it, sent back for its Undo. */
export type Pushed = {
  runs: { pushId: string; ids: string[] }[];
  moved: string[];
  skipped: { workout_id: string; scheduled_date: string }[];
  count: number;
  first: string | null;
};

export type WeekAsk =
  | { do: 'push'; week: string; weeks: number; todayIso: string }
  | { do: 'undoPush'; pushed: Pushed; weeks: number }
  | { do: 'saveWeek'; week: string; todayIso: string };

function pushed(p: any): Pushed | null {
  if (!p || !list(p.runs, 20) || !ids(p.moved, 100) || !list(p.skipped, 50)) return null;
  if (!p.runs.every((r: any) => r && isId(r.pushId) && ids(r.ids, 400))) return null;
  if (!p.skipped.every((r: any) => r && isId(r.workout_id) && isIso(r.scheduled_date))) return null;
  if (typeof p.count !== 'number' || !(p.first === null || isIso(p.first))) return null;
  return {
    runs: p.runs.map((r: any) => ({ pushId: r.pushId, ids: r.ids })),
    moved: p.moved,
    skipped: p.skipped.map((r: any) => ({ workout_id: r.workout_id, scheduled_date: r.scheduled_date })),
    count: p.count,
    first: p.first,
  };
}

export function readWeek(b: any): WeekAsk | null {
  if (!b || typeof b.do !== 'string') return null;
  switch (b.do) {
    case 'push':
      return isIso(b.week) && weeksOk(b.weeks) && isIso(b.todayIso) ? { do: 'push', week: b.week, weeks: b.weeks, todayIso: b.todayIso } : null;
    case 'undoPush': {
      const p = pushed(b.pushed);
      return p && weeksOk(b.weeks) ? { do: 'undoPush', pushed: p, weeks: b.weeks } : null;
    }
    case 'saveWeek':
      return isIso(b.week) && isIso(b.todayIso) ? { do: 'saveWeek', week: b.week, todayIso: b.todayIso } : null;
    default:
      return null;
  }
}
