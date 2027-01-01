import { entryHint, feltLine, sealedLine, upNext } from './afterFinish';

// docs/specs/chronicle.md, rules 2, 5 and 6: after Finish.

it('says the mood and effort as a saved entry does', () => {
  expect(feltLine('Happy', 4)).toBe('Happy · Hard effort');
  expect(feltLine(null, 1)).toBe('Easy effort');
  expect(feltLine('Sad', null)).toBe('Sad');
});

it('needs a mood or an effort, and says so (rule 2)', () => {
  expect(entryHint(null, null)).toBe('Pick a mood or an effort.');
  expect(entryHint('Neutral', null)).toBe('');
  expect(entryHint(null, 3)).toBe('');
});

it('Workout sealed says what was written and what was done (rule 6)', () => {
  expect(sealedLine({ wrote: true, mood: 'Happy', rpe: 4, name: 'Upper A', line: '9 sets in 32 min.' })).toBe('Happy · Hard effort on Upper A. 9 sets in 32 min.');
  expect(sealedLine({ wrote: false, name: 'Upper A', line: '9 sets in 32 min.' })).toBe('Upper A. 9 sets in 32 min.');
});

it('Up next is the next workout still to do, from today on', () => {
  const av = (id: string, name: string, s = 'p') => ({ id, name, s, time: '~45 min' }) as any;
  const model = {
    entries: [
      { iso: '2026-12-30', av: av('old', 'Old') },
      { iso: '2026-12-31', av: av('now', 'Upper A') },
      { iso: '2026-12-31', av: av('done', 'Stretch', 'c') },
      { iso: '2027-01-02', av: av('next', 'Lower B') },
    ],
  } as any;
  expect(upNext(model, 'now', '2026-12-31', () => false)).toEqual({ title: 'Get ready for Lower B', meta: 'Sat, Jan 2 · ~45 min', id: 'next', iso: '2027-01-02' });
  expect(upNext({ entries: [] }, 'now', '2026-12-31', () => false).title).toBe('Plan your next workout');
});
