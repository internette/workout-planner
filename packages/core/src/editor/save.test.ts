import type { Exercise } from '../types';
import { changesWorkout, editOf, nameTaken, otherThanWeight, planQuestion, sessionQuestion, weightChanges } from './save';

// docs/specs/workout-editor.md, rules 13, 15, 16 and 30–33: what an edit to a session changes, and the question Save
// asks about how far it goes.

const ex = (id: string | undefined, name: string, over: Partial<Exercise> = {}): Exercise => ({
  id, name, sets: '3 × 8', weight: '40 lb', rest: '90 sec', i: 'dumbbell', areas: ['Chest'], ...over,
});
const before = [ex('a', 'Bench Press'), ex('b', 'Row'), ex('c', 'Curl')];
const base = { entryId: 'e1', workoutId: 'w1', before, minutes: 40, quick: false };

describe('the edit', () => {
  it('is empty when nothing changed, so Save asks nothing', () => {
    const e = editOf({ ...base, now: before });
    expect(changesWorkout(e)).toBe(false);
    expect(e.durationMinutes).toBeUndefined();
  });

  it('keeps only the fields that changed', () => {
    const e = editOf({ ...base, now: [ex('a', 'Bench Press', { weight: '45 lb' }), before[1], before[2]] });
    expect(e.exercises.update).toEqual([{ id: 'a', patch: { weight: '45 lb' } }]);
    expect(changesWorkout(e)).toBe(true);
  });

  it('takes out the ones removed and adds the new ones after, with the length following (rule 15)', () => {
    const e = editOf({ ...base, now: [before[0], before[1], ex(undefined, 'Fly')] });
    expect(e.exercises.removeIds).toEqual(['c']);
    expect(e.exercises.add.map((x) => x.name)).toEqual(['Fly']);
    expect(e.exercises.add[0].id).toBeUndefined();
    expect(e.exercises.order).toBeUndefined();
    // One out, one in: the same length.
    expect(e.durationMinutes).toBeUndefined();
  });

  it('adds ten minutes for an exercise added', () => {
    expect(editOf({ ...base, now: [...before, ex(undefined, 'Fly')] }).durationMinutes).toBe(50);
  });

  it('sends the whole order only when the list was moved around (rule 13)', () => {
    const e = editOf({ ...base, now: [before[2], before[0], before[1]] });
    expect(e.exercises.order).toEqual(['Curl', 'Bench Press', 'Row']);
  });

  it('takes a new name and notes, but not a blank name', () => {
    const e = editOf({ ...base, now: before, name: { was: 'Push day', now: ' Push day A ' }, notes: { was: '', now: 'Slow negatives' } });
    expect(e.name).toBe('Push day A');
    expect(e.notes).toBe('Slow negatives');
    expect(changesWorkout(e)).toBe(true);
    expect(editOf({ ...base, now: before, name: { was: 'Push day', now: '  ' } }).name).toBeUndefined();
  });

  it("doesn't count a new date as a change to the workout (rule 30)", () => {
    expect(changesWorkout(editOf({ ...base, now: before, moveTo: '2027-01-05' }))).toBe(false);
  });
});

describe("a program session's weights (rule 31)", () => {
  it('lists each weight changed, with what it was', () => {
    const now = [ex('a', 'Bench Press', { weight: '45 lb' }), before[1], before[2]];
    expect(weightChanges(before, now)).toEqual([{ name: 'Bench Press', weight: '45 lb', from: '40 lb' }]);
    expect(otherThanWeight(editOf({ ...base, now }))).toBe(false);
    expect(otherThanWeight(editOf({ ...base, now: [ex('a', 'Bench Press', { sets: '4 × 8' }), before[1], before[2]] }))).toBe(true);
  });

  it('says how far a weight goes, by as much, through the last date', () => {
    const q = planQuestion({
      workoutName: 'Push day',
      planName: 'Beginner Lifting',
      weights: [{ name: 'Bench Press', weight: '45 lb', from: '40 lb' }],
      scope: { count: 5, last: '2027-01-15' },
      otherChange: false,
    });
    expect(q.body).toBe('“Push day” is part of Beginner Lifting.');
    expect(q.choice).toBe('update');
    expect(q.options.map((o) => o.title)).toEqual(['Only this workout', 'This workout and later ones']);
    expect(q.options[1].description).toBe('Bench Press goes up 5 lb in the 5 later workouts that have it, through Jan 15. Done workouts keep their weights.');
  });

  it('starts on Only this workout, in plainer words, when nothing later has it', () => {
    const q = planQuestion({ workoutName: 'Push day', planName: 'Beginner Lifting', weights: [], scope: null, otherChange: true });
    expect(q.choice).toBe('new');
    expect(q.options[1].description).toBe('Changes the later “Push day” sessions too. Done ones keep the old version.');
  });
});

describe("a saved workout's session (rule 30)", () => {
  it('starts on Only this workout and counts the sessions ahead', () => {
    const q = sessionQuestion('Push day', 3, 2);
    expect(q.choice).toBe('new');
    expect(q.body).toBe('“Push day” has 3 other sessions.');
    expect(q.options.map((o) => o.title)).toEqual(['Only this workout', 'This one and the saved workout']);
    expect(q.options[1].description).toBe('Also changes the 2 upcoming sessions. Past and completed sessions keep the old version.');
  });

  it('names the Spellbook when it has no other sessions', () => {
    expect(sessionQuestion('Push day', 0, 0).options[1].description).toBe('Changes “Push day” in your Spellbook too.');
  });
});

describe('the name (rule 6)', () => {
  const workouts = [{ id: 'w1', name: 'Push day' }, { id: 'w2', name: 'Pull day' }];
  it("says when another saved workout has it, ignoring case", () => {
    expect(nameTaken(workouts, 'pull DAY', 'Push day', 'w1')).toBe('You already have a workout called “Pull day”. Give this one another name.');
    expect(nameTaken(workouts, 'Push Day', 'Push day', 'w1')).toBe('');
    expect(nameTaken(workouts, 'Leg day', 'Push day', 'w1')).toBe('');
  });
});
