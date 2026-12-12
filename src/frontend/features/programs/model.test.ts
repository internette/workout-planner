jest.mock('../../data/supabase', () => ({ supabase: {} }));
import type { BuiltinProgram, BuiltinWorkout, Exercise } from '@/frontend/data/plannerData';
import { BUILTIN, liftsLine, metaOf, shownBuiltin } from './model';

// docs/specs/programs.md: a program is blocks of weeks with workouts on weekdays (rule 1); a built-in one opens
// read-only (rule 5); a program's page lists its blocks, their workouts and weekdays, and for week-by-week blocks each
// lift and its weight (rule 7).

const ex = (name: string, weight = '—'): Exercise => ({ name, sets: '3 × 8', weight, rest: '60 sec', i: '', areas: [] });

describe('each lift and its weight (rule 7)', () => {
  it('names the first two lifts with their weights, and how many more', () => {
    expect(liftsLine([ex('Bench Press', '100 lb'), ex('Barbell Row', '90 lb')])).toBe('Bench Press 100 lb · Barbell Row 90 lb');
    expect(liftsLine([ex('A', '10 lb'), ex('B', '20 lb'), ex('C', '30 lb'), ex('D', '40 lb')])).toBe('A 10 lb · B 20 lb · +2');
  });

  it('names an exercise done on each side once', () => {
    expect(liftsLine([ex('Split Squat · Left', '20 lb'), ex('Split Squat · Right', '20 lb')])).toBe('Split Squat 20 lb');
  });

  it('says how many exercises a workout with no weights has', () => {
    expect(liftsLine([ex('Plank'), ex('Dead Hang')])).toBe('2 exercises');
  });
});

describe('a built-in program (rules 1, 5 and 6)', () => {
  const workout = (name: string, list: Exercise[]): BuiltinWorkout =>
    ({ id: name, name, kind: 'lift', time: '~40 min', minutes: 40, areas: [], icon: 'h', iconColor: null, exercises: list.map((e) => e.name), notes: '', warmup: false, stretch: false, yoga: false, builtin: true, list }) as BuiltinWorkout;
  const catalog = [workout('Legs', [ex('Squat', '95 lb')]), workout('Splits', [ex('Lunge Stretch')])];
  const days = (map: Record<number, string[]>) => Array.from({ length: 7 }, (_, d) => map[d] || []);
  const program: BuiltinProgram = {
    id: 'splits',
    name: 'Splits program',
    notes: '',
    weeks: 6,
    blocks: [
      { name: 'Base', weeks: 4, days: days({ 0: ['Splits'], 2: ['Splits', 'Legs'], 4: ['Splits'], 6: ['Splits'] }) },
      { name: 'Build', weeks: 2, days: days({ 1: ['Legs', 'Missing'] }) },
    ],
  };
  const shown = shownBuiltin(program, catalog);

  it('is marked built-in, so it opens read-only', () => {
    expect(shown.builtin).toBe(true);
    expect(shown.id).toBe(BUILTIN + 'splits');
  });

  it('lists each block’s workouts once, with the weekdays each falls on', () => {
    expect(shown.blocks[0].workouts.map((w) => [w.name, w.days])).toEqual([
      ['Splits', [0, 2, 4, 6]],
      ['Legs', [2]],
    ]);
  });

  it('leaves out a workout the catalog doesn’t have', () => {
    expect(shown.blocks[1].workouts.map((w) => w.name)).toEqual(['Legs']);
  });

  it('sums it up: weeks, blocks, and its busiest block’s days a week', () => {
    expect(metaOf(shown)).toBe('6 weeks · 2 blocks · 4 days a week');
  });
});
