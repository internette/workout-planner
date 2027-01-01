jest.mock('server-only', () => ({}));
jest.mock('../../frontend/data/supabase', () => ({ supabase: {} }));
import { planEntry, planLog, planMove, plannedMinutes } from './changes';
import { picture } from './picture';
import { rows, TODAY } from './testRows';

// docs/specs/assistant-plans.md, "What the assistant can do straight away" (rules 25–31), against the same rows as
// views.test.ts: Leg Day (Squat 3 × 8 at 40 lb, Lunge 3 × 8 at 20 lb) done on Dec 20, 27 and 30 and missed on Tue
// Dec 29; Upper A done on Dec 28; today (Thu Dec 31) Leg Day still to do and Core under way, with its Plank ticked.

const withTimedPlank = () => {
  const r: any = rows();
  r.exercises = r.exercises.map((e: any) => (e.name === 'Plank' ? { ...e, reps: null, hold_seconds: 45, weight_value: null } : e));
  return r;
};
const pic = picture(withTimedPlank(), TODAY, []);
const legDayLength = plannedMinutes(pic.model.entries.find((x) => x.av.id === 'p29')!.av.time);

describe('logging a workout (rule 26)', () => {
  it('logs a missed workout as "I did it" does: every exercise ticked, every set as planned, its planned length', () => {
    const p: any = planLog(pic, { date: '2026-12-29', workout: 'leg day' });
    expect(p.entryId).toBe('p29');
    expect(p.names).toEqual(['Squat', 'Lunge']);
    expect(p.completed).toBe(true);
    expect(p.log).toEqual({
      Squat: [{ w: 40, r: 8 }, { w: 40, r: 8 }, { w: 40, r: 8 }],
      Lunge: [{ w: 20, r: 8 }, { w: 20, r: 8 }, { w: 20, r: 8 }],
    });
    expect(legDayLength).toBeGreaterThan(0);
    expect(p.finish).toEqual({ ride: false, minutes: legDayLength });
    expect(p.text).toBe(`Logged Leg Day on Tue, Dec 29: 6 sets as planned, ${legDayLength} min.`);
  });

  it('uses the sets the person gave, and the time', () => {
    const p: any = planLog(pic, {
      date: '2026-12-29',
      workout: 'Leg Day',
      exercises: [{ name: 'squat', sets: [{ weight_lb: 95, reps: 8 }, { weight_lb: 95, reps: 8 }, { weight_lb: 95, reps: 6 }] }],
      minutes: 40,
    });
    expect(p.log.Squat).toEqual([{ w: 95, r: 8 }, { w: 95, r: 8 }, { w: 95, r: 6 }]);
    expect(p.log.Lunge).toHaveLength(3);
    expect(p.finish.minutes).toBe(40);
  });

  it('leaves skipped exercises unticked', () => {
    const p: any = planLog(pic, { date: '2026-12-29', workout: 'Leg Day', skipped: ['Lunge'] });
    expect(p.names).toEqual(['Squat']);
    expect(p.completed).toBe(false);
    expect(p.log.Lunge).toBeUndefined();
    expect(p.text).toContain('1 exercise left unticked');
  });

  it('keeps what was already ticked, and logs no sets for a timed exercise (live workout spec, rule 26)', () => {
    const p: any = planLog(pic, { date: TODAY, workout: 'Core' });
    expect(p.names).toEqual(['Plank', 'Dead Bug']);
    expect(p.log.Plank).toBeUndefined();
    expect(p.log['Dead Bug']).toHaveLength(3);
  });

  it('never logs a day ahead (live workout spec, rule 42)', () => {
    expect(planLog(pic, { date: '2027-01-02', workout: 'Leg Day' })).toMatch(/still ahead/);
  });

  it('doesn’t log a workout already done', () => {
    expect(planLog(pic, { date: '2026-12-27', workout: 'Leg Day' })).toBe('Leg Day on Sun, Dec 27 is already done.');
  });

  it('says which workouts and exercises there are when a name doesn’t match', () => {
    expect(planLog(pic, { date: TODAY, workout: 'Arms' })).toBe('There\'s no "Arms" on Thu, Dec 31. On that day: Leg Day, Core.');
    expect(planLog(pic, { date: '2026-12-29', workout: 'Leg Day', skipped: ['Curl'] })).toMatch(/no "Curl".*Its exercises: Squat, Lunge/);
  });
});

describe('writing a Chronicle entry (rule 27)', () => {
  it('writes a new entry with a mood, in the app’s words', () => {
    expect(planEntry(pic, { date: '2026-12-30', workout: 'Leg Day', mood: 'happy', notes: 'Easy today.' })).toEqual({
      entryId: 'p30', mood: 'Happy', rpe: null, note: 'Easy today.', text: 'Wrote the Chronicle entry for Leg Day on Wed, Dec 30.',
    });
  });

  it('changes only what’s given on an entry already there, and can add to its notes', () => {
    expect(planEntry(pic, { date: '2026-12-27', workout: 'Leg Day', effort: 'Easy' })).toMatchObject({ mood: 'Happy', rpe: 1, note: 'Felt strong.' });
    expect(planEntry(pic, { date: '2026-12-27', workout: 'Leg Day', notes: 'Knees fine.', add_to_notes: true })).toMatchObject({
      note: 'Felt strong.\n\nKnees fine.', text: 'Changed the Chronicle entry for Leg Day on Sun, Dec 27.',
    });
  });

  it('needs a mood or an effort (Chronicle spec, rule 2)', () => {
    expect(planEntry(pic, { date: '2026-12-30', workout: 'Leg Day', notes: 'Hi' })).toBe('An entry needs a mood or an effort at least.');
  });

  it('refuses a mood or effort the app doesn’t have, and a day ahead', () => {
    expect(planEntry(pic, { date: '2026-12-30', workout: 'Leg Day', mood: 'Tired' })).toMatch(/Mood is one of/);
    expect(planEntry(pic, { date: '2027-01-02', workout: 'Leg Day', mood: 'Happy' })).toMatch(/still ahead/);
  });
});

describe('moving a workout (rule 28)', () => {
  it('moves a workout that hasn’t started to a day ahead', () => {
    expect(planMove(pic, { date: TODAY, workout: 'Leg Day', to: '2027-01-02' })).toEqual({
      entryId: 'p31a', from: TODAY, to: '2027-01-02', text: 'Moved Leg Day from Thu, Dec 31 to Sat, Jan 2.',
    });
  });

  it('asks first when the same workout is already on that day, as Do it today does', () => {
    expect(planMove(pic, { date: '2026-12-29', workout: 'Leg Day', to: TODAY })).toMatch(/already on Thu, Dec 31.*move_anyway/);
    expect(planMove(pic, { date: '2026-12-29', workout: 'Leg Day', to: TODAY, move_anyway: true })).toMatchObject({ entryId: 'p29', to: TODAY });
  });

  it('leaves a workout that has started on its day (calendar spec, rule 23)', () => {
    expect(planMove(pic, { date: TODAY, workout: 'Core', to: '2027-01-02' })).toMatch(/already been started/);
  });

  it('doesn’t move to a day gone by', () => {
    expect(planMove(pic, { date: TODAY, workout: 'Leg Day', to: '2026-12-30' })).toMatch(/has gone by/);
  });
});
