import type { Exercise } from '../types';
import { addTime, cancelHold, doneSetLive, endRest, liveView, sessionFrom, startHold, tickExercise, toggleClock, undoSet, untickExercise, type LiveState } from './live';

// docs/specs/live-workout.md: today's workout page, as the web and the phone both draw it.

const ex = (name: string, sets = '3 × 8', weight = '40 lb', rest = '60 sec'): Exercise => ({ name, sets, weight, rest, i: 'h', areas: [] }) as Exercise;
const list = [ex('Squat'), ex('Lunge', '2 × 10', '20 lb', '30 sec')];
const T = 1_000_000;
const fresh = (): LiveState => sessionFrom(list, [], {});
const view = (s: LiveState, now = T, finished = false) => liveView({ id: 'p1', list, s, finished, now });
const nb = (t: string) => t.replace(/\u00a0/g, ' ');

describe('before the clock starts', () => {
  const v = view(fresh());
  it('shows Start, and Done set already there so a workout opened without Start still logs (rule 11)', () => {
    expect(v.timer).toMatchObject({ show: true, label: '0:00', button: 'Start', canFinish: false });
    expect(v.setCard).toMatchObject({ name: 'Squat', label: 'Set 1 of 3', logged: '40 lb × 8', button: 'done', doneAria: 'Done: Squat, set 1 of 3' });
    expect(v.setCard!.pips).toEqual([false, false, false]);
  });
  it('says how far through it is', () => {
    expect(v.progress).toEqual({ label: '0 of 2 done', pct: 0, allDone: false, note: '' });
    expect(v.liveLayout).toBe(false);
  });
  it('lists each exercise with its line and which set is next', () => {
    expect(v.rows.map((r) => [r.name, nb(r.detail), r.setsLabel, r.showSets])).toEqual([
      ['Squat', '3 × 8 · 40 lb · 60 sec rest · on the card above', 'Set 1 of 3', true],
      ['Lunge', '2 × 10 · 20 lb · 30 sec rest', 'Set 1 of 2', true],
    ]);
  });
});

describe('Done set', () => {
  const step = doneSetLive(fresh(), 'p1', list, 'Squat', T, false, true)!;
  const v = view(step.s, T + 10_000);
  it('starts the clock, counts the set and starts the rest (rules 11, 18)', () => {
    expect(v.timer).toMatchObject({ label: '0:10', button: 'Pause', canFinish: true });
    expect(v.liveLayout).toBe(true);
    expect(v.rest).toMatchObject({ label: '0:50', secLeft: 50, totalLabel: '1:00', paused: false, nextName: 'Squat' });
    expect(nb(v.rest!.nextLine)).toContain('Set 2 of 3');
  });
  it('shows the set just done under the rest, with Undo (rule 21)', () => {
    expect(v.justDone).toMatchObject({ resting: true, label: 'Set 1:', value: '40 lb × 8', undoAria: 'Undo set 1 of Squat' });
  });
  it('after the rest, says "Just done" at the top of the set card until the next Done set', () => {
    const after = endRest(step.s, list);
    expect(after.announce).toBe("Rest's over. Up next: Squat, set 2 of 3.");
    const w = view(after.s, T + 70_000);
    expect(w.justDone).toMatchObject({ resting: false, top: true, label: 'Just done, set 1:' });
    expect(w.setCard).toMatchObject({ label: 'Set 2 of 3', pips: [true, false, false] });
  });
  it('names the exercise when the set up next is another one', () => {
    let s = fresh();
    for (let i = 0; i < 3; i++) s = endRest(doneSetLive(s, 'p1', list, 'Squat', T, false, true)!.s, list).s;
    expect(view(s).justDone!.label).toBe('Just done, Squat set 3:');
  });
});

describe('the clock', () => {
  it('pausing pauses the rest where it stands, and resuming carries it on (rule 3)', () => {
    const rest = doneSetLive(fresh(), 'p1', list, 'Squat', T, false, true)!.s;
    const paused = toggleClock(rest, T + 20_000).s;
    expect(view(paused, T + 50_000).rest).toMatchObject({ secLeft: 40, paused: true });
    expect(view(paused, T + 50_000).setCard!.button).toBe('resume');
    const back = toggleClock(paused, T + 50_000).s;
    expect(view(back, T + 60_000).rest).toMatchObject({ secLeft: 30, paused: false });
    expect(view(back, T + 60_000).timer.label).toBe('0:30');
  });
  it('+30 sec adds time to the rest (rule 19)', () => {
    const rest = doneSetLive(fresh(), 'p1', list, 'Squat', T, false, true)!.s;
    expect(view(addTime(rest, 30).s).rest).toMatchObject({ secLeft: 90, totalLabel: '1:30' });
  });
});

describe('a timed set', () => {
  const hl = [ex('Plank', '2 × 45 sec', '—', '30 sec')];
  const s0 = sessionFrom(hl, [], {});
  const v0 = liveView({ id: 'p1', list: hl, s: s0, finished: false, now: T });
  it('has Start set instead of Done set, and logs nothing', () => {
    expect(v0.setCard).toMatchObject({ button: 'start', logged: '', startAria: 'Start: Plank, set 1 of 2, 45 seconds' });
  });
  it('gives a few seconds to get ready, then counts down', () => {
    const h = startHold(s0, 'p1', hl, 'Plank', T)!;
    expect(h.announce).toBe('Get ready. Set 1 of 2, 45 seconds, starting in 5.');
    expect(liveView({ id: 'p1', list: hl, s: h.s, finished: false, now: T + 2000 }).hold).toMatchObject({ lead: 3, secLeft: 45, set: 'Set 1 of 2' });
    expect(liveView({ id: 'p1', list: hl, s: h.s, finished: false, now: T + 15_000 }).hold).toMatchObject({ lead: 0, label: '0:35' });
    expect(cancelHold(h.s).s.hold).toBeNull();
  });
});

describe('Undo on the set just done (rule 30b)', () => {
  it('takes it back, stops the rest, and the set comes back at what it was logged as', () => {
    const d = doneSetLive(fresh(), 'p1', list, 'Squat', T, false, true)!;
    const u = undoSet(d.s, 'p1', list, false, true)!;
    expect(u.notice).toBe('Set 1 of Squat put back, at 40 lb × 8.');
    expect(u.s.setsDone.Squat).toBe(0);
    expect(u.s.setLog.Squat).toEqual([]);
    expect(u.s.rest).toBeNull();
    expect(u.s.clock).toEqual(d.s.clock);
    expect(view(u.s).justDone).toBeNull();
  });
  it('unticks the exercise when it was its last set', () => {
    let s = fresh();
    for (let i = 0; i < 3; i++) s = doneSetLive(s, 'p1', list, 'Squat', T, false, true)!.s;
    expect(s.done).toEqual(['Squat']);
    const u = undoSet(s, 'p1', list, false, true)!;
    expect(u.s.done).toEqual([]);
    expect(u.ticks).toMatchObject({ names: [] });
  });
});

describe('ticking from the list', () => {
  it('logs the sets still to do as they would go, and unticking clears them', () => {
    const t = tickExercise(fresh(), list, 'Lunge', false)!;
    expect(t.notice).toBe('Logged 2 sets of Lunge at 20 lb × 10.');
    expect(t.ticks).toMatchObject({ names: ['Lunge'], completed: false });
    expect(view(t.s).rows[1]).toMatchObject({ isDone: true, showSets: false });
    const u = untickExercise(t.s, list, 'Lunge', false);
    expect(u.notice).toBe('Cleared 2 sets of Lunge.');
    expect(u.s.setLog).toEqual({});
  });
});

describe('everything done', () => {
  it('offers the big Finish workout while the clock is on', () => {
    let s = toggleClock(fresh(), T).s;
    s = tickExercise(s, list, 'Squat', false)!.s;
    s = tickExercise(s, list, 'Lunge', false)!.s;
    const v = view(s);
    expect(v.finishNow).toBe(true);
    expect(v.setCard).toBeNull();
    expect(v.progress).toMatchObject({ label: '2 of 2 done', allDone: true, note: "All done. Finish when you're ready." });
  });
  it('says so once finished, and the set card goes', () => {
    const v = view(sessionFrom(list, ['Squat'], {}), T, true);
    expect(v.progress.note).toBe('Finished · 1 of 2 ticked off.');
    expect(v.setCard).toBeNull();
    expect(v.liveLayout).toBe(false);
  });
});

describe('opening a session already under way', () => {
  it('counts the sets already logged', () => {
    const s = sessionFrom(list, [], { Squat: [{ w: 45, r: 8 }] } as any);
    expect(s.setsDone).toEqual({ Squat: 1 });
    expect(view(s).setCard).toMatchObject({ label: 'Set 2 of 3', logged: '45 lb × 8' });
  });
});

describe('new bests', () => {
  it('count every workout up to today but this one, a ticked set without a log as planned', async () => {
    const { setsBefore } = await import('./live');
    const model = {
      entries: [
        { iso: '2026-12-20', av: { id: 'a', exKey: 'W' } },
        { iso: '2026-12-31', av: { id: 'p1', exKey: 'W' } },
        { iso: '2027-01-05', av: { id: 'later', exKey: 'W' } },
      ],
      EXV: { W: list },
      done: { a: ['Lunge'], later: ['Squat'] },
      setLog: { a: { Squat: [{ w: 35, r: 8 }] }, p1: { Squat: [{ w: 99, r: 1 }] } },
    } as any;
    expect(setsBefore(model, 'p1', '2026-12-31')).toEqual({ Squat: [{ w: 35, r: 8 }], Lunge: [{ w: 20, r: 10 }] });
  });
});
