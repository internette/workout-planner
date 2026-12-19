import type { Exercise } from '@/frontend/data/plannerData';
import { backChange, changedNote, todayFields, fixedNote, fixedPart, fixLog, liveFieldsOf, setsRestLine, sheetNumbers, justDoneIn, nextIn, nextLine, putBackSet, restIn, setCardButton, setsIn, stillToDo, timeIn, withStart } from './sets';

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

// docs/specs/live-workout.md, "The set card" (rule 10): one big button, which the sheet never changes.
describe('setCardButton: the set card has one big button', () => {
  it('shows Done set while the workout is going', () => {
    expect(setCardButton({ canDone: true, canStart: false, canResume: false })).toBe('done');
  });
  it('shows Start set for a timed set and Resume when paused', () => {
    expect(setCardButton({ canDone: false, canStart: true, canResume: false })).toBe('start');
    expect(setCardButton({ canDone: false, canStart: false, canResume: true })).toBe('resume');
  });
  it('shows nothing once there is nothing to do', () => {
    expect(setCardButton({ canDone: false, canStart: false, canResume: false })).toBeNull();
  });
});

// docs/specs/live-workout.md, rule 28: the sheet changes every set still to do, and says so.
describe('the exercise sheet: sets still to do', () => {
  it('names the sets still to do', () => {
    expect(stillToDo(2, 3)).toBe('Sets 2–3 still to do');
    expect(stillToDo(1, 3)).toBe('Sets 1–3 still to do');
    expect(stillToDo(3, 3)).toBe('Set 3 still to do');
    expect(stillToDo(1, 1)).toBe('Set 1 still to do');
  });
  it('says what changed once saved', () => {
    expect(changedNote('Bench Press', 2, 3, '45 lb × 8', false, 0)).toBe('Bench Press: sets 2–3 now 45 lb × 8.');
    expect(changedNote('Bench Press', 3, 3, '45 lb × 8', false, 0)).toBe('Bench Press: set 3 now 45 lb × 8.');
  });
  it('names the side, or says both sides took it', () => {
    expect(changedNote('Row · Left', 2, 3, '35 lb × 10', false, 0)).toBe('Row (Left): sets 2–3 now 35 lb × 10.');
    expect(changedNote('Row · Left', 2, 3, '35 lb × 10', true, 0)).toBe('Row: sets 2–3 now 35 lb × 10, both sides.');
  });
  it('adds the later workouts it reached (rule 28b)', () => {
    expect(changedNote('Bench Press', 1, 3, '45 lb × 8', false, 5)).toBe('Bench Press: sets 1–3 now 45 lb × 8. Also in 5 later workouts.');
    expect(changedNote('Bench Press', 1, 3, '45 lb × 8', false, 1)).toBe('Bench Press: sets 1–3 now 45 lb × 8. Also in 1 later workout.');
  });
  it('says when fewer sets finished the exercise', () => {
    expect(changedNote('Bench Press', 3, 2, '', false, 0)).toBe('Bench Press finished at 2 sets.');
    expect(changedNote('Row · Left', 2, 1, '', true, 0)).toBe('Row finished at 1 set, both sides.');
  });
  it('Undo moves later workouts back by the same amount', () => {
    const c = { name: 'Bench Press', from: { w: 40, r: 8 }, to: { w: 45, r: 6 } };
    expect(backChange(c)).toEqual({ name: 'Bench Press', from: { w: 45, r: 6 }, to: { w: 40, r: 8 } });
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

// docs/specs/live-workout.md, rules 21 and 30b: Undo on the set just done.
describe('justDoneIn: is the set just done still the one Undo would take back', () => {
  const list = [ex('Squat'), ex('Row')];

  it('is, while it is still the last set done of its exercise in this session', () => {
    expect(justDoneIn({ id: 's1', name: 'Squat', set: 2 }, 's1', list, { Squat: 2 })).toBe(true);
  });

  it('is not once another set of it is done, or it was unticked or started over', () => {
    expect(justDoneIn({ id: 's1', name: 'Squat', set: 2 }, 's1', list, { Squat: 3 })).toBe(false);
    expect(justDoneIn({ id: 's1', name: 'Squat', set: 2 }, 's1', list, { Squat: 0 })).toBe(false);
    expect(justDoneIn({ id: 's1', name: 'Squat', set: 2 }, 's1', list, {})).toBe(false);
  });

  it('is not on another session, or once the exercise has left the workout (swapped)', () => {
    expect(justDoneIn({ id: 's1', name: 'Squat', set: 1 }, 's2', list, { Squat: 1 })).toBe(false);
    expect(justDoneIn({ id: 's1', name: 'Press', set: 1 }, 's1', list, { Press: 1 })).toBe(false);
    expect(justDoneIn(null, 's1', list, { Squat: 1 })).toBe(false);
  });
});

describe('putBackSet: Undo takes the set just done back (rule 30b)', () => {
  const squat = ex('Squat');

  it('counts it as not done, and its log goes', () => {
    const back = putBackSet(squat, [], { Squat: 2 }, [{ w: 40, r: 8 }, { w: 40, r: 8 }]);
    expect(back?.sets.Squat).toBe(1);
    expect(back?.logged).toEqual([{ w: 40, r: 8 }]);
    expect(back?.was).toEqual({ w: 40, r: 8 });
  });

  it('unticks the exercise when it was its last set, and leaves the others ticked', () => {
    const back = putBackSet(squat, ['Row', 'Squat'], { Squat: 3 }, [{ w: 40, r: 8 }, { w: 40, r: 8 }, { w: 40, r: 6 }]);
    expect(back?.done).toEqual(['Row']);
    expect(back?.sets.Squat).toBe(2);
  });

  it('opens the set again at what it was logged as, when that is not where it would start anyway', () => {
    const back = putBackSet(squat, [], { Squat: 2 }, [{ w: 40, r: 8 }, { w: 45, r: 6 }]);
    expect(back?.saved).toEqual({ set: 2, w: 45, r: 6, only: false });
  });

  it('keeps a set saved for itself alone that way', () => {
    const back = putBackSet(squat, [], { Squat: 2 }, [{ w: 40, r: 8 }, { w: 45, r: 6, only: true }]);
    expect(back?.saved).toEqual({ set: 2, w: 45, r: 6, only: true });
  });

  it('needs nothing kept when the set comes back where it would start anyway', () => {
    expect(putBackSet(squat, [], { Squat: 2 }, [{ w: 40, r: 8 }, { w: 40, r: 8 }])?.saved).toBeNull();
    // The first set starts from the plan (3 × 8 · 40 lb).
    expect(putBackSet(squat, [], { Squat: 1 }, [{ w: 40, r: 8 }])?.saved).toBeNull();
  });

  it('takes back a timed set too, with nothing logged to keep', () => {
    const plank = ex('Plank', '3 × 45 sec', '');
    const back = putBackSet(plank, ['Plank'], { Plank: 3 }, []);
    expect(back?.sets.Plank).toBe(2);
    expect(back?.done).toEqual([]);
    expect(back?.was).toBeNull();
    expect(back?.saved).toBeNull();
  });

  it('does nothing when no set is done', () => {
    expect(putBackSet(squat, [], {}, [])).toBeNull();
  });
});

// docs/specs/live-workout.md, rule 28: Sets and rest (and a timed set's time) in the sheet, for today only.
describe('the exercise sheet: sets, rest and time', () => {
  const bench = { ...ex('Bench', '3 × 8', '40 lb'), rest: '90 sec' };
  const plank = { ...ex('Plank', '3 × 45 sec', ''), rest: '45 sec' };
  it('folds sets and rest to one line', () => {
    expect(setsRestLine(3, 90)).toBe('Sets and rest · 3 sets, 90 sec rest');
    expect(setsRestLine(1, 0)).toBe('Sets and rest · 1 set, no rest');
  });
  it('never goes below the sets already done, nor under one set', () => {
    expect(sheetNumbers(bench, 2, { sets: '1' }).sets).toBe(2);
    expect(sheetNumbers(bench, 0, { sets: '0' }).sets).toBe(1);
    expect(sheetNumbers(bench, 1, { sets: '4' }).sets).toBe(4);
  });
  it('keeps rest at nothing or more, and a timed set at 5 seconds or more', () => {
    expect(sheetNumbers(bench, 0, { rest: '-15' }).rest).toBe(0);
    expect(sheetNumbers(plank, 0, { t: '0' }).t).toBe(5);
    expect(sheetNumbers(plank, 0, { t: '60' }).t).toBe(60);
    expect(sheetNumbers(bench, 0, { t: '60' }).t).toBe(0);
  });
  it('keeps what the exercise has when a box is empty', () => {
    expect(sheetNumbers(bench, 0, { sets: '', rest: '' })).toEqual({ sets: 3, rest: 90, t: 0 });
  });
  it('changes only what differs, keeping the planned reps', () => {
    expect(liveFieldsOf(bench, { sets: 3, rest: 90, t: 0 })).toEqual({});
    expect(liveFieldsOf(bench, { sets: 4, rest: 90, t: 0 })).toEqual({ sets: '4 × 8' });
    expect(liveFieldsOf(bench, { sets: 3, rest: 60, t: 0 })).toEqual({ rest: '60 sec' });
    expect(liveFieldsOf(bench, { sets: 3, rest: 0, t: 0 })).toEqual({ rest: '' });
  });
  it("changes a timed set's time and sets together", () => {
    expect(liveFieldsOf(plank, { sets: 3, rest: 45, t: 60 })).toEqual({ sets: '3 × 60 sec' });
    expect(liveFieldsOf(plank, { sets: 2, rest: 45, t: 45 })).toEqual({ sets: '2 × 45 sec' });
  });
});

// docs/specs/live-workout.md, rule 30: fixing today's done sets from the exercise list or its sheet.
describe('fixing done sets', () => {
  it('says which sets were fixed', () => {
    expect(fixedPart([])).toBe('');
    expect(fixedPart([1])).toBe('Set 1 fixed.');
    expect(fixedPart([1, 3])).toBe('Sets 1 and 3 fixed.');
    expect(fixedPart([1, 2, 3])).toBe('Sets 1, 2 and 3 fixed.');
  });
  it('names the exercise and what one set is now', () => {
    expect(fixedNote('Bench Press', [2], '40 lb × 7')).toBe('Bench Press set 2 fixed: 40 lb × 7.');
    expect(fixedNote('Bench Press', [1, 2], '')).toBe('Bench Press: sets 1 and 2 fixed.');
    expect(fixedNote('Row · Right', [1], '35 lb × 10')).toBe('Row (Right) set 1 fixed: 35 lb × 10.');
  });
  it('fixes only what was typed differently, keeping a set saved for itself alone', () => {
    const logged = [{ w: 40, r: 8 }, { w: 40, r: 8, only: true }, { w: 40, r: 8 }];
    const out = fixLog(logged, [{ w: '40', r: '8' }, { w: '45', r: '8' }, { w: '40', r: '7' }]);
    expect(out.changed).toEqual([2, 3]);
    expect(out.sets).toEqual([{ w: 40, r: 8 }, { w: 45, r: 8, only: true }, { w: 40, r: 7 }]);
  });
  it('leaves a bodyweight set without a weight', () => {
    const out = fixLog([{ w: null, r: 12 }], [{ w: '', r: '10' }]);
    expect(out.sets).toEqual([{ w: null, r: 10 }]);
    expect(out.changed).toEqual([1]);
  });
});

// docs/specs/live-workout.md, rule 28: Edit during the workout starts from today's numbers.
describe("Edit starts from today's numbers", () => {
  const plan = { ...ex('Bench', '3 × 8', '40 lb'), rest: '90 sec' };
  it('has nothing to change when today is as planned', () => {
    expect(todayFields(plan, plan, { w: 40, r: 8 })).toEqual({});
  });
  it('takes the weight and reps the next set starts at', () => {
    expect(todayFields(plan, plan, { w: 45, r: 6 })).toEqual({ sets: '3 × 6', weight: '45 lb' });
  });
  it('takes the sets and rest changed in the sheet', () => {
    const today = { ...plan, sets: '4 × 8', rest: '60 sec' };
    expect(todayFields(plan, today, { w: 40, r: 8 })).toEqual({ sets: '4 × 8', rest: '60 sec' });
    expect(todayFields(plan, today, { w: 40, r: 10 })).toEqual({ sets: '4 × 10', rest: '60 sec' });
  });
  it("keeps a timed set's own time", () => {
    const plank = { ...ex('Plank', '3 × 45 sec', ''), rest: '45 sec' };
    expect(todayFields(plank, { ...plank, sets: '3 × 60 sec' }, { w: null, r: null })).toEqual({ sets: '3 × 60 sec' });
  });
  it('reads "3x8" the same as "3 × 8"', () => {
    expect(todayFields({ ...plan, sets: '3x8' }, { ...plan, sets: '3x8' }, { w: 40, r: 8 })).toEqual({});
  });
});
