import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { PlanRows } from '@moonshot/core/plan/reads';
import { readPlanRows } from '@/shared/planRows';

// The person's rows, read the way the app reads them (the shared list in @moonshot/core/plan/reads), so the connector
// builds the same plan the app shows. The app reads with the person's own sign-in and row-level security keeps it to
// their rows; the connector reads with the service role key, so every query of the person's own tables is filtered to
// the person it verified (backend/mcp/auth.ts). The built-in catalog is everyone's and has no owner. Server only.

/** Everything the planner is built from, for one person. */
export const planRowsFor = (db: SupabaseClient, sub: string): Promise<PlanRows> => readPlanRows(db, sub);

/** Their readiness checks (rows of the coach's table), oldest first, or null when the table isn't there yet. */
export async function checkRowsFor(db: SupabaseClient, sub: string): Promise<any[] | null> {
  const { data, error } = await db
    .from('coach_checkins').select('id, result').eq('user_id', sub).eq('result->>kind', 'readiness')
    .order('created_at', { ascending: true }).limit(40);
  return error ? null : (data ?? []);
}

/** This week's latest coach check-in (the week from `weekStart`, a Monday), or null with none. */
export async function checkInFor(db: SupabaseClient, sub: string, weekStart: string): Promise<{ result: any; created_at: string } | null> {
  const { data, error } = await db
    .from('coach_checkins').select('result, created_at').eq('user_id', sub).eq('week_start', weekStart)
    .is('result->>kind', null).order('created_at', { ascending: false }).limit(1);
  if (error) return null;
  return (data as any[] | null)?.[0] ?? null;
}
