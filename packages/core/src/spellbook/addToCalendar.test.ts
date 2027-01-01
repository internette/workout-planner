import { scheduleSheet } from './addToCalendar';
import type { Exercise, Model } from '../types';

// docs/specs/spellbook.md rule 15 (Add to calendar: a day, the weekdays, repeat for some weeks; warns about a day that
// has it or has gone by, logged as done unless switched off; says if a running program has it; asks about last numbers)
// and rule 17 (a built-in one uses theirs by that name, or makes a copy).

const TODAY = new Date(2027, 0, 6); // a Wednesday
const ex = (name: string, extra: Partial<Exercise> = {}): Exercise => ({ name, sets: '3 × 8', weight: '40 lb', rest: '60 sec', i: 'h', areas: [], ...extra }) as Exercise;
function model(extra: Partial<Model> = {}): Model {
  return {
    workouts: [{ id: 'w1', name: 'Pull day', kind: 'lift', exercises: ['Row'], time: '~45 min', areas: [] }],
    builtinWorkouts: [
      { id: 'b1', name: 'Pull day', kind: 'lift', exercises: ['Row'], builtin: true, list: [ex('Row')] },
      { id: 'b2', name: 'Legs', kind: 'lift', exercises: ['Squat'], builtin: true, list: [ex('Squat')] },
    ],
    EX: { 'Pull day': [ex('Row')] },
    entries: [],
    setLog: {},
    repeatDaysReady: true,
    ...extra,
  } as unknown as Model;
}

it('asks for a day first', () => {
  const v = scheduleSheet(model(), 'w1', { date: '', repeat: false }, TODAY)!;
  expect(v).toMatchObject({ title: 'Add “Pull day” to the calendar', note: 'Pick a day.', canAdd: false, showDays: false });
});

it('puts it on the weekdays picked in the week from the day', () => {
  const v = scheduleSheet(model(), 'w1', { date: '2027-01-11', repeat: false, days: [1, 3] }, TODAY)!;
  expect(v.send).toEqual({ workoutId: 'w1', builtin: false, dates: ['2027-01-11', '2027-01-13'], repeatDays: [], done: null });
  expect(v.note).toBe('Monday, January 11, then on January 13: 2 sessions in all.');
  expect(v.doneText(false)).toBe('On the calendar: Monday, January 11, then on January 13.');
});

it('repeats weekly for the weeks chosen', () => {
  const v = scheduleSheet(model(), 'w1', { date: '2027-01-11', repeat: true, weeks: 4 }, TODAY)!;
  expect(v.send.dates).toEqual(['2027-01-11', '2027-01-18', '2027-01-25', '2027-02-01']);
  expect(v.send.repeatDays).toEqual([1]);
  expect(v.note).toBe('Monday, January 11, then every Monday through February 1: 4 sessions in all.');
});

it('warns about a day that already has it, and leaves out later days that do', () => {
  const entries = [
    { m: 0, d: 11, iso: '2027-01-11', av: { name: 'Pull day' } },
    { m: 0, d: 18, iso: '2027-01-18', av: { name: 'Pull day' } },
  ];
  const v = scheduleSheet(model({ entries } as Partial<Model>), 'w1', { date: '2027-01-11', repeat: true, weeks: 4 }, TODAY)!;
  expect(v.note).toMatch(/1 day that already has it left out\. “Pull day” is already on that day, so it would be there twice\.$/);
});

it('logs a day gone by as done unless switched off', () => {
  const v = scheduleSheet(model(), 'w1', { date: '2027-01-04', repeat: false }, TODAY)!;
  expect(v).toMatchObject({ showLogDone: true, logDone: true, showDays: false });
  expect(v.send.done).toEqual({ exercises: ['Row'] });
  expect(v.note).toBe('Just Monday, January 4. Monday, January 4 goes on the calendar as done.');
  const off = scheduleSheet(model(), 'w1', { date: '2027-01-04', repeat: false, logDone: false }, TODAY)!;
  expect(off.send.done).toBeNull();
  expect(off.note).toMatch(/has gone by, so it will show as missed\.$/);
});

it('says when a running program already has it', () => {
  const entries = [{ m: 0, d: 8, iso: '2027-01-08', av: { name: 'Pull day', program: { name: 'Strong' } } }];
  const v = scheduleSheet(model({ entries } as Partial<Model>), 'w1', { date: '2027-01-11', repeat: false }, TODAY)!;
  expect(v.note).toBe('Just Monday, January 11. “Pull day” is already on Fridays in Strong.');
});

it('uses theirs by that name for a built-in one, or saves a copy (rule 17)', () => {
  expect(scheduleSheet(model(), 'b1', { date: '2027-01-11', repeat: false }, TODAY)!.send).toMatchObject({ workoutId: 'w1', builtin: false });
  const v = scheduleSheet(model(), 'b2', { date: '2027-01-11', repeat: false }, TODAY)!;
  expect(v.send).toMatchObject({ workoutId: 'b2', builtin: true });
  expect(v.doneText(false)).toBe('Saved to your workouts. On the calendar: Monday, January 11.');
});

it('offers last numbers when a lift was different last time', () => {
  const entries = [{ m: 0, d: 4, iso: '2027-01-04', av: { id: 's1', name: 'Pull day' } }];
  const setLog = { s1: { Row: [{ w: 45, r: 8 }, { w: 45, r: 8 }, { w: 45, r: 8 }] } };
  const v = scheduleSheet(model({ entries, setLog } as unknown as Partial<Model>), 'w1', { date: '2027-01-11', repeat: false }, TODAY)!;
  expect(v.offers.map((o) => [o.name, o.weight])).toEqual([['Row', '45 lb']]);
  expect(v.doneText(true)).toBe('On the calendar: Monday, January 11, starting from your last numbers ✨');
});
