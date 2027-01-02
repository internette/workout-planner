import type { Exercise } from '../types';
import { areasOf, canUnfinish, finishMinutes, liftRecap, timeChip, timeSavedText, tookLine, unfinishQuestion, untickedNote } from './finish';

// docs/specs/live-workout.md, Finish (rules 36–38): the time it starts at, the recap and the note.

const ex = (name: string, sets = '3 × 8', weight = '40 lb'): Exercise => ({ name, sets, weight, rest: '60 sec', i: 'h', areas: [] }) as Exercise;

describe('the time the sheet starts at', () => {
  it('is the clock’s, in whole minutes', () => {
    expect(finishMinutes(32 * 60 + 20, 0)).toEqual({ minutes: 32, fromTimer: 32, correcting: false });
  });
  it('keeps a recorded time when the clock only ran a few seconds', () => {
    expect(finishMinutes(12, 45)).toEqual({ minutes: 45, fromTimer: 0, correcting: true });
  });
  it('is at least a minute from the clock', () => {
    expect(finishMinutes(20, 0).minutes).toBe(1);
  });
});

describe('the recap (rule 36)', () => {
  const list = [ex('Bench Press'), ex('Row')];
  it('says Time, Sets and Lifted, and each new best by name', () => {
    const r = liftRecap({
      list,
      done: ['Bench Press'],
      setsDone: { 'Bench Press': 3, Row: 1 },
      setLog: { 'Bench Press': [{ w: 50, r: 8 }, { w: 50, r: 8 }, { w: 50, r: 6 }], Row: [{ w: 40, r: 8 }] },
      before: { 'Bench Press': [{ w: 45, r: 8 }], Row: [{ w: 40, r: 10 }] },
      minutes: 32,
    });
    expect(r.stats).toEqual([
      { value: '32 min', label: 'Time' },
      { value: '4', label: 'Sets' },
      { value: '1,420 lb', label: 'Lifted' },
    ]);
    expect(r.best).toBe('New best');
    expect(r.bests).toEqual([{ name: 'Bench Press', value: '50 lb × 8' }]);
    expect(r.line).toBe('4 sets in 32 min, a new best on Bench Press.');
  });
  it('counts exercises when no sets were counted, and a first time isn’t a new best', () => {
    const r = liftRecap({ list, done: ['Row'], setsDone: {}, setLog: {}, before: {}, minutes: 20 });
    expect(r.stats).toEqual([{ value: '20 min', label: 'Time' }, { value: '1 of 2', label: 'Exercises' }]);
    expect(r.best).toBe('');
    expect(r.line).toBe('1 exercise in 20 min.');
  });
});

it('says exercises left unticked stay that way (rule 38)', () => {
  expect(untickedNote(5, 3)).toBe('2 exercises aren’t ticked off. They’ll stay that way.'.replace('aren’t', "aren't"));
  expect(untickedNote(5, 4)).toBe("1 exercise isn't ticked off. They’ll stay that way.");
  expect(untickedNote(5, 5)).toBe('');
});

it('says the time as one line', () => {
  expect(tookLine(45)).toBe('Took 45 min');
  expect(tookLine(75, true)).toBe('Took 1 h 15 min (planned)');
});

describe('the time chip and correcting a recorded time (rule 39)', () => {
  it('says how long it took once finished, else the plan', () => {
    expect(timeChip('45 min', 0)).toBe('45 min');
    expect(timeChip(undefined, 0)).toBe('~50 min');
    expect(timeChip('45 min', 50)).toBe('Took 50 min');
    expect(timeChip('45 min', 90)).toBe('Took 1 h 30 min');
  });

  it('offers Mark not done only with exercises left unticked, and says what changed', () => {
    expect(canUnfinish(3, 5)).toBe(true);
    expect(canUnfinish(5, 5)).toBe(false);
    expect(unfinishQuestion.title).toBe('Mark this workout not done?');
    expect(timeSavedText(50, true)).toBe('Time changed to 50 min.');
    expect(timeSavedText(50, false)).toBe('50 min recorded.');
  });

  it('names the areas its exercises target, once each', () => {
    expect(areasOf([{ areas: ['Back', 'Core'] }, { areas: ['Back'] }, { areas: null }])).toEqual(['Back', 'Core']);
  });
});
