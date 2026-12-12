// Goals on Progress (docs/specs/progress.md, Your goals). Each goal is a note in coach_checkins (a row whose result has
// kind "goal"), the way lighter weeks are, so no new table is needed. The coach's own check-ins leave these rows out.

import { supabase } from '../supabase';
import type { Goal, GoalCheck, GoalKind } from '@/frontend/features/progress/goals';

const KINDS: GoalKind[] = ['lift', 'hold', 'sessions', 'streak', 'own'];

/** The Monday of the week a day is in, as YYYY-MM-DD (the table's week_start). */
function mondayOf(iso: string): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

const toGoal = (r: any): Goal | null => {
  const x = r?.result;
  if (!x || !KINDS.includes(x.type) || typeof x.target !== 'number') return null;
  return {
    id: r.id,
    kind: x.type,
    ...(typeof x.exercise === 'string' ? { exercise: x.exercise } : {}),
    target: x.target,
    ...(typeof x.by === 'string' ? { by: x.by } : {}),
    ...(typeof x.reached_on === 'string' ? { reachedOn: x.reached_on } : {}),
    ...(typeof x.set_on === 'string' ? { setOn: x.set_on } : {}),
    ...(typeof x.name === 'string' ? { name: x.name } : {}),
    ...(x.measure === 'number' || x.measure === 'steps' ? { measure: x.measure } : {}),
    ...(typeof x.unit === 'string' ? { unit: x.unit } : {}),
    ...(typeof x.start === 'number' ? { start: x.start } : {}),
    ...(Array.isArray(x.steps) ? { steps: x.steps.filter((t: unknown) => typeof t === 'string') } : {}),
    ...(Array.isArray(x.checks)
      ? { checks: x.checks.filter((c: any) => typeof c?.on === 'string' && typeof c?.value === 'number') as GoalCheck[] }
      : {}),
    ...(typeof x.asked_for === 'string' ? { askedFor: x.asked_for } : {}),
  };
};

/** Your goals, oldest first. Null when they couldn't be read (offline, no coach table). */
export async function listGoals(): Promise<Goal[] | null> {
  const { data, error } = await supabase
    .from('coach_checkins')
    .select('id, result')
    .eq('result->>kind', 'goal')
    .order('created_at', { ascending: true })
    .limit(20);
  if (error || !data) return null;
  return (data as any[]).map(toGoal).filter((g): g is Goal => !!g);
}

/** Saves a new goal, set today. Returns it with its id, or null when it couldn't be saved. */
export type NewGoal = Pick<Goal, 'kind' | 'exercise' | 'target' | 'by' | 'name' | 'measure' | 'unit' | 'start' | 'steps'>;

export async function addGoal(goal: NewGoal, todayIso: string): Promise<Goal | null> {
  const result = {
    kind: 'goal',
    type: goal.kind,
    ...(goal.exercise ? { exercise: goal.exercise } : {}),
    ...(goal.name ? { name: goal.name } : {}),
    ...(goal.measure ? { measure: goal.measure } : {}),
    ...(goal.unit ? { unit: goal.unit } : {}),
    ...(goal.start != null ? { start: goal.start } : {}),
    ...(goal.steps ? { steps: goal.steps } : {}),
    target: goal.target,
    ...(goal.by ? { by: goal.by } : {}),
    set_on: todayIso,
  };
  const { data, error } = await supabase.from('coach_checkins').insert({ week_start: mondayOf(todayIso), result }).select('id, result').single();
  return error ? null : toGoal(data);
}

export async function removeGoal(id: string): Promise<boolean> {
  const { error } = await supabase.from('coach_checkins').delete().eq('id', id).eq('result->>kind', 'goal');
  return !error;
}

/** Changes some of a goal's saved fields, keeping the rest. */
async function patchGoal(id: string, patch: (result: any) => Record<string, unknown>): Promise<boolean> {
  const { data, error } = await supabase.from('coach_checkins').select('result').eq('id', id).eq('result->>kind', 'goal').maybeSingle();
  if (error || !data) return false;
  const result = (data as any).result;
  const res = await supabase.from('coach_checkins').update({ result: { ...result, ...patch(result) } }).eq('id', id);
  return !res.error;
}

/** Saves the day a goal was first seen reached. */
export const markGoalReached = (id: string, todayIso: string) => patchGoal(id, () => ({ reached_on: todayIso }));

/** The weekend check-in on an own goal: an answer (the number, or how many steps are done), or null when skipped.
 * Either way it isn't asked again that weekend. */
export const checkInGoal = (id: string, weekend: string, answer: GoalCheck | null) =>
  patchGoal(id, (r) => ({
    asked_for: weekend,
    ...(answer ? { checks: [...(Array.isArray(r.checks) ? r.checks : []), answer].slice(-52) } : {}),
  }));
