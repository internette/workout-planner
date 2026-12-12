// The fixes loading finds are saved back through Supabase; here they're only recorded. Like Supabase's own, a request
// is only sent once something waits on it.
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

// Loading the plan: buildModel turns the database's rows into what every screen reads. These tests hand it rows, as
// fetchPlanRows would read them, and check what the screens would get. AGENTS.md, Database changes: the app must work
// before each migration runs, so each new column is detected when loading.

const TODAY = new Date(2026, 11, 11);

const exRow = (id: string, workout_id: string, name: string, extra: Record<string, unknown> = {}) => ({
  id, workout_id, name, sets: 3, reps: 8, weight_value: 40, weight_unit: 'lb', rest_seconds: 60, icon: 'h', target_areas: ['Legs'], ...extra,
});

function rowsWith(over: Partial<PlanRows> = {}): PlanRows {
  return {
    workouts: [],
    exercises: [],
    plan: [],
    diary: [],
    library: [],
    builtins: [],
    builtinWorkoutRows: [],
    repeatDaysProbe: { error: false },
    weeksProbe: { error: false },
    programRows: [],
    blockRows: [],
    runRows: [],
    builtinProgramRows: [],
    profileRows: [],
    foundRows: [],
    charmRows: [],
    ...over,
  } as PlanRows;
}

beforeEach(() => (saved.length = 0));

describe('workouts and their exercises', () => {
  const rows = rowsWith({
    workouts: [
      { id: 'w1', name: 'Leg Day', kind: 'lift', duration_minutes: 45 },
      { id: 'w0', name: 'Leg Day', kind: 'lift', archived: true },
      { id: 'w2', name: 'Arm Day', kind: 'lift' },
    ],
    exercises: [exRow('e1', 'w1', 'Squat'), exRow('e2', 'w1', 'Lunge'), exRow('e0', 'w0', 'Leg Press'), exRow('e3', 'w2', 'Curl')],
    plan: [
      { id: 'p0', workout_id: 'w0', scheduled_date: '2026-12-01', status: 'completed' },
      { id: 'p1', workout_id: 'w1', scheduled_date: '2026-12-11', status: 'planned' },
    ],
  });
  const m = buildModel(rows, TODAY);

  it('lists saved workouts by name, without the old versions an edit leaves behind', () => {
    expect(m.workouts.map((w) => w.name)).toEqual(['Arm Day', 'Leg Day']);
    expect(m.EX['Leg Day'].map((e) => e.name)).toEqual(['Squat', 'Lunge']);
  });

  it('keeps a session made before an edit on the version it was made from', () => {
    const old = m.entries.find((e) => e.av.id === 'p0')!.av;
    expect(m.EXV[old.exKey].map((e) => e.name)).toEqual(['Leg Press']);
  });

  it('puts each session on its day, marked done, today or planned', () => {
    expect(m.entries.map((e) => [e.m, e.d, e.av.s])).toEqual([
      [11, 1, 'c'],
      [11, 11, 't'],
    ]);
    expect(m.SEED[11][11].map((a) => a.id)).toEqual(['p1']);
  });

  it('ticks every exercise of a session done before ticks were kept', () => {
    expect(m.done.p0).toEqual(['Leg Press']);
    expect(m.done.p1).toEqual([]);
  });
});

describe('a day’s order', () => {
  it('puts warm-ups first and stretches last, however they were added', () => {
    const m = buildModel(
      rowsWith({
        workouts: [
          { id: 's', name: 'Cool Down', kind: 'lift', is_stretch: true },
          { id: 'l', name: 'Legs', kind: 'lift' },
          { id: 'w', name: 'Warm Up', kind: 'lift', is_warmup: true },
        ],
        plan: ['s', 'l', 'w'].map((id) => ({ id: 'p' + id, workout_id: id, scheduled_date: '2026-12-12' })),
      }),
      TODAY,
    );
    expect(m.SEED[11][12].map((a) => a.name)).toEqual(['Warm Up', 'Legs', 'Cool Down']);
  });
});

describe('each side (workout editor rule 12)', () => {
  const rows = rowsWith({
    workouts: [{ id: 'w1', name: 'Core', kind: 'lift' }],
    exercises: [exRow('e1', 'w1', 'Pallof Press'), exRow('e2', 'w1', 'Pallof Press')],
    plan: [{ id: 'p1', workout_id: 'w1', scheduled_date: '2026-12-10', done_exercises: ['Pallof Press'] }],
  });

  it('gives an exercise saved twice under one plain name its Left and Right', () => {
    const m = buildModel(rows, TODAY);
    expect(m.EX.Core.map((e) => e.name)).toEqual(['Pallof Press · Left', 'Pallof Press · Right']);
  });

  it('ticks both sides where the plain name was ticked', () => {
    expect(buildModel(rows, TODAY).done.p1).toEqual(['Pallof Press · Left', 'Pallof Press · Right']);
  });

  it('saves the fix back, but only from rows just read', async () => {
    buildModel(rows, TODAY);
    await new Promise((r) => setTimeout(r, 0));
    expect(saved.map((s) => s.table)).toEqual(['workout_exercises', 'workout_exercises', 'plan_entries']);
    saved.length = 0;
    buildModel(rows, TODAY, false);
    await new Promise((r) => setTimeout(r, 0));
    expect(saved).toEqual([]);
  });
});

describe('before a migration has run', () => {
  it('turns off what needs it', () => {
    const m = buildModel(
      rowsWith({
        programRows: null,
        profileRows: null,
        foundRows: null,
        charmRows: null,
        repeatDaysProbe: { error: true },
        weeksProbe: { error: true },
      } as Partial<PlanRows>),
      TODAY,
    );
    expect(m).toMatchObject({
      programsReady: false,
      profileReady: false,
      moonwalkReady: false,
      charmsReady: false,
      repeatDaysReady: false,
      weeksReady: false,
      holdReady: false,
      setLogReady: false,
      warmupReady: false,
    });
  });

  it('turns each on once its column or table is there', () => {
    const m = buildModel(
      rowsWith({
        workouts: [{ id: 'w1', name: 'A', kind: 'lift', is_warmup: false, is_stretch: false, is_yoga: false, is_run: false }],
        builtins: [{ name: 'Dead Hang', sets: 3, reps: null, hold_seconds: 30 }],
        plan: [{ id: 'p1', workout_id: 'w1', scheduled_date: '2026-12-01', set_log: null }],
      }),
      TODAY,
    );
    expect(m).toMatchObject({
      programsReady: true,
      holdReady: true,
      setLogReady: true,
      warmupReady: true,
      stretchReady: true,
      yogaReady: true,
      runReady: true,
    });
  });
});

describe('Chronicle entries', () => {
  const rows = (diary: unknown[]) =>
    rowsWith({
      workouts: [{ id: 'w1', name: 'Legs', kind: 'lift' }],
      plan: [{ id: 'p1', workout_id: 'w1', scheduled_date: '2026-12-09', status: 'completed' }],
      diary,
    });

  it('reads an entry onto its session’s day', () => {
    const m = buildModel(rows([{ plan_entry_id: 'p1', mood: 'happy', rpe: 7, notes: 'Strong' }]), TODAY);
    expect(m.DIARY.p1).toEqual({ m: 11, d: 9, mood: 'Happy', rpe: 7, note: 'Strong', workout: 'Legs' });
  });

  it('leaves mood and effort empty when they weren’t picked, and drops the old placeholder note', () => {
    const m = buildModel(rows([{ plan_entry_id: 'p1', mood: null, rpe: null, notes: 'No notes for this one.' }]), TODAY);
    expect(m.DIARY.p1).toMatchObject({ mood: null, rpe: 0, note: '' });
  });

  it('skips an entry whose session is gone', () => {
    expect(buildModel(rows([{ plan_entry_id: 'gone', mood: 'happy', rpe: 5, notes: '' }]), TODAY).DIARY).toEqual({});
  });
});

describe('programs', () => {
  const rows = rowsWith({
    programRows: [{ id: 'pr1', name: 'Splits' }],
    blockRows: [
      { id: 'b2', program_id: 'pr1', name: 'Build', weeks: 2, position: 1 },
      { id: 'b1', program_id: 'pr1', name: 'Base', weeks: 2, position: 0 },
    ],
    workouts: [{ id: 'pw', name: 'Legs', kind: 'lift', program_block_id: 'b1', program_days: [1, 3] }],
    runRows: [{ id: 'r1', program_id: 'pr1', start_date: '2026-11-29' }],
    plan: [{ id: 'p1', workout_id: 'pw', scheduled_date: '2026-12-07', program_run_id: 'r1' }],
  });
  const m = buildModel(rows, TODAY);

  it('orders a program’s blocks and adds up its weeks', () => {
    expect(m.programs[0].blocks.map((b) => b.name)).toEqual(['Base', 'Build']);
    expect(m.programs[0].weeks).toBe(4);
  });

  it('keeps a program’s own workouts out of the Spellbook', () => {
    expect(m.workouts).toEqual([]);
    expect(m.programs[0].blocks[0].workouts.map((w) => [w.name, w.days])).toEqual([['Legs', [1, 3]]]);
  });

  it('says where a session falls in its program (calendar rule 5)', () => {
    expect(m.entries[0].av.program).toMatchObject({ name: 'Splits', block: 'Base', week: 2, weeks: 2 });
  });

  it('leaves out a run whose program is gone and was never kept', () => {
    const lost = buildModel(rowsWith({ runRows: [{ id: 'r9', program_id: 'missing', start_date: '2026-11-29' }] }), TODAY);
    expect(lost.programRuns).toEqual([]);
  });
});
