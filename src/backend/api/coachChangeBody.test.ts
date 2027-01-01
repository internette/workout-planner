import { changeRequest, movePlan, undoRequest } from '@moonshot/core/coach/checkIn';
import { readCoachChange } from './coachChangeBody';

// docs/specs/coach.md, rules 5 and 6: only well-formed check-in changes, and their Undo, reach the database.

describe('readCoachChange', () => {
  it('takes an exercise change for each session, keeping only sets and weight', () => {
    expect(
      readCoachChange({ do: 'patch', exercise: 'Squat', plan: [{ entryId: 'e1', patch: { weight: '45 lb', name: 'Nope' } }, { entryId: 'e2', patch: { sets: '3 × 10' } }], todayIso: '2027-01-01' }),
    ).toEqual({ do: 'patch', exercise: 'Squat', plan: [{ entryId: 'e1', patch: { weight: '45 lb' } }, { entryId: 'e2', patch: { sets: '3 × 10' } }], todayIso: '2027-01-01' });
  });

  it('takes an added exercise with the coach’s sets, and its Undo', () => {
    expect(readCoachChange({ do: 'add', exercise: 'Face Pull', sets: '3 × 15', entryIds: ['e1', 'e2'], todayIso: '2027-01-01' })).toEqual({
      do: 'add',
      exercise: 'Face Pull',
      sets: '3 × 15',
      entryIds: ['e1', 'e2'],
      todayIso: '2027-01-01',
    });
    expect(readCoachChange({ do: 'remove', exercise: 'Face Pull', entryIds: ['e1'], todayIso: '2027-01-01' })).toMatchObject({ do: 'remove', entryIds: ['e1'] });
  });

  it('takes one session moved to a day', () => {
    expect(readCoachChange({ do: 'move', entryId: 'e1', to: '2027-01-05' })).toEqual({ do: 'move', entryId: 'e1', to: '2027-01-05' });
  });

  it('turns away anything else', () => {
    expect(readCoachChange(null)).toBeNull();
    expect(readCoachChange({ do: 'delete', entryId: 'e1' })).toBeNull();
    expect(readCoachChange({ do: 'patch', exercise: 'Squat', plan: [{ entryId: 'e1', patch: {} }], todayIso: '2027-01-01' })).toBeNull();
    expect(readCoachChange({ do: 'patch', exercise: 'Squat', plan: [], todayIso: '2027-01-01' })).toBeNull();
    expect(readCoachChange({ do: 'add', exercise: 'Face Pull', entryIds: ['e1'], todayIso: '2027-01-01' })).toBeNull();
    expect(readCoachChange({ do: 'move', entryId: 'e1', to: 'Tuesday' })).toBeNull();
  });

  it('takes what the phone sends for a change and its Undo', () => {
    const s = { kind: 'move_day' as const, workout: 'Legs', exercise: null, text: '', change: { weight_lb: null, reps: null, sets: null, hold_seconds: null, from_date: '2027-01-04', to_date: '2027-01-05', new_exercise: null } };
    const r = changeRequest(movePlan(s, '2027-01-01', { entryId: 'e1' }), '2027-01-01');
    expect(r && readCoachChange(r.body)).toEqual({ do: 'move', entryId: 'e1', to: '2027-01-05' });
    expect(r && readCoachChange(undoRequest(r.undo, '2027-01-01'))).toEqual({ do: 'move', entryId: 'e1', to: '2027-01-04' });
  });
});
