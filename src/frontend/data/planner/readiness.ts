// Readiness on Progress (docs/specs/progress.md, Readiness, rules 19 to 25, and Your goals, before readiness, rules 29
// and 30). Each check is a note in coach_checkins (a row whose result has kind "readiness"), the way goals were, so no
// new table is needed. Goals set before readiness are turned into checks in their own rows the first time they're read.

import { supabase } from '../supabase';
import { checkFromGoal, type Answer, type Check, type CheckType } from '@/frontend/features/progress/readiness';
import type { Goal, GoalCheck, GoalKind } from '@/frontend/features/progress/goals';

const TYPES: CheckType[] = ['skill', 'weight', 'event', 'own'];
const GOAL_KINDS: GoalKind[] = ['lift', 'hold', 'sessions', 'streak', 'own'];

/** The Monday of the week a day is in, as YYYY-MM-DD (the table's week_start). */
function mondayOf(iso: string): string {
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
function toGoal(r: any): Goal | null {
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
const resultOf = (c: Omit<Check, 'id'> & { id?: string }) => {
  const { id: _id, ...rest } = c;
  return { kind: 'readiness', ...rest };
};

/** Your checks, oldest first, with goals set before readiness turned into checks (rule 29). Null when they couldn't
 * be read (offline, no coach table). */
export async function listChecks(todayIso: string): Promise<Check[] | null> {
  const { data, error } = await supabase
    .from('coach_checkins')
    .select('id, result')
    .in('result->>kind', ['readiness', 'goal'])
    .order('created_at', { ascending: true })
    .limit(40);
  if (error || !data) return null;
  const out: Check[] = [];
  for (const r of data as any[]) {
    const c = toCheck(r);
    if (c) {
      out.push(c);
      continue;
    }
    const g = toGoal(r);
    if (!g) continue;
    // The goal's row becomes the check's: it keeps its id, so a second device turning it at once does no harm.
    const check = checkFromGoal(g, todayIso);
    await supabase.from('coach_checkins').update({ result: resultOf(check) }).eq('id', r.id).eq('result->>kind', 'goal');
    out.push({ ...check, id: String(r.id) });
  }
  return out;
}

/** Saves a new check. Returns it with its id, or null when it couldn't be saved. */
export async function addCheck(check: Omit<Check, 'id'>, todayIso: string): Promise<Check | null> {
  const { data, error } = await supabase
    .from('coach_checkins')
    .insert({ week_start: mondayOf(todayIso), result: resultOf(check) })
    .select('id, result')
    .single();
  return error ? null : toCheck(data);
}

export async function removeCheck(id: string): Promise<boolean> {
  const { error } = await supabase.from('coach_checkins').delete().eq('id', id).eq('result->>kind', 'readiness');
  return !error;
}

/** Changes some of a check's saved fields, keeping the rest. */
export async function patchCheck(id: string, patch: (c: Check) => Partial<Check>): Promise<boolean> {
  const { data, error } = await supabase.from('coach_checkins').select('id, result').eq('id', id).eq('result->>kind', 'readiness').maybeSingle();
  const c = error ? null : toCheck(data);
  if (!c) return false;
  const res = await supabase.from('coach_checkins').update({ result: resultOf({ ...c, ...patch(c) }) }).eq('id', id);
  return !res.error;
}
