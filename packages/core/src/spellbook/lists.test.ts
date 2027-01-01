import { spellbookLists } from './lists';
import type { Exercise, Model } from '../types';

// docs/specs/spellbook.md, rules 1–6: the lists, their groups, search and filters, and how many are showing.

const TODAY = '2027-01-06';
const ex = (name: string, areas: string[], equipment: string[] | null = null): Exercise => ({ id: 'x-' + name, name, sets: '3 × 8', weight: '40 lb', rest: '60 sec', i: 'h', areas, equipment }) as Exercise;
const NONE = { q: '', areas: [], equipment: [], kind: 'all' };
function model(extra: Partial<Model> = {}): Model {
  return {
    workouts: [
      { id: 'w1', name: 'Pull day', kind: 'lift', exercises: ['Lat Pulldown', 'Curl'], time: '~45 min', areas: ['Back', 'Arms'] },
      { id: 'w2', name: 'Hip opener', kind: 'lift', exercises: ['Pigeon'], time: '~15 min', areas: ['Hips'], stretch: true, warmup: true },
    ],
    builtinWorkouts: [{ id: 'b1', name: 'Full body', kind: 'lift', exercises: ['Squat'], time: '~40 min', areas: ['Legs'], builtin: true, category: 'Strength', list: [ex('Squat', ['Legs'], ['Barbell'])] }],
    EX: { 'Pull day': [ex('Lat Pulldown', ['Back'], ['Cable machine']), ex('Curl', ['Arms'], ['Dumbbells'])], 'Hip opener': [ex('Pigeon', ['Hips'], [])] },
    library: [ex('Plank', ['Core'], [])],
    builtins: [ex('Push-up', ['Chest'], []), ex('Bench press', ['Chest'], ['Barbell'])],
    programsReady: true,
    programs: [],
    programRuns: [],
    builtinPrograms: [{ id: 'p1', name: 'Splits', notes: '', weeks: 4, blocks: [{ name: '', weeks: 4, days: [['Full body'], [], ['Full body'], [], [], [], []] }] }],
    entries: [],
    ...extra,
  } as unknown as Model;
}

describe('the lists (rules 1–3)', () => {
  it('lists their workouts, then the built-in ones by group, each with its kind and one line', () => {
    const v = spellbookLists(model(), 'workouts', NONE, '', TODAY);
    expect(v.views.map((x) => x.label)).toEqual(['Workouts', 'Exercises', 'Programs']);
    expect(v.workouts.map((g) => [g.label, g.count])).toEqual([['Your workouts', '2 workouts'], ['Built-in · Strength', '1 workout']]);
    expect(v.workouts[0].items[1]).toMatchObject({ name: 'Hip opener', typeLabel: 'Warm-up · Stretching', meta: '1 exercise · ~15 min' });
    expect(v.count).toBe('3 workouts');
    // Only the kinds there are any of.
    expect(v.kindOptions.map((o) => o.value)).toEqual(['all', 'main', 'warmups', 'stretches']);
  });

  it('lists exercises by workout, then their own, then the built-in catalog by main area', () => {
    const v = spellbookLists(model(), 'exercises', NONE, '', TODAY);
    expect(v.exercises.map((g) => g.label)).toEqual(['Pull day', 'Hip opener', 'Your own exercises', 'Built-in · Chest']);
    expect(v.count).toBe('6 exercises');
  });

  it('lists built-in programs with their weeks and days a week', () => {
    const v = spellbookLists(model(), 'programs', NONE, '', TODAY);
    expect(v.programs.builtin).toEqual([{ id: 'builtin:p1', name: 'Splits', meta: '4 weeks · 2 days a week', builtin: true }]);
    expect(v.count).toBe('1 program');
  });
});

describe('search and filters (rules 4–6)', () => {
  it('narrows by search and says how many are showing', () => {
    const v = spellbookLists(model(), 'workouts', { ...NONE, q: 'curl' }, 'curl', TODAY);
    expect(v.workouts.flatMap((g) => g.items.map((w) => w.name))).toEqual(['Pull day']);
    expect([v.count, v.results, v.showLabel]).toEqual(['1 of 3 workouts', '1 workout found.', 'Show 1 workout']);
  });

  it('keeps what needs only the equipment picked, and shows each filter as a chip', () => {
    const v = spellbookLists(model(), 'exercises', { ...NONE, equipment: ['Dumbbells'], areas: ['Arms', 'Chest'] }, '', TODAY);
    expect(v.exercises.flatMap((g) => g.items.map((e) => e.name))).toEqual(['Curl', 'Push-up']);
    expect(v.active.map((a) => a.label)).toEqual(['Arms', 'Chest', 'Dumbbells']);
  });

  it('says what nothing matched', () => {
    const v = spellbookLists(model(), 'workouts', { ...NONE, q: 'zzz' }, 'zzz', TODAY);
    expect(v.noMatch).toMatch(/^No workouts match “zzz”/);
    expect(v.showLabel).toBe('Nothing matches');
  });
});
