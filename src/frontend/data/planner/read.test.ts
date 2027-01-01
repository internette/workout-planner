// The fixes building the plan finds are saved back through Supabase; here they're only recorded. Like Supabase's own,
// a request is only sent once something waits on it.
const saved: { table: string; patch: unknown; id: unknown }[] = [];
jest.mock('../supabase', () => ({
  supabase: {
    from: (table: string) => ({
      update: (patch: unknown) => ({
        eq: (_col: string, id: unknown) => ({
          then: (done: (r: unknown) => void) => {
            saved.push({ table, patch, id });
            done({ error: null });
          },
        }),
      }),
    }),
  },
}));
import { buildModel, type PlanRows } from './read';

// The web's side of loading the plan (the rules themselves are tested in @moonshot/core/plan/build.test.ts): the
// fixes the plan finds in old data are saved back, but only from rows just read.

const rows = {
  workouts: [{ id: 'w1', name: 'Core', kind: 'lift' }],
  exercises: ['e1', 'e2'].map((id) => ({ id, workout_id: 'w1', name: 'Pallof Press', sets: 3, reps: 8 })),
  plan: [{ id: 'p1', workout_id: 'w1', scheduled_date: '2026-12-10', done_exercises: ['Pallof Press'] }],
  diary: [], library: [], builtins: [], builtinWorkoutRows: [],
  repeatDaysProbe: { error: false }, weeksProbe: { error: false },
  programRows: [], blockRows: [], runRows: [], builtinProgramRows: [], profileRows: [], foundRows: [], charmRows: [],
} as PlanRows;

it('saves the fixes back, but only from rows just read', async () => {
  buildModel(rows, new Date(2026, 11, 11));
  await new Promise((r) => setTimeout(r, 0));
  expect(saved.map((s) => s.table)).toEqual(['workout_exercises', 'workout_exercises', 'plan_entries']);
  saved.length = 0;
  buildModel(rows, new Date(2026, 11, 11), false);
  await new Promise((r) => setTimeout(r, 0));
  expect(saved).toEqual([]);
});
