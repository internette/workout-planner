import { PLAN_READS, planRowsFrom, type PlanRowKey, type ReadAnswer } from './reads';

// Phone app spec, rule 13: the phone reads the same rows as the web app, from one list. AGENTS.md, Database changes:
// the app must work before each migration runs, so a table a migration adds stands in as empty (or none) until then.

const answers = (over: Partial<Record<PlanRowKey, ReadAnswer>> = {}) =>
  Object.fromEntries(PLAN_READS.map((r) => [r.key, over[r.key] ?? { data: [{ id: r.key }], error: null }])) as Record<PlanRowKey, ReadAnswer>;

const missing = { data: null, error: { message: 'relation does not exist', code: '42P01' } };

describe('the reads', () => {
  it('reads each kind of row once', () => {
    const keys = PLAN_READS.map((r) => r.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("keeps the built-in catalog everyone's, and everything else the person's own", () => {
    expect(PLAN_READS.filter((r) => !r.own).map((r) => r.table)).toEqual(['builtin_exercises', 'builtin_workouts', 'builtin_programs']);
  });
});

describe('turning the answers into rows', () => {
  it('passes each table on as it came', () => {
    const rows = planRowsFrom(answers());
    expect(rows.workouts).toEqual([{ id: 'workouts' }]);
    expect(rows.pushRows).toEqual([{ id: 'pushRows' }]);
  });

  it('keeps only whether a probe worked', () => {
    const rows = planRowsFrom(answers({ weeksProbe: { data: null, error: { message: 'no column' } } }));
    expect(rows.repeatDaysProbe).toEqual({ error: false });
    expect(rows.weeksProbe).toEqual({ error: true });
  });

  it('stands in an empty list, or none, for a table a migration has not added yet', () => {
    const rows = planRowsFrom(answers({ builtinWorkoutRows: missing, programRows: missing, profileRows: { ...missing, error: { ...missing.error, code: 'PGRST205' } } }));
    expect(rows.builtinWorkoutRows).toEqual([]);
    expect(rows.programRows).toBeNull();
    expect(rows.profileRows).toBeNull();
  });

  it('fails on a real error, and on a missing table the plan cannot do without', () => {
    expect(() => planRowsFrom(answers({ programRows: { data: null, error: { message: 'timeout' } } }))).toThrow('timeout');
    expect(() => planRowsFrom(answers({ workouts: missing }))).toThrow();
  });
});
