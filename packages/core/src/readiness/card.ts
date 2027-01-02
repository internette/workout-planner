// Readiness on Progress, worked out from the plan and the saved checks (docs/specs/progress.md, Readiness, rules 19–25):
// each check's row and what it says when opened, what to save when one turns Ready, and the weekend's quick check. For
// screens that don't have the web's derive stages, such as the phone's Progress. No screen code here.

import { isoDay, weekendOf } from '../helpers';
import { streakNow } from '../streak/now';
import type { Model } from '../types';
import { checkView, lastAnswer, signsOf, moveUpLine, quickChecksDue, stepMarks, stepsOf, toGetThere, MAX_CHECKS, readyIn, type Check, type CheckView, type ReadinessFacts } from './readiness';
import { plannedFrom, plannedWith, withSession, workoutsFrom } from './readinessData';
import { daysText as prepDaysText, prepDose, prepPlan, trainDays, type PrepItem } from './prep';
import { trialLine, trialName, trialResults } from './trials';
import { finishNews, moveUpOffers, moveUpPlan, type Offer, type PlannedWorkout } from './moveUp';

export interface CheckRow extends CheckView {
  /** A skill's "Step 3 of 5: slow lowers", or ''. */
  stepLine: string;
  /** To get there: the sign still left and the workouts in the plan that hold it. Empty once ready. */
  getThere: string[];
  /** What changes when you move up, or '' once reached. */
  moveUp: string;
  steps: { name: string; state: 'met' | 'part' | 'open' }[];
  /** A season or event's date, or ''. */
  date: string;
  /** The signs still left, by name, for Build my prep. */
  left: string[];
  /** Build my prep (coach spec, rule 42): the weekdays trained before a dated check's date, while it isn't ready and
   * its date is still ahead. Empty otherwise. */
  prepDays: number[];
  /** A Trial waiting on the calendar (rule 27): "Trial on Sat, Jan 9". */
  trial: { line: string; iso: string } | null;
}

/** The planned workouts from today on, leaving out any Trial waiting on the calendar: a Trial is its own session,
 * never a day for Move up or prep (rule 27). */
export function plannedNow(model: Model, checks: Check[], todayIso: string): PlannedWorkout[] {
  const trials = new Set(checks.map((c) => c.trial?.entryId).filter(Boolean));
  return plannedFrom(model, todayIso).filter((p) => !trials.has(p.entryId));
}

/** Build my prep's look-over (coach spec, rules 42 and 43): each exercise and its days, the line above them, and what
 * Add to my plan saves. */
export function prepLook(items: PrepItem[], planned: PlannedWorkout[], todayIso: string, date: string) {
  const plan = prepPlan(items, planned, todayIso, date);
  return {
    lines: plan.items.map((x) => ({ text: prepDose(x), days: prepDaysText(x.days) })),
    summary: 'Adds to your ' + prepDaysText(Array.from(new Set(plan.items.flatMap((x) => x.days)))) + ' workouts through ' + isoDay(date) + '.',
    workouts: plan.workouts,
    items: plan.items.map((x) => ({ exercise: x.exercise, sets: x.sets + ' × ' + (x.seconds ? x.seconds + ' sec' : x.reps ?? 1), entryIds: x.entryIds })),
  };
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
  let planned: PlannedWorkout[] | null = null;
  return checks.map((c) => {
    const view = checkView(c, f);
    const steps = stepsOf(c);
    return {
      ...view,
      stepLine: steps ? 'Step ' + (steps.index + 1) + ' of ' + steps.count + ': ' + steps.step.name.toLowerCase() : '',
      getThere: view.ready ? [] : toGetThere(c, view, (ex) => plannedWith(model, ex, f.today), f.today),
      moveUp: view.pill === 'reached' ? '' : moveUpLine(c),
      steps: stepMarks(c, view.pill === 'reached'),
      date: c.date ?? '',
      left: view.signs.filter((s) => !s.met).map((s) => s.title),
      prepDays: c.date && !view.ready && view.pill !== 'passed' ? trainDays((planned ??= plannedNow(model, checks, f.today)), f.today, c.date) : [],
      trial: c.trial ? { line: trialLine(c.trial.iso), iso: c.trial.iso } : null,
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

/** Move up on the Day view (rule 24): each ready check's offer, on the next planned workout that holds its step. */
export function dayOffers(checks: Check[], model: Model, todayIso: string): Offer[] {
  return checks.length ? moveUpOffers(checks, readinessFacts(model, todayIso), plannedNow(model, checks, todayIso)) : [];
}

/** The Finish sheet's readiness news (rule 23): what finishing this workout does to the checks, counted with it and
 * without it. Null when there's nothing to say. */
export function finishReadiness(checks: Check[], model: Model, entryId: string, todayIso: string) {
  if (!checks.length) return null;
  const data = { ...model, done: model.done || {}, setLog: model.setLog || {} };
  const streak = streakNow(model, todayIso);
  const f = (done: boolean): ReadinessFacts => ({ today: todayIso, workouts: workoutsFrom(withSession(data, entryId, done)), streak });
  const news = finishNews(checks, f(false), f(true), plannedNow(model, checks, todayIso).filter((p) => p.entryId !== entryId));
  return news.ready || news.also ? news : null;
}

/** A Trial's Finish sheet (rule 28): its name, the quick checks to answer at the end (with the last answer to start
 * from), and how it went, counted with this workout as it is on the page. Null when this workout isn't a Trial. */
export function finishTrial(checks: Check[], model: Model, entryId: string) {
  const c = checks.find((x) => x.trial?.entryId === entryId);
  if (!c) return null;
  const data = withSession({ ...model, done: model.done || {}, setLog: model.setLog || {} }, entryId, true);
  const e = data.entries.find((x) => String(x.av.id) === entryId);
  const workout = e ? (workoutsFrom({ ...data, entries: [e] })[0] ?? null) : null;
  const quick = signsOf(c).flatMap((s) => (s.kind === 'check' ? [{ id: s.id, question: s.question, unit: s.unit ?? '', now: lastAnswer(c, s.id)?.value ?? 0 }] : []));
  return { checkId: c.id, name: trialName(c), quick, results: (answers: Record<string, number | undefined>) => trialResults(c, workout, answers) };
}

/** The Trial's quick-check answers saved on its check, as the weekend's are: today's answer added to each, the last 52
 * kept. */
export function trialAnswersPatch(c: Check, answers: Record<string, number>, todayIso: string): Partial<Check> {
  const all = { ...(c.answers ?? {}) };
  Object.entries(answers).forEach(([k, v]) => (all[k] = [...(all[k] ?? []), { on: todayIso, value: v }].slice(-52)));
  return { answers: all };
}

/** What Move up says once done, with Undo: "Moved up to slow lowers.", or "Deadlift is at 135 lb from now on." */
export function movedUpText(c: Check): string {
  const plan = moveUpPlan(c);
  if (!plan) return '';
  return c.type === 'weight' ? c.name + ' is at ' + plan.name + ' from now on.' : 'Moved up to ' + plan.name + '.';
}
