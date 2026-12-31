import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { PlanRows } from '@/frontend/data/planner/read';

// The person's rows, read the way the app reads them (frontend data/planner/read.ts, fetchPlanRows), so the connector
// builds the same plan the app shows. The app reads with the person's own sign-in and row-level security keeps it to
// their rows; the connector reads with the service role key, so every query of the person's own tables is filtered to
// the person it verified (backend/mcp/auth.ts). The built-in catalog is everyone's and has no owner. Server only.

type Result<T> = PromiseLike<{ data: T; error: { message: string; code?: string } | null }>;

async function ok<T>(q: Result<T>): Promise<T> {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data;
}

// A table a migration adds: until it has run, `fallback` stands in for it, as in the app.
async function okOr<T>(q: Result<T>, fallback: T): Promise<T> {
  const { data, error } = await q;
  if (error && (error.code === '42P01' || error.code === 'PGRST205')) return fallback;
  if (error) throw new Error(error.message);
  return data;
}

/** Everything the planner is built from, for one person. */
export async function planRowsFor(db: SupabaseClient, sub: string): Promise<PlanRows> {
  const mine = (table: string) => db.from(table).select('*').eq('user_id', sub);
  const [workouts, exercises, plan, diary, library, builtins, builtinWorkoutRows, repeatDaysProbe, weeksProbe, programRows, blockRows, runRows, builtinProgramRows, profileRows, foundRows, charmRows, pushRows] = await Promise.all([
    ok<any[]>(mine('workouts')),
    ok<any[]>(mine('workout_exercises').order('order_index')),
    ok<any[]>(mine('plan_entries').order('scheduled_date').order('id')),
    ok<any[]>(mine('diary_entries')),
    ok<any[]>(mine('library_exercises').order('created_at')),
    ok<any[]>(db.from('builtin_exercises').select('*').order('sort_order')),
    okOr<any[]>(db.from('builtin_workouts').select('*').order('sort_order'), []),
    db.from('workouts').select('repeat_days').eq('user_id', sub).limit(1),
    db.from('program_blocks').select('by_week').eq('user_id', sub).limit(1),
    okOr<any[] | null>(mine('programs').order('name'), null),
    okOr<any[]>(mine('program_blocks').order('position'), []),
    okOr<any[]>(mine('program_runs').order('created_at', { ascending: false }), []),
    okOr<any[]>(db.from('builtin_programs').select('*').order('sort_order'), []),
    okOr<any[] | null>(mine('profiles').limit(1), null),
    okOr<any[] | null>(mine('moonwalk_finds').order('found_at').order('slot'), null),
    okOr<any[] | null>(mine('moonwalk_charms').order('created_at'), null),
    okOr<any[]>(
      db.from('coach_checkins').select('result, created_at').eq('user_id', sub).eq('result->>kind', 'push_back').order('created_at'),
      [],
    ),
  ]);
  return {
    workouts, exercises, plan, diary, library, builtins, builtinWorkoutRows,
    repeatDaysProbe: { error: !!repeatDaysProbe.error },
    weeksProbe: { error: !!weeksProbe.error },
    programRows, blockRows, runRows, builtinProgramRows, profileRows, foundRows, charmRows, pushRows,
  } as PlanRows;
}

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
