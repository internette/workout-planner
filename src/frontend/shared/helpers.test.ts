import { exLine, formatElapsed, isTimed, joinSetsReps, joinSetsTime, holdInName, setsDraft, setsRepsOk, splitSetsReps, plural } from './helpers';

// Sets are one field ("4 × 8", "3 × 45 sec") everywhere but the editor's boxes (docs/specs/workout-editor.md).

describe('splitSetsReps', () => {
  it('splits sets and reps', () => {
    expect(splitSetsReps('4 × 8')).toEqual({ sets: '4', reps: '8', time: '' });
    expect(splitSetsReps('4x8')).toEqual({ sets: '4', reps: '8', time: '' });
  });

  it('splits a timed set into sets and time', () => {
    expect(splitSetsReps('3 × 45 sec')).toEqual({ sets: '3', reps: '', time: '45' });
  });

  it('keeps what is left while a box is cleared', () => {
    expect(splitSetsReps('× 8')).toEqual({ sets: '', reps: '8', time: '' });
    expect(splitSetsReps('2 sets')).toEqual({ sets: '2', reps: '', time: '' });
    expect(splitSetsReps('—')).toEqual({ sets: '', reps: '', time: '' });
    expect(splitSetsReps(null)).toEqual({ sets: '', reps: '', time: '' });
  });
});

describe('joining the boxes back', () => {
  it('joins sets and reps', () => {
    expect(joinSetsReps('4', '8')).toBe('4 × 8');
    expect(joinSetsReps('2', '')).toBe('2 sets');
    expect(joinSetsReps('1', '')).toBe('1 set');
    expect(joinSetsReps('', '8')).toBe('× 8');
  });

  it('joins sets and time, staying timed with a box cleared', () => {
    expect(joinSetsTime('3', '45')).toBe('3 × 45 sec');
    expect(joinSetsTime('3', '')).toBe('3 × sec');
    expect(joinSetsTime('', '45')).toBe('× 45 sec');
  });

  it('round-trips through the editor boxes', () => {
    const d = setsDraft('3 × 45 sec');
    expect(d).toEqual({ sets: '3', reps: '', time: '45' });
    expect(joinSetsTime(d.sets, d.time)).toBe('3 × 45 sec');
    const r = setsDraft('4 × 8');
    expect(joinSetsReps(r.sets, r.reps)).toBe('4 × 8');
  });
});

describe('isTimed and setsRepsOk', () => {
  it('tells timed sets from reps', () => {
    expect(isTimed('3 × 45 sec')).toBe(true);
    expect(isTimed('3 × 8')).toBe(false);
  });

  it('needs at least one set of at least one rep or second', () => {
    expect(setsRepsOk('3 × 8')).toBe(true);
    expect(setsRepsOk('0 × 8')).toBe(false);
    expect(setsRepsOk('3 × 0')).toBe(false);
    expect(setsRepsOk('3 × 45 sec')).toBe(true);
    expect(setsRepsOk('3 × sec')).toBe(false);
  });

  it('needs only sets for a hold named with its time', () => {
    expect(holdInName('Forearm Plank (30 sec)')).toBe(30);
    expect(holdInName('Plank')).toBe(0);
    expect(setsRepsOk('3 sets', 'Forearm Plank (30 sec)')).toBe(true);
  });
});

describe('small words', () => {
  it('pluralizes', () => {
    expect(plural(1, 'set')).toBe('1 set');
    expect(plural(3, 'set')).toBe('3 sets');
    expect(plural(2, 'day', 'days')).toBe('2 days');
  });

  it('says an exercise line, each part kept on one line', () => {
    expect(exLine({ sets: '3 × 8', weight: '40 lb', rest: '60 sec' }, true)).toBe('3 × 8 · 40 lb · 60 sec rest');
    expect(exLine({ sets: '3 × 8', weight: 'body' })).toBe('3 × 8 · bodyweight');
  });

  it('formats the clock', () => {
    expect(formatElapsed(65)).toMatch(/1:05/);
  });
});
