import { DRAFT_BACK, draftFresh, KEEP_DRAFT_MS, phoneDraftBack } from './keepDraft';

// docs/specs/workout-editor.md rule 40: Edit's draft comes back within 12 hours if the app was closed before Save.

const now = Date.UTC(2027, 0, 1, 18);
const row = { name: 'Row', sets: '3 × 10', weight: '40 lb', rest: '90 sec', i: '', areas: ['Back'] };
const draft = { entryId: 'e1', at: now - 60_000, list: [row], name: 'Pull day', notes: null, date: null, kind: null, warmup: true, copyOn: false, copyPicked: [] };

describe('keeping Edit’s draft (workout editor spec, rule 40)', () => {
  it('offers a draft back for 12 hours, and not after', () => {
    expect(draftFresh(draft, now)).toBe(true);
    expect(draftFresh({ ...draft, at: now - KEEP_DRAFT_MS }, now)).toBe(true);
    expect(draftFresh({ ...draft, at: now - KEEP_DRAFT_MS - 1 }, now)).toBe(false);
    expect(draftFresh({ ...draft, at: now + 1000 }, now)).toBe(false);
    expect(draftFresh(null, now)).toBe(false);
    expect(draftFresh({ at: now }, now)).toBe(false);
  });

  it('brings the phone’s draft back with the changes as they were', () => {
    expect(phoneDraftBack(draft, now, () => true)).toEqual({ ...draft, ticked: null, icon: null, iconColor: null, ride: null });
  });

  it('brings back the exercises ticked off in Edit (rule 41)', () => {
    expect(phoneDraftBack({ ...draft, ticked: ['Row', 3] }, now, () => true)?.ticked).toEqual(['Row']);
  });

  it('brings back the workout’s icon and color as picked', () => {
    expect(phoneDraftBack({ ...draft, icon: 'v', iconColor: '#7C8FC9' }, now, () => true)).toMatchObject({ icon: 'v', iconColor: '#7C8FC9' });
  });

  it('brings back a ride’s plan and what was ridden as changed', () => {
    const ride = { dist: '24', elev: null, hrs: '1', mins: '30', zone: 'Tempo', run: null, aDist: '20', aElev: null, aHrs: null, aMins: null };
    expect(phoneDraftBack({ ...draft, list: [], ride }, now, () => true)?.ride).toEqual(ride);
    expect(phoneDraftBack({ ...draft, ride: { ...ride, dist: 24 } }, now, () => true)?.ride).toBeNull();
  });

  it('starts fresh when the session is gone or what was kept doesn’t look like a draft', () => {
    expect(phoneDraftBack(draft, now, () => false)).toBeNull();
    expect(phoneDraftBack({ ...draft, list: [{ name: 'Row' }] }, now, () => true)).toBeNull();
    expect(phoneDraftBack({ ...draft, warmup: 'yes' }, now, () => true)).toBeNull();
    expect(phoneDraftBack('junk', now, () => true)).toBeNull();
  });

  it('says so with the web’s words', () => {
    expect(DRAFT_BACK).toBe('Your changes are still here.');
  });
});
