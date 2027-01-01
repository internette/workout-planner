import { DRAFT_CLEARED, draftClash, draftHint, draftItem, draftOpened, draftReady } from './exerciseDraft';

// docs/specs/workout-editor.md, Add exercise rule 19: Create new starts at 3 × 10 with 60 sec rest and no weight, and
// its name must be new among the person's exercises, the built-ins and this workout. The same form is the Spellbook's
// New exercise (docs/specs/spellbook.md).

const model = { builtins: [{ name: 'Squat' }], library: [] };
const ready = { dName: 'Goblet Squat', dSets: '3', dReps: '10', dAreas: ['Legs'] };

describe('opening the form (rule 19)', () => {
  it('starts at 3 × 10 with 60 sec rest, and no weight', () => {
    expect(draftOpened({})).toEqual({ dSets: '3', dReps: '10', dRest: '60' });
    expect(DRAFT_CLEARED.dWeight).toBe('');
  });

  it('keeps what was already typed', () => {
    expect(draftOpened({ dSets: '5' }).dSets).toBe('5');
  });
});

describe('what it saves', () => {
  it('saves 3 × 10, 60 sec rest and no weight when left alone', () => {
    expect(draftItem({ dName: ' Goblet Squat ', dAreas: ['Legs'] }, model)).toMatchObject({
      name: 'Goblet Squat',
      sets: '3 × 10',
      weight: '—',
      rest: '60 sec',
      areas: ['Legs'],
    });
  });

  it('saves a weight typed, in pounds', () => {
    expect(draftItem({ ...ready, dWeight: '25' }, model).weight).toBe('25 lb');
  });

  it('saves a timed set as a time per set', () => {
    expect(draftItem({ ...ready, dTime: '45' }, model).sets).toBe('3 × 45 sec');
  });
});

describe('saving it', () => {
  it('needs a name, counts of at least 1, and a target area', () => {
    expect(draftHint({ ...ready, dName: '  ' })).toBe('Name it to save it.');
    expect(draftHint({ ...ready, dReps: '0' })).toBe('Sets and reps need to be at least 1.');
    expect(draftHint({ ...ready, dTime: '0' })).toBe('Sets and time need to be at least 1.');
    expect(draftHint({ ...ready, dAreas: [] })).toBe('Pick at least one target area.');
    expect(draftHint(ready)).toBe('');
  });

  it('finds a name already taken, ignoring case and spaces (rule 19)', () => {
    const list = [{ name: 'Goblet Squat' }];
    expect(draftClash({ dName: ' goblet squat ' }, list)).toEqual({ name: 'Goblet Squat' });
    expect(draftClash({ dName: 'Front Squat' }, list)).toBeNull();
    expect(draftReady(ready, list[0])).toBe(false);
    expect(draftReady(ready, null)).toBe(true);
  });
});
