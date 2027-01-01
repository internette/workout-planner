import type { SetChange } from '@/frontend/data/planner/planWeights';

// What the phone sends for "Use in later workouts too" (live-workout spec, rule 28b): the program's run, the session
// the change was made in, today, and each exercise's set from the plan's numbers to the new ones. Anything else is
// turned away before it reaches the database.

const isIso = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64;
const num = (v: unknown) => v === null || (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 10000);
const pair = (v: any) => !!v && typeof v === 'object' && num(v.w) && num(v.r);

export function readLaterSets(body: any): { runId: string; entryId: string; todayIso: string; changes: SetChange[] } | null {
  if (!body || !isId(body.runId) || !isId(body.entryId) || !isIso(body.todayIso) || !Array.isArray(body.changes)) return null;
  if (!body.changes.length || body.changes.length > 4) return null;
  const ok = body.changes.every((c: any) => c && typeof c.name === 'string' && c.name.length <= 120 && pair(c.from) && pair(c.to));
  if (!ok) return null;
  return {
    runId: body.runId,
    entryId: body.entryId,
    todayIso: body.todayIso,
    changes: body.changes.map((c: any) => ({ name: c.name, from: { w: c.from.w, r: c.from.r }, to: { w: c.to.w, r: c.to.r } })),
  };
}
