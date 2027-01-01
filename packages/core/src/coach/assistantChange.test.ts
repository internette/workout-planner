import { changeLine, toSuggestion } from './assistantChange';
import { exercisePlan, movePlan, type Hit } from './checkIn';

// docs/specs/assistant-plans.md rules 49 and 50: a change from the assistant, as the coach's Suggestion, and its card line.

const day = (iso: string) => ({ '2027-01-05': 'Tue, Jan 5', '2027-01-07': 'Thu, Jan 7' })[iso] ?? iso;

describe('toSuggestion', () => {
  it('turns a heavier weight into the coach’s suggestion', () => {
    expect(toSuggestion({ kind: 'heavier', exercise: 'Squat', weight_lb: 45, why: 'All sets done twice.' })).toEqual({
      suggestion: {
        kind: 'heavier',
        exercise: 'Squat',
        workout: null,
        text: 'All sets done twice.',
        change: { weight_lb: 45, reps: null, sets: null, hold_seconds: null, from_date: null, to_date: null, new_exercise: null },
      },
    });
  });

  it('says what each kind needs', () => {
    expect(toSuggestion({ kind: 'swap' })).toEqual({ problems: ['kind must be one of: heavier, lighter, more_reps, longer_hold, move_day, add.'] });
    expect(toSuggestion({ kind: 'heavier', exercise: 'Squat' })).toEqual({ problems: ['weight_lb is missing: the new weight in pounds.'] });
    expect(toSuggestion({ kind: 'more_reps' })).toEqual({ problems: ['exercise is missing.', 'reps or sets is needed: the new reps a set, or sets.'] });
    expect(toSuggestion({ kind: 'longer_hold', exercise: 'Plank', hold_seconds: 2 })).toEqual({ problems: ['hold_seconds is missing: the new seconds a set.'] });
    expect(toSuggestion({ kind: 'move_day', workout: 'Leg Day', from_date: 'Tuesday' })).toEqual({ problems: ['from_date and to_date are needed (YYYY-MM-DD).'] });
    expect(toSuggestion({ kind: 'add', new_exercise: 'Face Pull' })).toEqual({ problems: ['workout is missing: the workout to add it to.'] });
  });
});

describe('changeLine', () => {
  const hit = (entryId: string, date: string, weight: string): Hit => ({ entryId, date, workoutName: 'Leg Day', exercise: { name: 'Squat', sets: '3 × 8', weight, rest: '90 sec', i: 'h' } as Hit['exercise'] });

  it('says the exercise, before and after, and how many workouts', () => {
    const s = toSuggestion({ kind: 'heavier', exercise: 'Squat', weight_lb: 45 });
    if (!('suggestion' in s)) throw new Error('not made');
    const p = exercisePlan(s.suggestion, [hit('1', '2027-01-05', '40 lb'), hit('2', '2027-01-07', '40 lb')]);
    expect(changeLine(p, day)).toBe('Squat: 40 lb → 45 lb in 2 workouts');
  });

  it('says the day a move goes from and to', () => {
    const s = toSuggestion({ kind: 'move_day', workout: 'Leg Day', from_date: '2027-01-05', to_date: '2027-01-07' });
    if (!('suggestion' in s)) throw new Error('not made');
    expect(changeLine(movePlan(s.suggestion, '2027-01-01', { entryId: '9' }), day)).toBe('Leg Day: Tue, Jan 5 → Thu, Jan 7');
  });

  it('is empty when the change would do nothing', () => {
    expect(changeLine({ kind: 'none', why: 'x', short: 'x' }, day)).toBe('');
  });
});
