import { readSchedule } from './scheduleBody';

// docs/specs/spellbook.md rules 15 and 17: what the phone may send for a workout's "Add to calendar".

const good = { workoutId: 'w1', dates: ['2027-01-04', '2027-01-11'], repeatDays: [1], done: null, changes: [] };

it('takes a workout, its dates and the weekdays it repeats on', () => {
  expect(readSchedule(good)).toEqual({ ...good, builtin: false });
});
it('takes a built-in workout, a day gone by logged as done, and last numbers', () => {
  const ask = { ...good, builtin: true, done: { exercises: ['Row'] }, changes: [{ name: 'Row', sets: '3 × 8', weight: '45 lb' }] };
  expect(readSchedule(ask)).toEqual(ask);
});
it('keeps only the fields it needs', () => {
  expect(readSchedule({ ...good, extra: 1, changes: [{ name: 'Row', sets: '3 × 8', weight: '45 lb', evil: true }] })!.changes[0]).toEqual({ name: 'Row', sets: '3 × 8', weight: '45 lb' });
});
it('turns away anything else', () => {
  expect(readSchedule(null)).toBeNull();
  expect(readSchedule({ ...good, workoutId: '' })).toBeNull();
  expect(readSchedule({ ...good, dates: [] })).toBeNull();
  expect(readSchedule({ ...good, dates: ['tomorrow'] })).toBeNull();
  expect(readSchedule({ ...good, repeatDays: [7] })).toBeNull();
  expect(readSchedule({ ...good, done: { exercises: 'Row' } })).toBeNull();
  expect(readSchedule({ ...good, changes: [{ name: 'Row', sets: 3, weight: '45 lb' }] })).toBeNull();
});
