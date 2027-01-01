import { programPage } from './program';
import type { BuiltinWorkout, Exercise, Model, Program, ProgramRun } from '../types';

// docs/specs/programs.md: a program's page lists its blocks, their workouts and weekdays, and for week-by-week blocks
// each week with each lift and its weight (rule 7); while it runs, how far through it you are (rule 8); a built-in one
// opens read-only (rule 5) and its workouts open their own pages (rule 9).

const TODAY = '2027-01-06';
const ex = (name: string, weight = '—'): Exercise => ({ name, sets: '3 × 8', weight, rest: '60 sec', i: '', areas: [] });
const pw = (id: string, name: string, days: number[], week: number | null, list: Exercise[]) =>
  ({ id, name, kind: 'lift', time: '~40 min', minutes: 40, areas: [], icon: 'h', iconColor: null, exercises: list.map((e) => e.name), exKey: id, days, week, list }) as unknown as Program['blocks'][number]['workouts'][number];
const own: Program = {
  id: 'p1',
  name: 'Strong',
  notes: 'Go steady',
  weeks: 3,
  blocks: [
    { id: 'b1', name: 'Base', weeks: 1, position: 0, byWeek: false, workouts: [pw('w1', 'Legs', [1, 4], null, [ex('Squat', '95 lb'), ex('Lunge')])] },
    {
      id: 'b2',
      name: '',
      weeks: 2,
      position: 1,
      byWeek: true,
      workouts: [pw('w2', 'Legs', [1], 1, [ex('Squat', '100 lb')]), pw('w3', 'Legs', [1], 2, [ex('Squat', '105 lb')])],
    },
  ],
};
const run: ProgramRun = { id: 'r1', programId: 'p1', name: 'Strong', snapshot: null, start: '2027-01-03', startBlock: 0, end: '2027-01-23', ended: false, endedOn: null, pushes: [] };
const catalog = [{ id: 'bw1', name: 'Splits', kind: 'lift', time: '~30 min', minutes: 30, areas: [], icon: 's', iconColor: null, exercises: ['Lunge Stretch'], builtin: true, list: [ex('Lunge Stretch')] } as unknown as BuiltinWorkout];
const model = (extra: Partial<Model> = {}) =>
  ({
    programs: [own],
    programRuns: [run],
    builtinPrograms: [{ id: 'splits', name: 'Splits program', notes: '', weeks: 4, blocks: [{ name: 'Base', weeks: 4, days: [['Splits'], [], ['Splits'], [], [], [], []] }] }],
    builtinWorkouts: catalog,
    entries: [
      { m: 0, d: 4, av: { s: 'c', program: { runId: 'r1' } } },
      { m: 0, d: 7, av: { s: 'u', program: { runId: 'r1' } } },
    ],
    ...extra,
  }) as unknown as Model;

describe("a program's page (rules 7 and 8)", () => {
  const v = programPage(model(), 'p1', TODAY)!;

  it('sums it up and says where the run is', () => {
    expect(v).toMatchObject({ name: 'Strong', eyebrow: 'Program', builtin: false, editLabel: 'Edit', chips: ['3 weeks', '2 days a week'] });
    expect(v.runs).toEqual([{ key: 'r1', label: 'Running · Base · week 1 of 1', dates: 'Jan 3 – Jan 23', canPush: true }]);
  });

  it('counts sessions done of all the run puts on the calendar', () => {
    expect(v.progress).toEqual({ pct: 25, figure: '1/4', valueText: '1 of 4 sessions done' });
  });

  it('lists a block’s workouts with their days; a week-by-week block each week with its lifts', () => {
    expect(v.blocks[0]).toMatchObject({ name: 'Base', range: 'Week 1', summary: '1 workout, 2 days a week' });
    expect(v.blocks[0].weeks[0].workouts[0].meta).toBe('Mon, Thu · 2 exercises · ~40 min');
    expect(v.blocks[1]).toMatchObject({ name: 'Block 2', range: 'Weeks 2–3', summary: '1 workout, week by week' });
    expect(v.blocks[1].weeks.map((w) => [w.label, w.workouts[0].meta])).toEqual([
      ['Week 2', 'Mon · Squat 100 lb · ~40 min'],
      ['Week 3', 'Mon · Squat 105 lb · ~40 min'],
    ]);
    expect(v.blocks[0].strip[1]).toMatchObject({ day: 'Monday', letter: 'M', label: 'Legs' });
    expect(v.blocks[0].strip[0].label).toBe('Rest');
  });

  it('has no run or progress once the run has ended', () => {
    const ended = programPage(model({ programRuns: [{ ...run, ended: true }] }), 'p1', TODAY)!;
    expect(ended.runs).toEqual([]);
    expect(ended.progress).toBeNull();
  });
});

describe('a built-in program (rules 5 and 9)', () => {
  it('opens read-only, copied to change it, and its workouts open their own pages', () => {
    const v = programPage(model(), 'builtin:splits', TODAY)!;
    expect(v).toMatchObject({ eyebrow: 'Built-in program', builtin: true, editLabel: 'Copy to my programs', runs: [], progress: null });
    expect(v.blocks[0].weeks[0].workouts[0]).toMatchObject({ id: 'bw1', name: 'Splits', meta: 'Sun, Tue · 1 exercise · ~30 min', builtin: true });
  });

  it('is null once it’s gone', () => {
    expect(programPage(model(), 'nope', TODAY)).toBeNull();
  });
});
