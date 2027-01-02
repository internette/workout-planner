import type { SupabaseClient } from '@supabase/supabase-js';
import { checkFromGoal, type Check } from '@moonshot/core/readiness/readiness';
import { mondayOf, resultOf, toCheck, toGoal } from '@moonshot/core/readiness/rows';

// Readiness checks on the phone (progress spec, Readiness): the same coach_checkins rows the web app reads and writes
// (kind "readiness"), read and written by @moonshot/core/readiness/rows. Only sending them is the phone's own.

/** The checks, oldest first, with goals set before readiness turned into checks in place (rule 29). Null when they
 * couldn't be read (offline, say), and the card isn't shown. */
export async function listChecks(db: SupabaseClient, todayIso: string): Promise<Check[] | null> {
  const { data, error } = await db
    .from('coach_checkins')
    .select('id, result')
    .in('result->>kind', ['readiness', 'goal'])
    .order('created_at', { ascending: true })
    .limit(40);
  if (error || !data) return null;
  const out: Check[] = [];
  for (const r of data as { id: string | number; result: unknown }[]) {
    const c = toCheck(r);
    if (c) {
      out.push(c);
      continue;
    }
    const g = toGoal(r);
    if (!g) continue;
    const check = checkFromGoal(g, todayIso);
    await db.from('coach_checkins').update({ result: resultOf(check) }).eq('id', r.id).eq('result->>kind', 'goal');
    out.push({ ...check, id: String(r.id) });
  }
  return out;
}

/** Saves a new check. Returns it with its id, or null when it couldn't be saved. */
export async function addCheck(db: SupabaseClient, check: Omit<Check, 'id'>, todayIso: string): Promise<Check | null> {
  const { data, error } = await db.from('coach_checkins').insert({ week_start: mondayOf(todayIso), result: resultOf(check) }).select('id, result').single();
  return error ? null : toCheck(data);
}

export async function removeCheck(db: SupabaseClient, id: string): Promise<boolean> {
  const { error } = await db.from('coach_checkins').delete().eq('id', id).eq('result->>kind', 'readiness');
  return !error;
}

/** Changes some of a check's saved fields, keeping the rest as they are saved now. */
export async function patchCheck(db: SupabaseClient, id: string, patch: (c: Check) => Partial<Check>): Promise<boolean> {
  const { data, error } = await db.from('coach_checkins').select('id, result').eq('id', id).eq('result->>kind', 'readiness').maybeSingle();
  const c = error ? null : toCheck(data);
  if (!c) return false;
  const res = await db.from('coach_checkins').update({ result: resultOf({ ...c, ...patch(c) }) }).eq('id', id);
  return !res.error;
}

/** A waiting Trial's session moved to another day (progress spec, rule 27), the same rows the web's Move it writes:
 * the session's date, then the check's Trial day. */
export async function moveTrialSession(db: SupabaseClient, entryId: string, iso: string): Promise<boolean> {
  const { error } = await db.from('plan_entries').update({ scheduled_date: iso }).eq('id', entryId);
  return !error;
}

/** A waiting Trial taken off (rule 27): its session goes, with anything written about it, as the web's Take it off. */
export async function removeTrialSession(db: SupabaseClient, entryId: string): Promise<boolean> {
  const diary = await db.from('diary_entries').delete().eq('plan_entry_id', entryId);
  if (diary.error) return false;
  const { error } = await db.from('plan_entries').delete().eq('id', entryId);
  return !error;
}
