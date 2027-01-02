import type { SupabaseClient } from '@supabase/supabase-js';
import { seriesRowsToEnd, type SeriesRow } from '@moonshot/core/plan/series';

/** End series, as the web's (calendar spec, Weekly series): the repeats still ahead on the series' own days come off the
 * calendar, unless started or written about, and the workout stops repeating. The same rows the web writes. */
export async function endSeries(db: SupabaseClient, workoutId: string, afterIso: string, todayIso: string, days: number[]): Promise<boolean> {
  const later = await db.from('plan_entries').select('id, scheduled_date, status, actual_minutes, done_exercises').eq('workout_id', workoutId).gt('scheduled_date', afterIso);
  if (later.error) return false;
  const open = seriesRowsToEnd((later.data || []) as SeriesRow[], afterIso, todayIso, days);
  let ids = open.map((r) => String(r.id));
  if (ids.length) {
    const written = await db.from('diary_entries').select('plan_entry_id').in('plan_entry_id', ids);
    if (written.error) return false;
    const has = new Set((written.data || []).map((d: { plan_entry_id: string }) => String(d.plan_entry_id)));
    ids = ids.filter((id) => !has.has(id));
  }
  if (ids.length) {
    const del = await db.from('plan_entries').delete().in('id', ids);
    if (del.error) return false;
  }
  const { error } = await db.from('workouts').update({ repeat_enabled: false }).eq('id', workoutId);
  return !error;
}
