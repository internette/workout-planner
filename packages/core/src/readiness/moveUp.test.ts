// docs/specs/progress.md, Readiness, rules 23 and 24: the Finish sheet's news, Move up's offer and what it changes.
import { beforeMoveUp, doseSets, endsUndo, finishNews, movedUp, moveUpEdit, moveUpOffers, moveUpPlace, moveUpPlan, showsMoveUp, type PlannedWorkout } from './moveUp';
import type { Check, DoneWorkout, ReadinessFacts } from './readiness';

const TODAY = '2026-12-19';
const reps = (n: number, r: number, w: number | null = null) => Array.from({ length: n }, () => ({ w, r }));
const hold = (n: number, sec: number) => ({ sets: Array.from({ length: n }, () => ({ w: null, r: null })), seconds: sec });
const lift = (iso: string, exercises: DoneWorkout['exercises']): DoneWorkout => ({ iso, kind: 'lift', areas: ['Back'], exercises });
const facts = (workouts: DoneWorkout[]): ReadinessFacts => ({ today: TODAY, workouts, streak: 0 });
// On scapular pull-ups since Nov 24, with the scap pull-ups done twice.
const pull: Check = { id: 'p', type: 'skill', name: 'Pull-up', skill: 'pullup', step: 1, stepSince: '2026-11-24', setOn: '2026-11-24' };
const scaps = [lift('2026-12-11', { 'Scapular Pull-Up': { sets: reps(3, 8), seconds: null }, 'Hollow Body Hold': hold(3, 30) }), lift('2026-12-16', { 'Scapular Pull-Up': { sets: reps(3, 8), seconds: null } })];
const today = lift(TODAY, { 'Hollow Body Hold': hold(3, 30) });
const planned: PlannedWorkout[] = [
  { iso: '2026-12-19', entryId: 'e0', name: 'Pull day', exercises: ['Scapular Pull-Up'] },
  { iso: '2026-12-23', entryId: 'e1', name: 'Pull day', exercises: ['Lat Pulldown', 'Scapular Pull-Up', 'Hollow Body Hold'] },
  { iso: '2026-12-21', entryId: 'e2', name: 'Legs', exercises: ['Squat'] },
];

describe('the Finish sheet (rule 23)', () => {
  it('says which check this workout made ready, why, and the next workout to move up on', () => {
    const { ready } = finishNews([pull], facts(scaps), facts([...scaps, today]), planned);
    expect(ready).toMatchObject({ title: 'You’re ready for slow lowers', why: 'Hollow Body Hold 3 × 30 sec today. That was the last sign.' });
    expect(ready?.offer).toMatchObject({ entryId: 'e1', workout: 'Pull day' });
  });
  it('gives one line for another check whose signs went up', () => {
    const own: Check = { id: 'o', type: 'own', name: 'Ski season', setOn: '2026-11-01', signs: [{ kind: 'did', id: 'h', exercise: 'Hollow Body Hold', sets: 3, seconds: 30 }, { kind: 'streak', id: 's', days: 30 }] };
    const r = finishNews([own], facts([scaps[0]]), facts([scaps[0], today]), planned);
    expect(r).toEqual({ ready: null, also: 'Also: Ski season, 1 of 2 signs.' });
  });
  it('says nothing when the workout changed no check', () => {
    expect(finishNews([pull], facts(scaps), facts(scaps), planned)).toEqual({ ready: null, also: '' });
  });
});

describe('Move up (rule 24)', () => {
  const ready = facts([...scaps, today]);
  it('is offered on the next workout from today on that holds the step’s exercise', () => {
    expect(moveUpOffers([pull], ready, planned)).toEqual([
      { checkId: 'p', entryId: 'e0', iso: '2026-12-19', workout: 'Pull day', title: 'Move up to slow lowers?', line: 'Scapular Pull-Up 3 × 5, Hollow Body Hold 3 × 20 sec → Negative Pull-Up 3 × 3' },
    ]);
  });
  it('asks again on a later workout after Not today', () => {
    expect(moveUpOffers([{ ...pull, askAfter: TODAY }], ready, planned)[0].entryId).toBe('e1');
  });
  it('is not offered before the check is ready, or on the last step', () => {
    expect(moveUpOffers([pull], facts(scaps), planned)).toEqual([]);
    expect(moveUpPlan({ ...pull, step: 4 })).toBeNull();
  });
  it('offers a heavier weight as the weight itself', () => {
    expect(moveUpPlan({ id: 'w', type: 'weight', name: 'Lat Pulldown', target: 70, setOn: TODAY })).toMatchObject({ name: '70 lb', line: 'Lat Pulldown → 70 lb' });
  });
  it('swaps the step’s exercises for the next step’s, where the first one was', () => {
    const make = (d: { exercise: string; sets: number; reps?: number; seconds?: number }) => ({ name: d.exercise, sets: doseSets(d) });
    const plan = moveUpPlan(pull)!;
    const rows = [
      { id: 'a', name: 'Lat Pulldown' },
      { id: 'b', name: 'Scapular Pull-Up' },
      { id: 'c', name: 'Row' },
      { id: 'd', name: 'Hollow Body Hold' },
    ];
    expect(moveUpEdit(rows, plan.from, plan.to, make)).toEqual({
      update: [],
      removeIds: ['b', 'd'],
      add: [{ name: 'Negative Pull-Up', sets: '3 × 3' }],
      order: ['Lat Pulldown', 'Negative Pull-Up', 'Row'],
    });
    expect(moveUpEdit([{ id: 'x', name: 'Squat' }], plan.from, plan.to, make)).toBeNull();
  });
  it('keeps an exercise in both steps, with its new sets', () => {
    const hs: Check = { id: 'h', type: 'skill', name: 'Handstand', skill: 'handstand', step: 2, setOn: TODAY };
    const plan = moveUpPlan(hs)!;
    expect(moveUpEdit([{ id: 'w', name: 'Chest-to-Wall Handstand' }], plan.from, plan.to, (d) => ({ name: d.exercise, sets: doseSets(d) }))).toEqual({
      update: [{ id: 'w', patch: { sets: '3 × 30 sec' } }],
      removeIds: [],
      add: [],
      order: ['Chest-to-Wall Handstand'],
    });
  });
  it('starts the next step today, and can be undone', () => {
    const c = { ...pull, readyOn: '2026-12-18', askAfter: '2026-12-17' };
    expect(movedUp(c, TODAY)).toEqual({ step: 2, stepSince: TODAY, readyOn: undefined, askAfter: undefined });
    expect({ ...c, ...movedUp(c, TODAY), ...beforeMoveUp(c) }).toEqual(c);
    expect(movedUp({ id: 'w', type: 'weight', name: 'Row', target: 70, setOn: TODAY }, TODAY)).toEqual({ reachedOn: TODAY });
  });
});

describe('Move up inside its workout on the Day view (calendar rule 3a)', () => {
  const day = 'day:a|b';
  it('shows on the workout the offer is for, and no other', () => {
    expect(showsMoveUp([{ entryId: 'b' }], null, day, 'b')).toBe(true);
    expect(showsMoveUp([{ entryId: 'b' }], null, day, 'a')).toBe(false);
  });
  it('keeps showing its Undo on that workout after Move up', () => {
    expect(showsMoveUp([], moveUpPlace(day, 'b'), day, 'b')).toBe(true);
    expect(showsMoveUp([], moveUpPlace(day, 'b'), day, 'a')).toBe(false);
  });
  it('ends the Undo when you leave the day', () => {
    expect(endsUndo(moveUpPlace(day, 'b'), day)).toBe(true);
    expect(endsUndo(moveUpPlace(day, 'b'), 'day:c')).toBe(false);
    expect(endsUndo('finish', 'finish')).toBe(true);
    expect(endsUndo(null, day)).toBe(false);
  });
});
