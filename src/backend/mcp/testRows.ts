import type { PlanRows } from '@/frontend/data/planner/read';

// One person's rows, as the connector reads them, for the connector's tests (views.test.ts, changes.test.ts).

// Thursday, 31 December 2026. The week is Sunday 27 December to Saturday 2 January.
export const TODAY = '2026-12-31';

const ex = (id: string, workout_id: string, name: string, weight = 40) => ({
  id, workout_id, name, sets: 3, reps: 8, weight_value: weight, weight_unit: 'lb', rest_seconds: 60, icon: 'h', target_areas: ['Legs'],
});
const sets = (...pairs: [number, number][]) => pairs.map(([w, r]) => ({ w, r }));

export function rows(): PlanRows {
  return {
    workouts: [
      { id: 'wL', name: 'Leg Day', kind: 'lift', notes: 'Slow on the way down.' },
      { id: 'wC', name: 'Core', kind: 'lift' },
      { id: 'wU', name: 'Upper A', kind: 'lift', program_block_id: 'b1', program_days: [1] },
    ],
    exercises: [ex('e1', 'wL', 'Squat'), ex('e2', 'wL', 'Lunge', 20), ex('e3', 'wC', 'Plank'), ex('e4', 'wC', 'Dead Bug'), ex('e5', 'wU', 'Bench Press', 45)],
    plan: [
      { id: 'p20', workout_id: 'wL', scheduled_date: '2026-12-20', status: 'completed', done_exercises: ['Squat', 'Lunge'], set_log: { Squat: sets([40, 8], [40, 8], [40, 8]) } },
      { id: 'p27', workout_id: 'wL', scheduled_date: '2026-12-27', status: 'completed', done_exercises: ['Squat', 'Lunge'], set_log: { Squat: sets([45, 8], [45, 8], [45, 8]) } },
      { id: 'p28', workout_id: 'wU', scheduled_date: '2026-12-28', status: 'completed', done_exercises: ['Bench Press'], program_run_id: 'r1', set_log: {} },
      { id: 'p29', workout_id: 'wL', scheduled_date: '2026-12-29', status: 'planned', done_exercises: [], set_log: {} },
      { id: 'p30', workout_id: 'wL', scheduled_date: '2026-12-30', status: 'completed', done_exercises: ['Squat', 'Lunge'], set_log: { Squat: sets([50, 8], [50, 8], [45, 8]) } },
      { id: 'p31a', workout_id: 'wL', scheduled_date: TODAY, status: 'planned', done_exercises: [], set_log: {} },
      { id: 'p31b', workout_id: 'wC', scheduled_date: TODAY, status: 'planned', done_exercises: ['Plank'], set_log: {} },
    ],
    diary: [{ id: 'd1', plan_entry_id: 'p27', mood: 'happy', rpe: 4, notes: 'Felt strong.' }],
    library: [],
    builtins: [{ id: 'bx1', name: 'Push-up', sets: 3, reps: 10, target_areas: ['Chest'], hold_seconds: null, sort_order: 1 }],
    builtinWorkoutRows: [{ id: 'bw1', name: 'Morning Stretch', exercises: ['Push-up'], is_stretch: true, minutes: 10 }],
    repeatDaysProbe: { error: false },
    weeksProbe: { error: false },
    programRows: [{ id: 'pg1', name: 'Base Builder' }],
    blockRows: [{ id: 'b1', program_id: 'pg1', name: '', weeks: 4, position: 0, by_week: false }],
    runRows: [{ id: 'r1', program_id: 'pg1', program_name: 'Base Builder', start_date: '2026-12-21', start_block: 0 }],
    builtinProgramRows: [],
    profileRows: [],
    foundRows: [],
    charmRows: [],
    pushRows: [],
  } as unknown as PlanRows;
}

