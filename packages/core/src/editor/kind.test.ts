import { editOf, kindChange, type KindInput } from './save';
import { kindOf, liftTypeChoices, rideTypeChip, rideTypeChoices, typeChip } from './kind';
import type { Exercise } from '../types';

// docs/specs/workout-editor.md, rules 1–3 and 15: a workout's type and the Warm-up switch in Edit.

const ready = { warmup: true, stretch: true, yoga: true };
const k = (o: Partial<KindInput['now']> = {}, saved: Partial<KindInput['saved']> = {}, r = ready): KindInput => ({
  saved: { kind: 'main', warmup: false, ...saved },
  now: { kind: 'main', warmup: false, ...o },
  ready: r,
});
const ex = (id: string, name: string): Exercise => ({ id, name, sets: '3 × 10', weight: '', rest: '60 sec', i: 'h', areas: ['Legs'] });

describe("a workout's type and warm-up in Edit", () => {
  it('offers Lifting, Stretching and Yoga to a lift, with the ride types dimmed, and only the kinds the database has', () => {
    const all = liftTypeChoices({ stretch: true, yoga: true, run: true });
    expect(all.map((c) => [c.title, c.can])).toEqual([
      ['Lifting', true],
      ['Cycling', false],
      ['Stretching', true],
      ['Yoga', true],
      ['Run/Walk', false],
    ]);
    expect(liftTypeChoices({ stretch: false, yoga: true, run: false }).map((c) => c.title)).toEqual(['Lifting', 'Cycling', 'Yoga']);
  });

  it('names the chip after the kind', () => {
    expect(typeChip('stretch')).toEqual({ label: 'Stretching', icon: 'lunge' });
    expect(typeChip(kindOf({ yoga: true })).label).toBe('Yoga');
    expect(typeChip(kindOf({})).label).toBe('Lifting');
  });

  it('sends only what changed, and only flags the database has', () => {
    expect(kindChange(k()).fields).toEqual({});
    expect(kindChange(k({ warmup: true })).fields).toEqual({ warmup: true });
    expect(kindChange(k({ kind: 'yoga' }, { kind: 'stretch' })).fields).toEqual({ stretch: false, yoga: true });
    expect(kindChange(k({ kind: 'yoga' }, {}, { warmup: true, stretch: false, yoga: true })).fields).toEqual({ yoga: true });
    expect(kindChange(k({ warmup: true }, {}, { warmup: false, stretch: true, yoga: true })).fields).toEqual({});
  });

  it('gives a fresh length estimate when the kind or warm-up changes', () => {
    const list = [ex('1', 'Squat'), ex('2', 'Lunge')];
    const base = { entryId: 'e', workoutId: 'w', before: list, now: list, minutes: 45, quick: false };
    expect(editOf(base).durationMinutes).toBeUndefined();
    const stretched = editOf({ ...base, kind: k({ kind: 'stretch' }) });
    expect(stretched.stretch).toBe(true);
    expect(stretched.durationMinutes).toBeLessThan(45);
  });

  it('lets a ride become a run or walk and back, and nothing else (rule 2)', () => {
    const c = rideTypeChoices({ stretch: true, yoga: true, run: true });
    expect(c.filter((x) => x.can).map((x) => x.value)).toEqual(['cycle', 'run']);
    expect(rideTypeChip(true).label).toBe('Run/Walk');
    expect(rideTypeChip(false).label).toBe('Cycling');
  });
});
