// What the phone sends for a saved or built-in workout's "Add to calendar" (spellbook spec, rules 15 and 17): the
// workout, the dates worked out on the phone, the weekdays to repeat on, whether the first date is logged as done (a
// day gone by) with which exercises ticked, and the lifts that start from their last numbers. Anything else is turned
// away before it reaches the database.

const isIso = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64;
const short = (v: unknown, n: number): v is string => typeof v === 'string' && v.length <= n;

export interface ScheduleAsk {
  workoutId: string;
  /** The built-in workout's id, when it's a built-in one: theirs by that name is used, or a copy is made. */
  builtin: boolean;
  dates: string[];
  repeatDays: number[];
  done: { exercises: string[] } | null;
  changes: { name: string; sets: string; weight: string }[];
}

export function readSchedule(body: any): ScheduleAsk | null {
  if (!body || !isId(body.workoutId)) return null;
  if (!Array.isArray(body.dates) || !body.dates.length || body.dates.length > 100 || !body.dates.every(isIso)) return null;
  const days = body.repeatDays ?? [];
  if (!Array.isArray(days) || days.length > 7 || !days.every((d: unknown) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6)) return null;
  const done = body.done ?? null;
  if (done !== null && (!done || !Array.isArray(done.exercises) || done.exercises.length > 60 || !done.exercises.every((n: unknown) => short(n, 120)))) return null;
  const changes = body.changes ?? [];
  if (!Array.isArray(changes) || changes.length > 60) return null;
  if (!changes.every((c: any) => c && short(c.name, 120) && short(c.sets, 40) && short(c.weight, 40))) return null;
  return {
    workoutId: body.workoutId,
    builtin: body.builtin === true,
    dates: [...body.dates],
    repeatDays: [...days],
    done: done ? { exercises: [...done.exercises] } : null,
    changes: changes.map((c: any) => ({ name: c.name, sets: c.sets, weight: c.weight })),
  };
}
