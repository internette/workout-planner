// Readiness on Progress, worked out from the plan and the saved checks (docs/specs/progress.md, Readiness, rules 19–25):
// each check's row and what it says when opened, what to save when one turns Ready, and the weekend's quick check. For
// screens that don't have the web's derive stages, such as the phone's Progress. No screen code here.

import { weekendOf } from '../helpers';
import { streakNow } from '../streak/now';
import type { Model } from '../types';
import { checkView, moveUpLine, quickChecksDue, stepMarks, stepsOf, toGetThere, MAX_CHECKS, readyIn, type Check, type CheckView, type ReadinessFacts } from './readiness';
import { plannedWith, workoutsFrom } from './readinessData';

export interface CheckRow extends CheckView {
  /** A skill's "Step 3 of 5: slow lowers", or ''. */
  stepLine: string;
  /** To get there: the sign still left and the workouts in the plan that hold it. Empty once ready. */
  getThere: string[];
  /** What changes when you move up, or '' once reached. */
  moveUp: string;
  steps: { name: string; state: 'met' | 'part' | 'open' }[];
}

export interface QuickCheck {
  checkId: string;
  signId: string;
  /** "Ski season · 1 of 2" */
  eyebrow: string;
  question: string;
  /** "Last time: 50 sec (Dec 7). Ready at 90 sec." */
  last: string;
  unit: string;
  /** Where the answer starts: the last one, or 0. */
  now: number;
  /** A check's quick checks are asked together; the weekend is marked asked once its last one is answered. */
  lastOfCheck: boolean;
}

/** What the checks are judged against: every finished workout, and the streak. */
export function readinessFacts(model: Model, todayIso: string): ReadinessFacts {
  return { today: todayIso, workouts: workoutsFrom({ ...model, done: model.done || {}, setLog: model.setLog || {} }), streak: streakNow(model, todayIso) };
}

export function checkRows(checks: Check[], model: Model, f: ReadinessFacts): CheckRow[] {
  return checks.map((c) => {
    const view = checkView(c, f);
    const steps = stepsOf(c);
    return {
      ...view,
      stepLine: steps ? 'Step ' + (steps.index + 1) + ' of ' + steps.count + ': ' + steps.step.name.toLowerCase() : '',
      getThere: view.ready ? [] : toGetThere(c, view, (ex) => plannedWith(model, ex, f.today), f.today),
      moveUp: view.pill === 'reached' ? '' : moveUpLine(c),
      steps: stepMarks(c, view.pill === 'reached'),
    };
  });
}

/** Room for another check (up to six). */
export const checksFull = (checks: Check[]) => checks.length >= MAX_CHECKS;

/** What to save for a check seen Ready, or its last step reached, for the first time: today as that day (rule 23). */
export function readyPatch(c: Check, f: ReadinessFacts): Partial<Check> {
  return checkView(c, f).pill === 'reached' ? { reachedOn: f.today, readyOn: c.readyOn ?? f.today } : { readyOn: f.today };
}

/** The weekend's quick check (rule 25): the first one still to ask, or null. */
export function quickCheck(checks: Check[], f: ReadinessFacts): QuickCheck | null {
  const due = quickChecksDue(checks, f);
  const q = due[0];
  if (!q) return null;
  const ofCheck = due.filter((x) => x.check.id === q.check.id).length;
  const last = q.check.answers?.[q.sign.id]?.slice(-1)[0];
  return {
    checkId: q.check.id,
    signId: q.sign.id,
    eyebrow: checkView(q.check, f).title + (ofCheck > 1 ? ' · 1 of ' + ofCheck : ''),
    question: q.sign.question,
    last: q.last,
    unit: q.sign.unit,
    now: last?.value ?? 0,
    lastOfCheck: ofCheck === 1,
  };
}

/** What to save for a quick check's answer: Save keeps it (the last 52), and the check's next one comes up; Skip
 * (null) leaves the whole check for next weekend. Null off the weekend. */
export function answerPatch(c: Check, signId: string, value: number | null, lastOfCheck: boolean, todayIso: string): Partial<Check> | null {
  const weekend = weekendOf(todayIso);
  if (!weekend) return null;
  const answer = value == null ? null : { on: todayIso, value };
  return {
    ...(answer ? { answers: { ...(c.answers ?? {}), [signId]: [...(c.answers?.[signId] ?? []), answer].slice(-52) } } : {}),
    ...(lastOfCheck || !answer ? { askedFor: weekend } : {}),
  };
}

export { readyIn };
