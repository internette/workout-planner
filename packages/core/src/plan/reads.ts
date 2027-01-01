// What the plan is built from: which tables and columns are read, and in what order. Written as plain data, so the
// web app, its server and the phone app read exactly the same rows, each with its own database client (no database
// here). `planRowsFrom` then turns their answers into the rows `planFromRows` (build.ts) makes the plan from.

/** How a read's failure is taken. `must`: it's an error. A table a migration adds may not be there yet: `empty` then
 * stands in an empty list, `none` stands in null (so the screens know it isn't there). `probe`: only whether it
 * worked is kept, to tell whether a column is there yet. */
export type ReadFallback = 'must' | 'empty' | 'none' | 'probe';

export interface PlanRead {
  key: PlanRowKey;
  table: string;
  /** Columns: all of them unless said. */
  select?: string;
  /** The person's own rows (row-level security keeps them so in the apps; the server filters by owner). */
  own: boolean;
  order?: { column: string; ascending?: boolean }[];
  eq?: { column: string; value: string }[];
  limit?: number;
  fallback: ReadFallback;
}

export type PlanRowKey =
  | 'workouts' | 'exercises' | 'plan' | 'diary' | 'library' | 'builtins' | 'builtinWorkoutRows' | 'repeatDaysProbe'
  | 'weeksProbe' | 'programRows' | 'blockRows' | 'runRows' | 'builtinProgramRows' | 'profileRows' | 'foundRows'
  | 'charmRows' | 'pushRows';

const by = (column: string, ascending = true) => ({ column, ascending });

export const PLAN_READS: PlanRead[] = [
  { key: 'workouts', table: 'workouts', own: true, fallback: 'must' },
  { key: 'exercises', table: 'workout_exercises', own: true, order: [by('order_index')], fallback: 'must' },
  { key: 'plan', table: 'plan_entries', own: true, order: [by('scheduled_date'), by('id')], fallback: 'must' },
  { key: 'diary', table: 'diary_entries', own: true, fallback: 'must' },
  { key: 'library', table: 'library_exercises', own: true, order: [by('created_at')], fallback: 'must' },
  { key: 'builtins', table: 'builtin_exercises', own: false, order: [by('sort_order')], fallback: 'must' },
  // Until the built-in workouts migration has run there is no such table: the Spellbook just has none to show.
  { key: 'builtinWorkoutRows', table: 'builtin_workouts', own: false, order: [by('sort_order')], fallback: 'empty' },
  // Whether a weekly series can keep its weekdays yet: asked of the column itself, as an account may have no workouts.
  { key: 'repeatDaysProbe', table: 'workouts', select: 'repeat_days', own: true, limit: 1, fallback: 'probe' },
  // Whether a block can go week by week yet: asked of the column, as an account may have no blocks.
  { key: 'weeksProbe', table: 'program_blocks', select: 'by_week', own: true, limit: 1, fallback: 'probe' },
  // Programs, until their migration has run: none (and none can be made yet).
  { key: 'programRows', table: 'programs', own: true, order: [by('name')], fallback: 'none' },
  { key: 'blockRows', table: 'program_blocks', own: true, order: [by('position')], fallback: 'empty' },
  { key: 'runRows', table: 'program_runs', own: true, order: [by('created_at', false)], fallback: 'empty' },
  { key: 'builtinProgramRows', table: 'builtin_programs', own: false, order: [by('sort_order')], fallback: 'empty' },
  // Their profile, until its migration has run: none (and none can be saved yet).
  { key: 'profileRows', table: 'profiles', own: true, limit: 1, fallback: 'none' },
  // Moonwalk's Finds, until its migration has run: none (and sessions don't collect yet).
  { key: 'foundRows', table: 'moonwalk_finds', own: true, order: [by('found_at'), by('slot')], fallback: 'none' },
  // Moonwalk's charms, until their migration has run: none (and none can be crafted yet).
  { key: 'charmRows', table: 'moonwalk_charms', own: true, order: [by('created_at')], fallback: 'none' },
  // Programs pushed back a week (notes in the coach's table), until the coach migration has run: none.
  {
    key: 'pushRows', table: 'coach_checkins', select: 'result, created_at', own: true,
    eq: [{ column: 'result->>kind', value: 'push_back' }], order: [by('created_at')], fallback: 'empty',
  },
];

/** The rows the plan is built from. Plain data, so a device can keep them and build the plan again with no signal. */
export interface PlanRows {
  workouts: any[];
  exercises: any[];
  plan: any[];
  diary: any[];
  library: any[];
  builtins: any[];
  builtinWorkoutRows: any[];
  // Only whether each probe worked: the rest of its answer isn't needed.
  repeatDaysProbe: { error: boolean };
  weeksProbe: { error: boolean };
  programRows: any[] | null;
  blockRows: any[];
  runRows: any[];
  builtinProgramRows: any[];
  profileRows: any[] | null;
  foundRows: any[] | null;
  charmRows: any[] | null;
  // Rows kept on a device from before pushes were read have none.
  pushRows?: any[];
}

export interface ReadAnswer {
  data: any;
  error: { message: string; code?: string } | null;
}

// The codes Postgres and Supabase give for a table that isn't there.
const MISSING_TABLE = ['42P01', 'PGRST205'];

/** The rows from each read's answer (by key), taking each failure as its read says. Throws on a real error. */
export function planRowsFrom(answers: Record<PlanRowKey, ReadAnswer>): PlanRows {
  const out: Record<string, unknown> = {};
  for (const read of PLAN_READS) {
    const { data, error } = answers[read.key];
    if (read.fallback === 'probe') out[read.key] = { error: !!error };
    else if (!error) out[read.key] = data ?? (read.fallback === 'none' ? null : []);
    else if (read.fallback !== 'must' && MISSING_TABLE.includes(error.code || '')) out[read.key] = read.fallback === 'none' ? null : [];
    else throw new Error(error.message);
  }
  return out as unknown as PlanRows;
}
