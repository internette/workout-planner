// Readiness checks as saved (docs/specs/progress.md, Readiness): each check is a note in coach_checkins, a row whose
// result has kind "readiness"; goals set before readiness are rows of kind "goal". Reading and writing those rows,
// without the database: the web's and the phone's data layers run the queries.

import type { Answer, Check, CheckType } from './readiness';
import type { Goal, GoalCheck, GoalKind } from '../progress/goals';

const TYPES: CheckType[] = ['skill', 'weight', 'event', 'own'];
const GOAL_KINDS: GoalKind[] = ['lift', 'hold', 'sessions', 'streak', 'own'];

/** The Monday of the week a day is in, as YYYY-MM-DD (the table's week_start). */
export function mondayOf(iso: string): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

const str = (x: unknown) => (typeof x === 'string' ? x : undefined);
const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : undefined);

/** A saved row as a check, or null when it isn't one. */
export function toCheck(r: any): Check | null {
  const x = r?.result;
  if (!x || x.kind !== 'readiness' || !TYPES.includes(x.type) || typeof x.name !== 'string' || typeof x.setOn !== 'string') return null;
  const answers: Record<string, Answer[]> = {};
  if (x.answers && typeof x.answers === 'object')
    Object.entries(x.answers).forEach(([id, list]) => {
      if (Array.isArray(list)) answers[id] = list.filter((a: any) => typeof a?.on === 'string' && typeof a?.value === 'number');
    });
  const c: Check = { id: String(r.id), type: x.type, name: x.name, setOn: x.setOn };
  const keep = {
    skill: str(x.skill),
    step: num(x.step),
    stepSince: str(x.stepSince),
    target: num(x.target),
    weightStep: num(x.weightStep),
    reps: num(x.reps),
    date: str(x.date),
    askedFor: str(x.askedFor),
    readyOn: str(x.readyOn),
    reachedOn: str(x.reachedOn),
    askAfter: str(x.askAfter),
    lastTrial: str(x.lastTrial),
  };
  Object.entries(keep).forEach(([k, v]) => v !== undefined && ((c as any)[k] = v));
  if (Array.isArray(x.signs)) c.signs = x.signs.filter((s: any) => s && typeof s.id === 'string' && typeof s.kind === 'string');
  if (Object.keys(answers).length) c.answers = answers;
  if (typeof x.trial?.entryId === 'string' && typeof x.trial?.iso === 'string') c.trial = { entryId: x.trial.entryId, iso: x.trial.iso };
  if (x.passes && typeof x.passes === 'object') {
    const passes = Object.fromEntries(Object.entries(x.passes).filter(([, d]) => typeof d === 'string')) as Record<string, string>;
    if (Object.keys(passes).length) c.passes = passes;
  }
  return c;
}

/** A goal row as the goal it holds, or null. */
export function toGoal(r: any): Goal | null {
  const x = r?.result;
  if (!x || x.kind !== 'goal' || !GOAL_KINDS.includes(x.type) || typeof x.target !== 'number') return null;
  return {
    id: String(r.id),
    kind: x.type,
    target: x.target,
    ...(str(x.exercise) ? { exercise: x.exercise } : {}),
    ...(str(x.by) ? { by: x.by } : {}),
    ...(str(x.reached_on) ? { reachedOn: x.reached_on } : {}),
    ...(str(x.set_on) ? { setOn: x.set_on } : {}),
    ...(str(x.name) ? { name: x.name } : {}),
    ...(x.measure === 'number' || x.measure === 'steps' ? { measure: x.measure } : {}),
    ...(str(x.unit) ? { unit: x.unit } : {}),
    ...(num(x.start) != null ? { start: x.start } : {}),
    ...(Array.isArray(x.steps) ? { steps: x.steps.filter((t: unknown) => typeof t === 'string') } : {}),
    ...(Array.isArray(x.checks) ? { checks: x.checks.filter((c: any) => typeof c?.on === 'string' && typeof c?.value === 'number') as GoalCheck[] } : {}),
    ...(str(x.asked_for) ? { askedFor: x.asked_for } : {}),
  };
}

/** What's saved in the row's result: the check without its id. */
export const resultOf = (c: Omit<Check, 'id'> & { id?: string }) => {
  const { id: _id, ...rest } = c;
  return { kind: 'readiness', ...rest };
};

