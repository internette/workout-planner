import { readLaterSets } from './laterSetsBody';

// docs/specs/live-workout.md rule 28b: what the phone may send for "Use in later workouts too".

const good = { runId: 'r1', entryId: 'e1', todayIso: '2027-01-01', changes: [{ name: 'Bench Press', from: { w: 40, r: 8 }, to: { w: 45, r: 8 } }] };

it('takes a run, a session, today and each set’s change', () => {
  expect(readLaterSets(good)).toEqual({ ...good, plan: false });
});
it('keeps only the fields it needs', () => {
  expect((readLaterSets({ ...good, extra: 1, changes: [{ ...good.changes[0], evil: true }] }) as any).changes[0]).toEqual(good.changes[0]);
});
it('turns away anything else', () => {
  expect(readLaterSets(null)).toBeNull();
  expect(readLaterSets({ ...good, todayIso: 'today' })).toBeNull();
  expect(readLaterSets({ ...good, changes: [] })).toBeNull();
  expect(readLaterSets({ ...good, changes: [{ name: 'X', from: { w: -5, r: 8 }, to: { w: 45, r: 8 } }] })).toBeNull();
  expect(readLaterSets({ ...good, changes: [{ name: 'X', from: { w: '40', r: 8 }, to: { w: 45, r: 8 } }] })).toBeNull();
});
it('allows no weight or no reps', () => {
  expect(readLaterSets({ ...good, changes: [{ name: 'Plank', from: { w: null, r: 10 }, to: { w: null, r: 12 } }] })).not.toBeNull();
});

it('asks for the numbers only when told to, and takes them back to save (kept with no signal)', () => {
  expect(readLaterSets({ ...good, plan: true })).toMatchObject({ plan: true });
  const targets = { e2: { 'Bench Press': { weight: '45 lb', sets: '3 × 8' } } };
  expect(readLaterSets({ runId: 'r1', entryId: 'e1', todayIso: '2027-01-01', targets })).toEqual({ runId: 'r1', entryId: 'e1', todayIso: '2027-01-01', targets });
  expect(readLaterSets({ runId: 'r1', entryId: 'e1', todayIso: '2027-01-01', targets: { e2: { X: { weight: 5 } } } })).toBeNull();
  expect(readLaterSets({ runId: 'r1', entryId: 'e1', todayIso: '2027-01-01', targets: [] })).toBeNull();
});

it('takes Edit’s weights to work out later workouts’ numbers, only as a plan (workout editor spec, rule 38)', () => {
  const at = { runId: 'r1', entryId: 'e1', todayIso: '2027-01-01' };
  const weights = [{ name: 'Row', weight: '45 lb', from: '40 lb', extra: 1 }];
  expect(readLaterSets({ ...at, weights, plan: true })).toEqual({ ...at, weights: [{ name: 'Row', weight: '45 lb', from: '40 lb' }], plan: true });
  expect(readLaterSets({ ...at, weights })).toBeNull();
  expect(readLaterSets({ ...at, weights: [], plan: true })).toBeNull();
  expect(readLaterSets({ ...at, weights: [{ name: '', weight: '45 lb' }], plan: true })).toBeNull();
});
