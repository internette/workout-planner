import { diarySave, finishSave, reopenSave, rideDoneSave, ticksSave } from './sessionSaves';

// What a session's saves write, the same from the web app and the phone (phone app spec, rule 16). AGENTS.md,
// Database changes: the set log is only written once its migration has run.

describe('ticks', () => {
  it('saves the exercises done, whether that completes it, and the set log when given', () => {
    const s = ticksSave('p1', ['Squat'], false, { Squat: [{ w: 40, r: 8 }] } as any);
    expect(s).toMatchObject({ table: 'plan_entries', id: 'p1', patch: { done_exercises: ['Squat'], status: 'planned', completed_at: null, set_log: { Squat: [{ w: 40, r: 8 }] } } });
  });

  it('leaves the set log column alone when there is none to write', () => {
    const s = ticksSave('p1', ['Squat', 'Lunge'], true);
    expect(s.table === 'plan_entries' && 'set_log' in s.patch).toBe(false);
    expect(s).toMatchObject({ patch: { status: 'completed' } });
  });
});

describe('finishing', () => {
  it('records the time and completes the session', () => {
    expect(finishSave('p1', { ride: false, minutes: 45 })).toMatchObject({ patch: { actual_minutes: 45, status: 'completed' } });
  });

  it('records a ride’s distance and climb too', () => {
    expect(finishSave('p1', { ride: true, minutes: 60, dist: '14', elev: '' })).toMatchObject({
      patch: { actual_minutes: 60, actual_distance_miles: 14, actual_elevation_ft: null },
    });
  });

  it('undoing Finish clears what it took', () => {
    expect(reopenSave('p1')).toMatchObject({ patch: { status: 'planned', actual_minutes: null, actual_distance_miles: null, actual_elevation_ft: null } });
  });

  it('marks a ride done or not', () => {
    expect(rideDoneSave('p1', true)).toMatchObject({ patch: { status: 'completed' } });
  });
});

describe('the Chronicle entry', () => {
  it('saves mood in lower case, and no effort as none, replacing an entry already there', () => {
    expect(diarySave('p1', { mood: 'Happy', rpe: 0, note: 'Strong' })).toEqual({
      table: 'diary_entries', row: { plan_entry_id: 'p1', mood: 'happy', rpe: null, notes: 'Strong' }, onConflict: 'plan_entry_id',
    });
  });
});
