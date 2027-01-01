// Readiness on Progress (docs/specs/progress.md, Readiness, rules 19 to 25, and Your goals, before readiness, rules 29
// and 30). Each check is a note in coach_checkins (a row whose result has kind "readiness"), the way goals were, so no
// new table is needed. Goals set before readiness are turned into checks in their own rows the first time they're read.

import { supabase } from '../supabase';
import { checkFromGoal, type Check } from '@moonshot/core/readiness/readiness';
import { mondayOf, resultOf, toCheck, toGoal } from '@moonshot/core/readiness/rows';

export { toCheck };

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
