// The exercise's sheet on today's workout (docs/specs/live-workout.md, rules 28–30), as plain data: opened from the set
// card's pencil or an exercise's pencil, it changes every set still to do (weight and reps, or a timed set's time), and
// its sets and rest for today; "Fix sets already done" fixes what was logged; Change on the set just done fixes that one
// set. Shared by the web app and the phone app. "Use in later workouts too" hands back each exercise's change from the
// plan, for the app to carry to the program's later workouts (rule 28b).

import { pairName, splitSide } from '../sides';
import type { Exercise, LoggedSet } from '../types';
import { stepWeight, weightStep } from '../weightSteps';
import { offPlan, planSet, setLabel, typedSet } from './setLog';
import { changedNote, fixedNote, fixedPart, fixLog, liveFieldsOf, restIn, setsIn, setsRestLine, sheetNumbers, stillToDo, timeIn } from './sets';
import { startOf, type LiveState } from './live';

/** What the sheet holds while it's open: the numbers as typed. `fix`: "Fix sets already done" opened, one row a set. */
export interface SheetDraft {
  name: string;
  w: string;
  r: string;
  sets: string;
  rest: string;
  t: string;
  more: boolean;
  both: boolean;
  /** "Use in later workouts too": off each time the sheet opens. */
  later: boolean;
  fix: { w: string; r: string }[] | null;
}

const str = (n: number | null) => (n == null ? '' : String(n));

/** An exercise with today's changes from its sheet laid over it (its sets and rest). */
export const withLive = (list: Exercise[], s: LiveState): Exercise[] => list.map((e) => ({ ...e, ...((s.liveEx || {})[e.name] || {}) }));

/** The pencil: the sheet opens at where the next set starts, with the exercise's sets and rest. */
export function openSheet(s: LiveState, list: Exercise[], name: string): SheetDraft | null {
  const e = list.find((x) => x.name === name);
  if (!e) return null;
  const start = startOf(s, e);
  return { name, w: str(start.w), r: str(start.r), sets: String(setsIn(e)), rest: String(restIn(e)), t: timeIn(e) ? String(timeIn(e)) : '', more: false, both: true, later: false, fix: null };
}

/** Types into the weight (numbers and a point) or reps (whole numbers) box. */
export const typeIn = (d: SheetDraft, key: 'w' | 'r' | 'sets' | 'rest' | 't', text: string): SheetDraft => ({ ...d, [key]: key === 'w' ? text.replace(/[^0-9.]/g, '') : text.replace(/[^0-9]/g, '') });

/** − and +: a step lighter or heavier (5 lb, or 10 on a machine or cable), a rep, a set (never fewer than are done), 15
 * seconds of rest, or 5 seconds of a timed set. */
export function stepIn(d: SheetDraft, e: Exercise, done: number, key: 'w' | 'r' | 'sets' | 'rest' | 't', dir: 1 | -1): SheetDraft {
  if (key === 'w' || key === 'r') {
    const next = key === 'w' ? stepWeight(d.w, dir, weightStep(e)) : String(Math.max(0, (parseInt(d.r, 10) || 0) + dir));
    return { ...d, [key]: next === '0' ? '' : next };
  }
  const v = sheetNumbers(e, done, d);
  const next = key === 'sets' ? v.sets + dir : key === 'rest' ? v.rest + dir * 15 : v.t + dir * 5;
  return { ...d, [key]: String(sheetNumbers(e, done, { ...d, [key]: String(next) })[key]) };
}

/** The other side of an exercise done one side at a time, while it still has sets to do. */
export function otherSide(s: LiveState, list: Exercise[], e: Exercise) {
  const pair = pairName(e.name);
  const o = pair ? list.find((x) => x.name === pair) : null;
  return o && !s.done.includes(o.name) && (s.setsDone[o.name] || 0) < setsIn(o) ? o : null;
}

/** What the sheet shows: which sets it reaches, the boxes it has, the folded "Sets and rest" line, "Same for both
 * sides" when the other side still has sets to do, and "Fix sets already done (2)" once some are logged. */
export function sheetView(s: LiveState, list: Exercise[], d: SheetDraft) {
  const e = list.find((x) => x.name === d.name);
  if (!e) return null;
  const done = s.setsDone[e.name] || 0;
  const set = Math.min(setsIn(e), done + 1);
  const nums = sheetNumbers(e, set - 1, d);
  const start = startOf(s, e);
  const time = timeIn(e);
  const logged = time ? [] : s.setLog[e.name] || [];
  const step = weightStep(e);
  return {
    name: e.name,
    sub: stillToDo(set, Math.max(set, nums.sets)),
    time: !!time,
    weight: !time && start.w != null ? { step } : null,
    reps: !time && start.r != null,
    moreLine: setsRestLine(nums.sets, nums.rest),
    both: !!otherSide(s, list, e),
    fixLabel: logged.length ? 'Fix sets already done (' + logged.length + ')' : '',
    fixRows: d.fix ? d.fix.map((_, i) => ({ label: 'Set ' + (i + 1), weight: logged[i] && logged[i].w != null, reps: logged[i] && logged[i].r != null })) : [],
    done,
    // Far off the plan, likely a typo: said before Save, which still works if it's right.
    check: !time && offPlan(typedSet(start, d.w, d.r), planSet(e)) ? offPlan(typedSet(start, d.w, d.r), planSet(e)) + ' Check it’s right before you save.' : '',
  };
}

/** Change on the set just done, opened: "Bench Press · set 1", its weight and reps boxes, and the typo check. */
export function fixView(s: LiveState, list: Exercise[], name: string, index: number, w: string, r: string) {
  const e = list.find((x) => x.name === name);
  const was = (s.setLog[name] || [])[index];
  if (!e || !was) return null;
  const odd = offPlan(typedSet(was, w, r), planSet(e));
  return { title: e.name + ' · set ' + (index + 1), weight: was.w != null ? { step: weightStep(e) } : null, reps: was.r != null, check: odd ? odd + ' Check it’s right before you save.' : '' };
}

/** Opens or closes "Fix sets already done", from what was logged. */
export const toggleFix = (s: LiveState, d: SheetDraft): SheetDraft => ({ ...d, fix: d.fix ? null : (s.setLog[d.name] || []).map((x) => ({ w: str(x.w), r: str(x.r) })) });

type Step = { s: LiveState; notice: string; ticks?: { names: string[]; completed: boolean; log?: Record<string, LoggedSet[]> } };

/** A set's change for the program's later workouts: from the plan's numbers to the new ones. */
export type LaterChange = { name: string; from: { w: number | null; r: number | null }; to: { w: number | null; r: number | null } };

/** Save (rule 28): every set still to do takes the new weight and reps (or time), never one set on its own; sets already
 * done keep their log. Sets and rest change for today; as many sets as are done finishes the exercise. With "Same for
 * both sides", the other side's sets still to do too. Fixed done sets are saved with it. With "Use in later workouts
 * too" and `laterCount` later workouts to reach, `later` holds each exercise's change from the plan (rule 28b). */
export function saveSheet(s: LiveState, list: Exercise[], d: SheetDraft, finished: boolean, setLogReady: boolean, laterCount = 0): (Step & { later: LaterChange[] | null }) | null {
  const e = list.find((x) => x.name === d.name);
  if (!e) return null;
  const timed = !!timeIn(e);
  const now = typedSet(startOf(s, e), d.w, d.r);
  const set = (s.setsDone[e.name] || 0) + 1;
  const v = sheetNumbers(e, set - 1, d);
  const other = d.both ? otherSide(s, list, e) : null;
  const saved = { ...(s.saved || {}) };
  const live = { ...(s.liveEx || {}) };
  const done = s.done.slice();
  const changes: LaterChange[] = [];
  for (const x of other ? [e, other] : [e]) {
    const had = s.setsDone[x.name] || 0;
    if (!timed) {
      const xs = startOf(s, x);
      const to = { w: xs.w == null ? null : now.w, r: xs.r == null ? null : now.r };
      saved[x.name] = { set: had + 1, ...to, only: false };
      changes.push({ name: x.name, from: planSet(x), to });
    }
    const xv = { ...v, sets: Math.max(v.sets, had) };
    live[x.name] = { ...(live[x.name] || {}), ...liveFieldsOf(x, xv) };
    if (xv.sets <= had && !done.includes(x.name)) done.push(x.name);
  }
  const ticked = done.length !== s.done.length;
  const fix = d.fix && !timed ? fixLog(s.setLog[e.name] || [], d.fix) : null;
  const fixed = !!fix && fix.changed.length > 0;
  const setLog = fixed ? { ...s.setLog, [e.name]: fix!.sets } : s.setLog;
  const label = [timed ? v.t + ' sec' : setLabel(now), v.rest !== restIn(e) ? (v.rest > 0 ? v.rest + ' sec rest' : 'no rest') : ''].filter(Boolean).join(', ');
  const reach = !timed && d.later && laterCount > 0 ? laterCount : 0;
  const notice = changedNote(e.name, v.sets > set - 1 ? set : v.sets + 1, v.sets, label || 'as planned', !!other, reach) + (fixed ? ' ' + fixedPart(fix!.changed) : '');
  return {
    s: { ...s, saved, liveEx: live, done, setLog, justDone: ticked ? null : s.justDone },
    notice,
    ticks: ticked || (fixed && setLogReady) ? { names: done, completed: done.length === list.length || finished, log: setLog } : undefined,
    later: reach ? changes : null,
  };
}

/** "Save sets" on a finished exercise's done sets, from its pencil in the list: fixes only what was logged. */
export function saveLogFix(s: LiveState, list: Exercise[], name: string, typed: { w: string; r: string }[], finished: boolean, setLogReady: boolean): Step | null {
  const { sets, changed } = fixLog(s.setLog[name] || [], typed);
  if (!changed.length) return null;
  const setLog = { ...s.setLog, [name]: sets };
  return {
    s: { ...s, setLog },
    notice: fixedNote(name, changed, changed.length === 1 ? setLabel(sets[changed[0] - 1]) : ''),
    ticks: setLogReady ? { names: s.done, completed: s.done.length === list.length || finished, log: setLog } : undefined,
  };
}

/** Change on the set just done (rule 21): that one set, as typed. A set saved for itself alone stays so. */
export function fixOneSet(s: LiveState, list: Exercise[], name: string, index: number, w: string, r: string, finished: boolean, setLogReady: boolean): (Step & { announce: string }) | null {
  const sets = s.setLog[name] || [];
  const was = sets[index];
  if (!was) return null;
  const now: LoggedSet = was.only ? { ...typedSet(was, w, r), only: true } : typedSet(was, w, r);
  const setLog = { ...s.setLog, [name]: sets.map((x, i) => (i === index ? now : x)) };
  return {
    s: { ...s, setLog },
    notice: '',
    announce: 'Set ' + (index + 1) + ' changed' + (setLabel(now) ? ' to ' + setLabel(now) : '') + '.',
    ticks: setLogReady ? { names: s.done, completed: s.done.length === list.length || finished, log: setLog } : undefined,
  };
}

/** The pencil's label for screen readers: "Change Bench Press" or "Fix the sets done of Bench Press". */
export const pencilAria = (name: string, done: boolean) => {
  const { base, side } = splitSide(name);
  const who = base + (side ? ' (' + side + ')' : '');
  return done ? 'Fix the sets done of ' + who : 'Change ' + who;
};
