import type { Exercise } from '@/frontend/data/plannerData';
import { nextIn, nextLine, restIn, setCardButton, setsIn, timeIn, withStart } from './sets';

// docs/specs/live-workout.md, "The set card" and "Which set comes next" (rules 9–17).

const ex = (name: string, sets = '3 × 8', weight = '40 lb'): Exercise => ({ name, sets, weight, rest: '60 sec', i: '', areas: [] });

describe('setsIn, restIn and timeIn', () => {
  it('reads the sets, rest and time off an exercise', () => {
    expect(setsIn({ sets: '4 × 8' })).toBe(4);
    expect(setsIn({ sets: '' })).toBe(1);
    expect(restIn({ rest: '90 sec' })).toBe(90);
    expect(restIn({ rest: '—' })).toBe(0);
    expect(timeIn({ sets: '3 × 45 sec' })).toBe(45);
    expect(timeIn({ sets: '3 × 8' })).toBe(0);
  });
});

describe('nextIn: which set comes next', () => {
  const squat = ex('Squat'),
    row = ex('Row'),
    press = ex('Press');

  it('starts with the first exercise in the list, set 1', () => {
    const n = nextIn([squat, row], [], {});
    expect(n?.e.name).toBe('Squat');
    expect(n?.set).toBe(1);
    expect(n?.of).toBe(3);
  });

  it('says "Set 2 of 3" and the weight on the card (rule 9)', () => {
    expect(nextIn([squat], [], { Squat: 1 })?.line).toBe('Set 2 of 3 · 40 lb');
  });

  it('carries on with the exercise just done until its sets are done (rule 14)', () => {
    expect(nextIn([squat, row, press], [], { Row: 1 }, 'Row')?.e.name).toBe('Row');
  });

  it('then goes to one already started, before the first not done', () => {
    expect(nextIn([squat, row, press], ['Row'], { Row: 3, Press: 1 }, 'Row')?.e.name).toBe('Press');
  });

  it('then to the first not done in the list', () => {
    expect(nextIn([squat, row, press], ['Squat', 'Row'], { Squat: 3, Row: 3 }, 'Row')?.e.name).toBe('Press');
  });

  it('is null once everything is ticked off', () => {
    expect(nextIn([squat, row], ['Squat', 'Row'], {})).toBeNull();
  });

  it('shows a timed set with its seconds', () => {
    expect(nextIn([ex('Plank', '3 × 45 sec', 'body')], [], {})?.line).toBe('Set 1 of 3 · 45 sec · bodyweight');
  });

  describe('one side at a time (rule 15)', () => {
    const left = ex('Pallof Press · Left'),
      right = ex('Pallof Press · Right');

    it('runs Left 1, Left 2, Left 3, then Right 1, Right 2, Right 3', () => {
      const list = [right, left];
      const done: string[] = [];
      const sets: Record<string, number> = {};
      const order: string[] = [];
      let after: string | undefined;
      for (let i = 0; i < 6; i++) {
        const n = nextIn(list, done, sets, after);
        if (!n) break;
        order.push(n.e.name.split(' · ')[1] + ' ' + n.set);
        sets[n.e.name] = n.set;
        if (n.set === n.of) done.push(n.e.name);
        after = n.e.name;
      }
      expect(order).toEqual(['Left 1', 'Left 2', 'Left 3', 'Right 1', 'Right 2', 'Right 3']);
    });

    it('goes Left first when neither side is started, whatever the list order', () => {
      expect(nextIn([squat, right, left], ['Squat'], {})?.e.name).toBe('Pallof Press · Left');
    });

    it('goes straight to the other side after the first is done, before other exercises', () => {
      expect(nextIn([left, right, row], ['Pallof Press · Left'], { 'Pallof Press · Left': 3 }, 'Pallof Press · Left')?.e.name).toBe('Pallof Press · Right');
    });

    it('finishes a side already started first', () => {
      expect(nextIn([left, right], [], { 'Pallof Press · Right': 1 })?.e.name).toBe('Pallof Press · Right');
    });
  });
});

// docs/specs/live-workout.md, "The set card" (rule 10): one big button, Save set in Done set's place while editing.
describe('setCardButton: the set card has one big button', () => {
  const going = { editing: false, canDone: true, canStart: false, canResume: false };
  it('shows Done set while the workout is going', () => {
    expect(setCardButton(going)).toBe('done');
  });
  it('shows Save set instead of Done set while the set is open to change', () => {
    expect(setCardButton({ ...going, editing: true })).toBe('save');
  });
  it('brings Done set back once the change is saved or cancelled', () => {
    expect(setCardButton({ ...going, editing: false })).toBe('done');
  });
  it('shows Start set for a timed set and Resume when paused', () => {
    expect(setCardButton({ editing: false, canDone: false, canStart: true, canResume: false })).toBe('start');
    expect(setCardButton({ editing: false, canDone: false, canStart: false, canResume: true })).toBe('resume');
  });
  it('shows nothing once there is nothing to do', () => {
    expect(setCardButton({ editing: false, canDone: false, canStart: false, canResume: false })).toBeNull();
  });
});

// docs/specs/live-workout.md, "Logging and changing sets" (rule 28): a saved change shows in place of the plan.
describe('after Save set, the saved value shows instead of the plan', () => {
  const bench = ex('Bench', '3 × 8', '40 lb');
  it('Up next shows the plan when nothing changed', () => {
    expect(nextLine(bench, 2, 3)).toBe('Set 2 of 3 · 40 lb');
    expect(nextLine(bench, 2, 3, { w: 40, r: 8 })).toBe('Set 2 of 3 · 40 lb');
  });
  it('Up next shows the saved weight and reps', () => {
    expect(nextLine(bench, 2, 3, { w: 45, r: 6 })).toBe('Set 2 of 3 · 45 lb × 6');
  });
  it("the exercise's line shows the saved weight and reps", () => {
    const e = withStart(bench, { w: 45, r: 6 });
    expect(e.weight).toBe('45 lb');
    expect(e.sets).toBe('3 × 6');
    expect(withStart(bench, { w: 40, r: 8 })).toBe(bench);
  });
  it('leaves a timed set as planned', () => {
    const plank = ex('Plank', '3 × 45 sec', '');
    expect(withStart(plank, { w: null, r: 10 })).toBe(plank);
  });
});
