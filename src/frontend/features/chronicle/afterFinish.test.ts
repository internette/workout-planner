import { afterFinish, celebrate, fromFinish, skipWriting } from './afterFinish';

// docs/specs/live-workout.md rule 37 and docs/specs/chronicle.md rule 6: Save on the Finish sheet goes straight to the
// writing page; Save entry, Skip for now and Back go on to "Workout sealed".

const base = { id: 's1', line: '9 sets in 32 min, a new best on Bench Press.', correcting: false, onPage: true, hasEntry: false };

describe('afterFinish', () => {
  it('goes straight to the writing page for that workout, with nothing picked yet', () => {
    const p = afterFinish(base);
    expect(p).toMatchObject({ screen: 'diary', diaryEdit: false, mood: null, rpe: null, entryNote: null, finishRecap: null });
    expect(p && 'finishWrite' in p ? p.finishWrite : null).toEqual({ id: 's1', line: base.line });
  });

  it('skips writing for a workout already written about, and celebrates with the entry to read', () => {
    expect(afterFinish({ ...base, hasEntry: true })).toEqual({ screen: 'saved', finishRecap: { id: 's1', line: base.line, wrote: true }, finishWrite: null });
  });

  it('never opens it when correcting a time already recorded', () => {
    expect(afterFinish({ ...base, correcting: true })).toBeNull();
  });

  it('stays put when the save lands after leaving the workout page', () => {
    expect(afterFinish({ ...base, onPage: false })).toBeNull();
  });
});

describe('after the writing page', () => {
  const w = { id: 's1', line: base.line };

  it('Save entry goes to Workout sealed, written about', () => {
    expect(celebrate(w, true)).toEqual({ screen: 'saved', finishRecap: { id: 's1', line: base.line, wrote: true }, finishWrite: null });
  });

  it('Skip for now goes to Workout sealed without an entry, clearing what was picked', () => {
    expect(skipWriting(w)).toEqual({
      screen: 'saved',
      finishRecap: { id: 's1', line: base.line, wrote: false },
      finishWrite: null,
      mood: null,
      rpe: null,
      entryNote: null,
      diaryEdit: false,
    });
  });
});

describe('fromFinish', () => {
  const w = { id: 's1', line: base.line };
  it('is the writing page reached from Finish for this workout', () => expect(fromFinish(w, 's1', false)).toBe(true));
  it('not for another workout', () => expect(fromFinish(w, 's2', false)).toBe(false));
  it('not once it has an entry', () => expect(fromFinish(w, 's1', true)).toBe(false));
  it('not when nothing was finished', () => expect(fromFinish(null, 's1', false)).toBe(false));
});
