import { editWaiting, hasWaitingList, PHONE_SAVED, UNSYNCED } from './onPhone';
import type { Exercise, WorkoutEdit } from '../types';

const row: Exercise = { name: 'Row', sets: '3 × 10', weight: '40 lb', rest: '90 sec', i: '', areas: ['Back'] };
const edit = (more: Partial<WorkoutEdit> = {}): WorkoutEdit => ({
  entryId: 'e1',
  workoutId: 'w1',
  exercises: { update: [], removeIds: [], add: [] },
  repeatDates: [],
  ...more,
});

describe('Save on a weak signal (workout editor spec, rules 35–39)', () => {
  it('keeps Only this workout as the session’s own copy with the list shown and the workout’s columns (rule 37)', () => {
    const w = editWaiting({ edit: edit({ name: 'Pull day' }), list: [row], todayIso: '2027-01-01', withList: true });
    expect(w.swap).toEqual([row]);
    expect(w.patch).toEqual({ workout: { name: 'Pull day' }, entry: {} });
    expect(w.template).toBeUndefined();
    expect(w.spread).toBeUndefined();
  });

  it('keeps a change of date alone as the session’s own column, without touching the workout (rule 35)', () => {
    const w = editWaiting({ edit: edit({ moveTo: '2027-01-05' }), list: [row], todayIso: '2027-01-01', withList: false });
    expect(w).toEqual({ patch: { workout: {}, entry: { scheduled_date: '2027-01-05' } } });
  });

  it('keeps This one and the saved workout as the edit to the workout, shown on this session at once (rule 38)', () => {
    const e = edit({ notes: 'Slow lowers' });
    const w = editWaiting({ edit: e, list: [row], todayIso: '2027-01-01', withList: false, toWorkout: {} });
    expect(w.template).toEqual({ edit: e, todayIso: '2027-01-01', list: [row], workout: { notes: 'Slow lowers' } });
    expect(w.swap).toBeUndefined();
    expect(w.patch).toBeUndefined();
  });

  it('carries a program’s weights to its later workouts, worked out once when it first reaches the server (rule 38)', () => {
    const weights = [{ name: 'Row', weight: '45 lb', from: '40 lb' }];
    const w = editWaiting({ edit: edit(), list: [row], todayIso: '2027-01-01', withList: false, toWorkout: { carry: { runId: 'r1', weights } } });
    expect(w.spread).toEqual([{ runId: 'r1', entryId: 'e1', todayIso: '2027-01-01', weights }]);
    expect(w.spread![0].targets).toBeUndefined();
    // No weights changed: nothing to carry.
    expect(editWaiting({ edit: edit(), list: [row], todayIso: '2027-01-01', withList: false, toWorkout: { carry: { runId: 'r1', weights: [] } } }).spread).toBeUndefined();
  });

  it('says when the session is on a list only this phone has, and uses the spec’s words', () => {
    expect(hasWaitingList(undefined)).toBe(false);
    expect(hasWaitingList({ finish: { ride: false, minutes: 30 } })).toBe(false);
    expect(hasWaitingList({ swap: [row] })).toBe(true);
    expect(hasWaitingList({ template: { edit: edit(), todayIso: '2027-01-01', list: [row], workout: {} } })).toBe(true);
    expect(PHONE_SAVED).toBe('Saved on your phone. It’ll sync when you have signal.');
    expect(UNSYNCED).toBe('Your last change to this workout hasn’t synced yet. Save this as “Only this workout”, or try again once it has.');
  });
});
