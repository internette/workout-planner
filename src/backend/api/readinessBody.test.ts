import { readReadiness } from './readinessBody';

// docs/specs/progress.md, rules 24 and 27, and the coach spec's rule 43: only well-formed Readiness changes reach the
// database.

describe('readReadiness', () => {
  it('takes a Move up swap, keeping each dose’s numbers', () => {
    expect(
      readReadiness({ do: 'swap', from: ['Scapular Pull-Up'], to: [{ exercise: 'Negative Pull-Up', sets: 3, reps: 5, extra: 1 }], areas: ['Back'], fromIso: '2027-01-04' }),
    ).toEqual({ do: 'swap', from: ['Scapular Pull-Up'], to: [{ exercise: 'Negative Pull-Up', sets: 3, reps: 5 }], areas: ['Back'], fromIso: '2027-01-04', undo: false });
  });

  it('takes a heavier weight and its Undo', () => {
    expect(readReadiness({ do: 'weight', exercise: 'Lat Pulldown', pounds: 70, fromIso: '2027-01-04' })).toEqual({ do: 'weight', exercise: 'Lat Pulldown', pounds: 70, fromIso: '2027-01-04' });
    expect(readReadiness({ do: 'restore', exercise: 'Lat Pulldown', before: [{ entryId: 'e1', weight: '65 lb' }], fromIso: '2027-01-04' })).toMatchObject({ do: 'restore', before: [{ entryId: 'e1', weight: '65 lb' }] });
  });

  it('takes Build my prep and its Undo, and a Trial', () => {
    expect(readReadiness({ do: 'addPrep', items: [{ exercise: 'Wall Sit', sets: '3 × 45 sec', entryIds: ['e1', 'e2'] }], todayIso: '2027-01-01' })).toMatchObject({ do: 'addPrep' });
    expect(readReadiness({ do: 'removePrep', items: [{ exercise: 'Wall Sit', entryIds: ['e1'] }], todayIso: '2027-01-01' })).toMatchObject({ do: 'removePrep' });
    expect(readReadiness({ do: 'trial', name: 'Pull-up trial', exercises: [{ name: 'Negative Pull-Up', sets: '3 × 5', weight: 'body' }], iso: '2027-01-09' })).toMatchObject({ do: 'trial', iso: '2027-01-09' });
  });

  it('turns away anything malformed', () => {
    expect(readReadiness(null)).toBeNull();
    expect(readReadiness({ do: 'delete' })).toBeNull();
    expect(readReadiness({ do: 'weight', exercise: 'Lat Pulldown', pounds: -5, fromIso: '2027-01-04' })).toBeNull();
    expect(readReadiness({ do: 'swap', from: [], to: [{ exercise: 'X', sets: 3 }], fromIso: '2027-01-04' })).toBeNull();
    expect(readReadiness({ do: 'swap', from: ['A'], to: [{ exercise: 'X', sets: 0 }], fromIso: '2027-01-04' })).toBeNull();
    expect(readReadiness({ do: 'addPrep', items: [{ exercise: 'Wall Sit', entryIds: ['e1'] }], todayIso: '2027-01-01' })).toBeNull();
    expect(readReadiness({ do: 'trial', name: 'T', exercises: [], iso: '2027-01-09' })).toBeNull();
    expect(readReadiness({ do: 'weight', exercise: 'Lat Pulldown', pounds: 70, fromIso: 'soon' })).toBeNull();
  });
});
