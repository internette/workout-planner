import type { PlanTargets, SetChange } from '@moonshot/core/plan/planTargets';

// What the phone sends for "Use in later workouts too" (live-workout spec, rule 28b): the program's run, the session
// the change was made in, today, and either each exercise's set from the plan's numbers to the new ones, or (once the
// phone has them, for a change kept with no signal) the numbers each later workout is to have. `plan` asks only for
// those numbers, changing nothing. Anything else is turned away before it reaches the database.

const isIso = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64;
const num = (v: unknown) => v === null || (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 10000);
const pair = (v: any) => !!v && typeof v === 'object' && num(v.w) && num(v.r);

const str = (v: unknown) => v === undefined || (typeof v === 'string' && v.length <= 40);

/** The numbers each later session is to have (see PlanTargets): by session, by exercise, its weight and sets. */
function readTargets(v: any): PlanTargets | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const out: PlanTargets = {};
  const ids = Object.keys(v);
  if (ids.length > 200) return null;
  for (const id of ids) {
    const byName = v[id];
    if (!isId(id) || !byName || typeof byName !== 'object' || Array.isArray(byName) || Object.keys(byName).length > 20) return null;
    out[id] = {};
    for (const name of Object.keys(byName)) {
      const t = byName[name];
      if (name.length > 120 || !t || typeof t !== 'object' || !str(t.weight) || !str(t.sets)) return null;
      out[id][name] = { ...(t.weight !== undefined ? { weight: t.weight } : {}), ...(t.sets !== undefined ? { sets: t.sets } : {}) };
    }
  }
  return out;
}

export type LaterSetsAsk =
  | { runId: string; entryId: string; todayIso: string; changes: SetChange[]; plan: boolean }
  | { runId: string; entryId: string; todayIso: string; targets: PlanTargets };

export function readLaterSets(body: any): LaterSetsAsk | null {
  if (!body || !isId(body.runId) || !isId(body.entryId) || !isIso(body.todayIso)) return null;
  const base = { runId: body.runId as string, entryId: body.entryId as string, todayIso: body.todayIso as string };
  if (body.targets !== undefined) {
    const targets = readTargets(body.targets);
    return targets ? { ...base, targets } : null;
  }
  if (!Array.isArray(body.changes) || !body.changes.length || body.changes.length > 4) return null;
  const ok = body.changes.every((c: any) => c && typeof c.name === 'string' && c.name.length <= 120 && pair(c.from) && pair(c.to));
  if (!ok) return null;
  return {
    ...base,
    changes: body.changes.map((c: any) => ({ name: c.name, from: { w: c.from.w, r: c.from.r }, to: { w: c.to.w, r: c.to.r } })),
    plan: body.plan === true,
  };
}
