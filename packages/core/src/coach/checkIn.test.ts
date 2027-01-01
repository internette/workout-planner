// docs/specs/coach.md, rules 3–7: what Make this change does to the upcoming workouts, worked out before it's saved.
import type { Exercise, Model } from '../types';
import { addPlan, appliedText, buttonFor, changeRequest, exercisePlan, hitsIn, lighterChoices, lighterTaken, movePlan, nextWith, planIn, sessionOnDay, sessionsNamed, swapOpen, undoRequest, type Hit, type Suggestion } from './checkIn';

const TODAY = '2026-12-19';
const ex = (name: string, sets: string, weight = ''): Exercise => ({ name, sets, weight, areas: ['Legs'] }) as Exercise;
const hit = (entryId: string, date: string, e: Exercise, workoutName = 'Legs'): Hit => ({ entryId, date, workoutName, exercise: e });
const change = (c: Partial<NonNullable<Suggestion['change']>>) => ({ weight_lb: null, reps: null, sets: null, hold_seconds: null, from_date: null, to_date: null, new_exercise: null, ...c });
const sug = (kind: Suggestion['kind'], more: Partial<Suggestion> = {}): Suggestion => ({ kind, workout: 'Legs', exercise: 'Squat', text: '', ...more });
const day = (iso: string) => 'day ' + iso;

describe('an exercise change (rules 5 and 6)', () => {
  it('moves every upcoming session by the step measured from the next one, so a rising plan keeps rising', () => {
    const hits = [hit('a', '2026-12-20', ex('Squat', '3 × 8', '40 lb')), hit('b', '2026-12-27', ex('Squat', '3 × 8', '45 lb')), hit('c', '2027-01-03', ex('Squat', '3 × 8', '50 lb'))];
    const p = exercisePlan(sug('heavier', { change: change({ weight_lb: 45 }) }), hits);
    expect(p.kind).toBe('exercise');
    if (p.kind !== 'exercise') return;
    expect(p.plan.map((x) => x.patch.weight)).toEqual(['45 lb', '50 lb', '55 lb']);
    expect(p.undo.map((x) => x.patch.weight)).toEqual(['40 lb', '45 lb', '50 lb']);
    expect(p.by).toBe('5 lb');
    expect(p.count).toBe(3);
    expect(buttonFor(p, day)).toBe('Change 3 workouts');
    expect(appliedText('heavier', p, day)).toBe('Up 5 lb in 3 workouts');
  });

  it('says "Changed to" when every session gets the same', () => {
    const p = exercisePlan(sug('more_reps', { change: change({ reps: 10 }) }), [hit('a', '2026-12-20', ex('Squat', '3 × 8')), hit('b', '2026-12-27', ex('Squat', '3 × 8'))]);
    expect(p.kind === 'exercise' && appliedText('more_reps', p, day)).toBe('Changed to 3 × 10 in 2 workouts');
  });

  it('is done already when the plan goes that way, and says so when the exercise isn’t coming up', () => {
    expect(exercisePlan(sug('heavier', { change: change({ weight_lb: 40 }) }), [hit('a', '2026-12-20', ex('Squat', '3 × 8', '45 lb'))])).toMatchObject({ kind: 'none', done: true, short: 'Already in your plan' });
    expect(exercisePlan(sug('heavier', { change: change({ weight_lb: 40 }) }), [])).toMatchObject({ kind: 'none', short: 'Not in your upcoming workouts' });
    expect(exercisePlan(sug('heavier', { exercise: null }), [])).toMatchObject({ kind: 'none', short: 'No exercise named' });
  });

  it('makes a hold longer only on a timed exercise', () => {
    const p = exercisePlan(sug('longer_hold', { exercise: 'Plank', change: change({ hold_seconds: 45 }) }), [hit('a', '2026-12-20', ex('Plank', '3 × 30 sec'))]);
    expect(p.kind === 'exercise' && p.after).toBe('3 × 45 sec');
    expect(p.kind === 'exercise' && p.by).toBe('15 sec');
  });
});

describe('moving a day and adding an exercise (rules 3 and 5)', () => {
  it('moves the session still on that day, and not to a day gone by', () => {
    const s = sug('move_day', { change: change({ from_date: '2026-12-21', to_date: '2026-12-22' }) });
    const p = movePlan(s, TODAY, { entryId: 'a' });
    expect(p).toEqual({ kind: 'move', workout: 'Legs', entryId: 'a', from: '2026-12-21', to: '2026-12-22' });
    expect(buttonFor(p, day)).toBe('Move to day 2026-12-22');
    expect(movePlan(s, TODAY, null)).toMatchObject({ kind: 'none', done: true });
    expect(movePlan(s, '2026-12-23', { entryId: 'a' })).toMatchObject({ kind: 'none', short: 'That day has passed' });
  });

  it('adds to each upcoming session of the workout that doesn’t have it, at the coach’s sets', () => {
    const s = sug('add', { exercise: null, change: change({ new_exercise: 'Face Pull', sets: 3, reps: 15 }) });
    const p = addPlan(s, [{ entryId: 'a', date: '2026-12-20', count: 4, has: false }, { entryId: 'b', date: '2026-12-27', count: 5, has: true }], ex('Face Pull', '3 × 12'));
    expect(p).toMatchObject({ kind: 'add', before: '4 exercises', after: '5 exercises', entryIds: ['a'] });
    expect(p.kind === 'add' && p.exercise.sets).toBe('3 × 15');
    expect(appliedText('add', p, day)).toBe('Added Face Pull to 1 workout');
    expect(addPlan(s, [], null)).toMatchObject({ kind: 'none', short: 'Not in your Spellbook' });
  });
});

describe('the sessions in a plan already loaded (the phone’s)', () => {
  const model = {
    entries: [
      { iso: '2026-12-18', av: { id: 'old', name: 'Legs', exKey: 'l', s: 'p' } },
      { iso: '2026-12-20', av: { id: 'a', name: 'Legs', exKey: 'l', s: 'p' } },
      { iso: '2026-12-21', av: { id: 'd', name: 'Legs', exKey: 'l', s: 'c' } },
      { iso: '2026-12-22', av: { id: 'p', name: 'Pull', exKey: 'p', s: 'p' } },
    ],
    EXV: { l: [ex('Squat', '3 × 8', '40 lb'), ex('Lunge', '3 × 10')], p: [ex('Squat', '3 × 5', '60 lb')] },
    library: [{ ...ex('Step Up', '3 × 10'), id: 7 }],
    builtins: [{ ...ex('Step Up', '2 × 8'), id: 9, builtin: true }, ex('Calf Raise', '3 × 15')],
  } as unknown as Model;

  it('finds the upcoming sessions with an exercise, of one workout when named', () => {
    expect(hitsIn(model, 'squat', TODAY).map((h) => h.entryId)).toEqual(['a', 'p']);
    expect(hitsIn(model, 'Squat', TODAY, 'Pull').map((h) => h.entryId)).toEqual(['p']);
  });

  it('lists a workout’s upcoming sessions, and finds the one on a day', () => {
    expect(sessionsNamed(model, 'Legs', TODAY, 'Lunge')).toEqual([{ entryId: 'a', date: '2026-12-20', count: 2, has: true }]);
    expect(sessionOnDay(model, 'Legs', '2026-12-20')).toEqual({ entryId: 'a' });
    expect(sessionOnDay(model, 'Legs', '2026-12-21')).toBeNull();
  });

  it('finds the next session with an exercise, where a swap is made', () => {
    expect(nextWith(model, 'Lunge', TODAY)).toEqual({ entryId: 'a', date: '2026-12-20' });
    expect(nextWith(model, 'Deadlift', TODAY)).toBeNull();
  });

  it('opens a swap in Edit on the next session with the exercise, with the coach’s pick to search for', () => {
    expect(swapOpen(model, { exercise: 'Lunge', change: change({ new_exercise: 'Split Squat' }) }, TODAY)).toEqual({ entryId: 'a', pick: 'Split Squat', label: 'Swap in Edit' });
    expect(swapOpen(model, { exercise: 'Lunge', change: null }, TODAY)).toEqual({ entryId: 'a', pick: null, label: 'Open in Edit' });
    expect(swapOpen(model, { exercise: 'Deadlift', change: change({ new_exercise: 'Rack Pull' }) }, TODAY)).toBeNull();
    expect(swapOpen(model, { exercise: null, change: null }, TODAY)).toBeNull();
  });

  it('works out Make this change from the plan as the web does from the database', () => {
    const up = planIn(model, sug('heavier', { workout: null, change: change({ weight_lb: 45 }) }), TODAY);
    expect(up.kind === 'exercise' && up.plan.map((x) => x.entryId)).toEqual(['a', 'p']);
    const move = planIn(model, sug('move_day', { change: change({ from_date: '2026-12-20', to_date: '2026-12-23' }) }), TODAY);
    expect(move).toMatchObject({ kind: 'move', entryId: 'a', to: '2026-12-23' });
    // Adding takes your own Step Up before the built-in one, as the web does.
    const add = planIn(model, sug('add', { change: change({ new_exercise: 'Step Up' }) }), TODAY);
    expect(add.kind === 'add' && add.exercise.sets).toBe('3 × 10');
    expect(add.kind === 'add' && 'id' in add.exercise).toBe(false);
    expect(planIn(model, sug('add', { change: change({ new_exercise: 'Nope' }) }), TODAY)).toMatchObject({ kind: 'none', short: 'Not in your Spellbook' });
  });
});

describe('a lighter week suggestion', () => {
  const marks = [{ from: '2026-12-21', to: '2026-12-27' }];
  it('is taken when its week, or next week when it names none, is already a lighter week', () => {
    expect(lighterTaken(marks, sug('lighter_week'), TODAY)).toBe(true);
    expect(lighterTaken(marks, sug('lighter_week', { change: change({ from_date: '2026-12-28' }) }), TODAY)).toBe(false);
    expect(lighterTaken([], sug('lighter_week'), TODAY)).toBe(false);
  });

  it('can be the rest of this week or next week (rule 18)', () => {
    // 2026-12-19 is a Saturday.
    expect(lighterChoices(TODAY)).toEqual({ rest: { from: '2026-12-19', to: '2026-12-20' }, next: { from: '2026-12-21', to: '2026-12-27' } });
  });

  it('is undone by putting each session’s numbers back and taking off the note', () => {
    const u = { kind: 'lighter' as const, markId: 'm1', patches: [{ entryId: 'a', patches: { Squat: { weight: '60 lb' } } }] };
    expect(undoRequest(u, TODAY)).toEqual({ do: 'unlighter', undo: u.patches, markId: 'm1', todayIso: TODAY });
  });
});

describe('saving a change from the phone, and its Undo (rules 5 and 6)', () => {
  it('sends each session’s new numbers, and Undo sends the old ones back', () => {
    const p = exercisePlan(sug('heavier', { change: change({ weight_lb: 45 }) }), [hit('a', '2026-12-20', ex('Squat', '3 × 8', '40 lb'))]);
    const r = changeRequest(p, TODAY);
    expect(r?.body).toEqual({ do: 'patch', exercise: 'Squat', plan: [{ entryId: 'a', patch: { weight: '45 lb' } }], todayIso: TODAY });
    expect(r && undoRequest(r.undo, TODAY)).toEqual({ do: 'patch', exercise: 'Squat', plan: [{ entryId: 'a', patch: { weight: '40 lb' } }], todayIso: TODAY });
  });

  it('adds at the coach’s sets and takes it out again; moves a day and back', () => {
    const add = addPlan(sug('add', { change: change({ new_exercise: 'Face Pull', reps: 15 }) }), [{ entryId: 'a', date: '2026-12-20', count: 4, has: false }], ex('Face Pull', '3 × 12'));
    const r = changeRequest(add, TODAY);
    expect(r?.body).toEqual({ do: 'add', exercise: 'Face Pull', sets: '3 × 15', entryIds: ['a'], todayIso: TODAY });
    expect(r && undoRequest(r.undo, TODAY)).toEqual({ do: 'remove', exercise: 'Face Pull', entryIds: ['a'], todayIso: TODAY });
    const move = changeRequest(movePlan(sug('move_day', { change: change({ from_date: '2026-12-21', to_date: '2026-12-22' }) }), TODAY, { entryId: 'a' }), TODAY);
    expect(move?.body).toEqual({ do: 'move', entryId: 'a', to: '2026-12-22' });
    expect(move && undoRequest(move.undo, TODAY)).toEqual({ do: 'move', entryId: 'a', to: '2026-12-21' });
    expect(changeRequest({ kind: 'none', why: '', short: '' }, TODAY)).toBeNull();
  });
});
