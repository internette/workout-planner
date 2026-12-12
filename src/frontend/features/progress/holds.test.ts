import { longestHolds } from './holds';

// docs/specs/progress.md, rule 26: the two longest holds of timed exercises.

describe('longestHolds', () => {
  it('keeps each exercise once, at its longest, longest first', () => {
    const holds = [
      { name: 'Dead Hang', seconds: 30 },
      { name: 'Dead Hang', seconds: 45 },
      { name: 'High Lunge Hold', seconds: 30 },
      { name: 'Split Test Hold', seconds: 60 },
    ];
    expect(longestHolds(holds)).toEqual([
      { name: 'Split Test Hold', seconds: 60 },
      { name: 'Dead Hang', seconds: 45 },
    ]);
  });

  it('is empty with no holds', () => {
    expect(longestHolds([])).toEqual([]);
  });
});
