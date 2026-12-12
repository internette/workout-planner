import { arrangeSuggestions, isDone, type SuggestionFacts } from './coachDone';

// docs/specs/coach.md, rule 7: done suggestions go.

const s = (kind: string, more: Partial<SuggestionFacts> = {}): SuggestionFacts => ({
  kind,
  applied: false,
  appliedNow: false,
  alreadyInPlan: false,
  lighterTaken: false,
  swapGone: false,
  ...more,
});

describe('isDone', () => {
  it('counts a change made from the card', () => {
    for (const kind of ['heavier', 'lighter', 'more_reps', 'longer_hold', 'move_day', 'add', 'lighter_week'])
      expect(isDone(s(kind, { applied: true }))).toBe(true);
  });

  it('counts a change the plan already has, however it got there', () => {
    for (const kind of ['heavier', 'lighter', 'more_reps', 'longer_hold', 'move_day', 'add'])
      expect(isDone(s(kind, { alreadyInPlan: true }))).toBe(true);
  });

  it('counts a lighter week already taken', () => {
    expect(isDone(s('lighter_week', { lighterTaken: true }))).toBe(true);
    expect(isDone(s('lighter_week'))).toBe(false);
  });

  it('counts a swap whose exercise is in no upcoming workout any more', () => {
    expect(isDone(s('swap', { swapGone: true }))).toBe(true);
    expect(isDone(s('swap'))).toBe(false);
  });

  it('only looks at what fits the kind', () => {
    expect(isDone(s('heavier', { lighterTaken: true, swapGone: true }))).toBe(false);
    expect(isDone(s('swap', { alreadyInPlan: true }))).toBe(false);
  });

  it('never counts keep it as done', () => {
    expect(isDone(s('keep'))).toBe(false);
    expect(isDone(s('keep', { applied: true, alreadyInPlan: true }))).toBe(false);
  });

  it('leaves a suggestion still to act on', () => {
    expect(isDone(s('heavier'))).toBe(false);
  });
});

describe('arrangeSuggestions', () => {
  it('folds away done suggestions', () => {
    const facts = [s('heavier', { applied: true }), s('add'), s('swap', { swapGone: true }), s('keep')];
    expect(arrangeSuggestions(facts, [], false)).toEqual({ shown: [1, 3], folded: [0, 2], allDone: false });
  });

  it('keeps a change made during this visit in place, with its Undo', () => {
    const facts = [s('heavier', { applied: true, appliedNow: true }), s('add')];
    expect(arrangeSuggestions(facts, [], false)).toEqual({ shown: [0, 1], folded: [], allDone: false });
  });

  it('brings done ones back with N done · Show', () => {
    const facts = [s('heavier', { applied: true }), s('add')];
    expect(arrangeSuggestions(facts, [], true)).toEqual({ shown: [0, 1], folded: [0], allDone: false });
  });

  it('leaves out ones set aside with Not now, done or not', () => {
    const facts = [s('heavier', { applied: true }), s('add'), s('move_day')];
    expect(arrangeSuggestions(facts, [0, 1], false)).toEqual({ shown: [2], folded: [], allDone: false });
  });

  it('is all done when only done, kept and set-aside ones are left', () => {
    const facts = [s('heavier', { applied: true }), s('keep'), s('add')];
    expect(arrangeSuggestions(facts, [2], false)).toEqual({ shown: [1], folded: [0], allDone: true });
  });

  it('counts a change made just now towards all done', () => {
    expect(arrangeSuggestions([s('add', { applied: true, appliedNow: true })], [], false).allDone).toBe(true);
  });

  it('is not all done with nothing done', () => {
    expect(arrangeSuggestions([s('keep')], [], false).allDone).toBe(false);
    expect(arrangeSuggestions([s('heavier')], [0], false).allDone).toBe(false);
    expect(arrangeSuggestions([], [], false).allDone).toBe(false);
  });
});
