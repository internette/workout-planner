// Readiness on Progress (docs/specs/progress.md, Readiness, rules 19 to 25, and Your goals, before readiness, rule 29):
// which signs of a check are met, what each says, whether the check is Ready, Almost, Not yet, On track or Behind,
// where a new skill check starts, and which quick checks the weekend asks. Pure: pass in the workouts done.
import type { SessionKind } from '@/frontend/shared/trainingStory';
import { skillById, type Sign, type SkillId, type SkillStep } from '@/frontend/shared/skills';
import { goalTitle, shortDate, weekendOf, type Goal } from './goals';

/** One exercise in a finished workout: its sets as done (a ticked exercise without logged sets brings its planned
 * sets), and a timed exercise's planned time a set. */
export interface DoneExercise {
  sets: { w: number | null; r: number | null }[];
  seconds: number | null;
}

/** A finished workout. Exercise names are without their side ("Lunge", not "Lunge · Left"). */
export interface DoneWorkout {
  iso: string;
  kind: SessionKind;
  areas: string[];
  exercises: Record<string, DoneExercise>;
}

export interface ReadinessFacts {
  today: string;
  workouts: DoneWorkout[];
  streak: number;
}

export interface Answer {
  on: string;
  value: number;
}

export type CheckType = 'skill' | 'weight' | 'event' | 'own';

export interface Check {
  id: string;
  type: CheckType;
  /** An event's or own check's name; a weight check's exercise. */
  name: string;
  skill?: SkillId;
  /** The step you're on (from 0). */
  step?: number;
  /** YYYY-MM-DD: when that step began. */
  stepSince?: string;
  /** A weight check: the weight wanted (lb), the step below it (lb), and the usual reps. */
  target?: number;
  weightStep?: number;
  reps?: number;
  /** An event's date. */
  date?: string;
  /** An event's or own check's signs. */
  signs?: Sign[];
  /** Quick-check answers, by sign id. */
  answers?: Record<string, Answer[]>;
  /** The Saturday of the last weekend its quick checks were answered or skipped. */
  askedFor?: string;
  setOn: string;
  /** The first day it was seen ready (for its current step). */
  readyOn?: string;
  /** The day its last step or weight was reached. */
  reachedOn?: string;
  /** Not today (or Not yet on the Finish sheet): Move up is next offered on a workout after this day. */
  askAfter?: string;
  /** A Trial waiting on the calendar (rule 27): its session and day. */
  trial?: { entryId: string; iso: string };
  /** The day of the last Trial finished. */
  lastTrial?: string;
  /** Signs passed in a Trial, by sign id, with the day (rule 28). */
  passes?: Record<string, string>;
}

export const MAX_CHECKS = 6;
const WINDOW = 14;

const dayNo = (iso: string) => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000);
/** The Sunday a day's week starts on, as a day number. */
const sundayOf = (iso: string) => {
  const n = dayNo(iso);
  return n - new Date(n * 86_400_000).getUTCDay();
};
const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times');

// ---- What a sign says ----

/** "Scapular Pull-Up 3 × 8", "Dead Hang 3 × 30 sec", "Lat Pulldown 65 lb × 8". */
export function doseText(d: { exercise: string; sets: number; reps?: number; seconds?: number; weight?: number }): string {
  if (d.seconds) return d.exercise + ' ' + d.sets + ' × ' + d.seconds + ' sec';
  if (d.weight) return d.exercise + ' ' + (d.sets > 1 ? d.sets + ' × ' + d.reps + ' at ' + d.weight + ' lb' : d.weight + ' lb × ' + d.reps);
  return d.exercise + ' ' + d.sets + ' × ' + (d.reps ?? 1);
}

/** What a sign asks for, as listed on a check. `stepName` names a time sign's step. */
export function signTitle(s: Sign, stepName?: string): string {
  switch (s.kind) {
    case 'did':
      return doseText(s) + ', twice in 2 weeks';
    case 'often':
      return s.label + ' ' + times(s.perWeek) + ' a week for ' + s.weeks + (s.weeks === 1 ? ' week' : ' weeks');
    case 'streak':
      return 'A ' + s.days + ' day streak';
    case 'time':
      return s.weeks + (s.weeks === 1 ? ' week' : ' weeks') + ' on ' + (stepName ? lc(stepName) : 'this step');
    case 'check':
      return s.title;
  }
}

export const signFrom = (s: Sign): 'From your logs' | 'Time' | 'Quick check' =>
  s.kind === 'time' ? 'Time' : s.kind === 'check' ? 'Quick check' : 'From your logs';

export interface SignView {
  id: string;
  title: string;
  from: 'From your logs' | 'Time' | 'Quick check';
  met: boolean;
  /** Where you are: "Dec 11 and Dec 16", "Once so far (Dec 11)", "Best 22 sec (Dec 16). 8 sec to go.", "3 of 4 weeks". */
  where: string;
  /** How-often and time signs: the weeks still needed (for On track). */
  weeksNeeded?: number;
}

/** Whether a workout met a workout target, and how far it got: the most reps (or seconds) in a set at the weight,
 * and how many sets reached the target. */
function tryDose(
  ex: DoneExercise | undefined,
  d: { sets: number; reps?: number; seconds?: number; weight?: number },
): { ok: boolean; best: number; setsAt: number; topW: number } | null {
  if (!ex) return null;
  if (d.seconds) {
    const sec = ex.seconds ?? 0;
    const n = sec >= d.seconds ? ex.sets.length : 0;
    return { ok: sec > 0 && n >= d.sets, best: sec, setsAt: n, topW: 0 };
  }
  const heavy = ex.sets.filter((x) => !d.weight || (x.w ?? 0) >= d.weight);
  const best = Math.max(0, ...heavy.map((x) => x.r ?? 0));
  const setsAt = heavy.filter((x) => (x.r ?? 0) >= (d.reps ?? 1)).length;
  const topW = Math.max(0, ...ex.sets.filter((x) => (x.r ?? 0) >= (d.reps ?? 1)).map((x) => x.w ?? 0));
  return { ok: setsAt >= d.sets, best, setsAt, topW };
}

function didView(s: Extract<Sign, { kind: 'did' }>, f: ReadinessFacts, passed?: string): SignView {
  const base = { id: s.id, title: signTitle(s), from: signFrom(s) };
  // Passed in a Trial: counts as the two workouts, for two weeks from that day (rule 28).
  if (passed && dayNo(passed) <= dayNo(f.today) && dayNo(f.today) - dayNo(passed) < WINDOW) return { ...base, met: true, where: 'Passed in your Trial (' + shortDate(passed) + ')' };
  const from = dayNo(f.today) - (WINDOW - 1);
  const recent = f.workouts
    .filter((w) => dayNo(w.iso) >= from && dayNo(w.iso) <= dayNo(f.today))
    .sort((a, b) => a.iso.localeCompare(b.iso))
    .map((w) => ({ iso: w.iso, t: tryDose(w.exercises[s.exercise], s) }))
    .filter((x) => x.t);
  const hits = recent.filter((x) => x.t!.ok);
  if (hits.length >= 2) return { ...base, met: true, where: shortDate(hits[hits.length - 2].iso) + ' and ' + shortDate(hits[hits.length - 1].iso) };
  if (hits.length === 1) return { ...base, met: false, where: 'Once so far (' + shortDate(hits[0].iso) + ')' };
  if (!recent.length) {
    const ever = f.workouts.some((w) => w.exercises[s.exercise]);
    return { ...base, met: false, where: ever ? 'Not in the last 2 weeks' : 'Not done yet' };
  }
  // The best try in the window, the latest when tied.
  const best = recent.reduce((a, b) => (b.t!.setsAt > a.t!.setsAt || (b.t!.setsAt === a.t!.setsAt && b.t!.best >= a.t!.best) ? b : a));
  const on = ' (' + shortDate(best.iso) + ')';
  if (s.seconds) return { ...base, met: false, where: 'Best ' + best.t!.best + ' sec' + on + '. ' + Math.max(0, s.seconds - best.t!.best) + ' sec to go.' };
  if (s.weight && best.t!.best < (s.reps ?? 1)) {
    const w = best.t!.topW;
    return { ...base, met: false, where: w > 0 ? 'Best ' + w + ' lb × ' + s.reps + on : 'Best ' + best.t!.best + ' reps' + on };
  }
  if (best.t!.setsAt > 0) return { ...base, met: false, where: best.t!.setsAt + ' of ' + s.sets + ' sets at ' + (s.reps ?? 1) + on };
  return { ...base, met: false, where: 'Best ' + best.t!.best + (best.t!.best === 1 ? ' rep' : ' reps') + on + '. ' + ((s.reps ?? 1) - best.t!.best) + ' to go.' };
}

/** Workouts in a week (by its Sunday) that match a how-often sign. */
function oftenIn(s: Extract<Sign, { kind: 'often' }>, f: ReadinessFacts, sunday: number): number {
  return f.workouts.filter((w) => {
    const n = dayNo(w.iso);
    if (n < sunday || n > sunday + 6 || n > dayNo(f.today)) return false;
    return (s.kinds && s.kinds.includes(w.kind)) || (s.areas && s.areas.some((a) => w.areas.includes(a)));
  }).length;
}

function oftenView(s: Extract<Sign, { kind: 'often' }>, f: ReadinessFacts): SignView {
  const base = { id: s.id, title: signTitle(s), from: signFrom(s) };
  const thisWeek = sundayOf(f.today);
  // Weeks in a row ending last week, or this week once it has reached it.
  let run = 0;
  let wk = oftenIn(s, f, thisWeek) >= s.perWeek ? thisWeek : thisWeek - 7;
  while (oftenIn(s, f, wk) >= s.perWeek && run < 520) {
    run++;
    wk -= 7;
  }
  const met = run >= s.weeks;
  const lastWeek = oftenIn(s, f, thisWeek - 7);
  const where = met
    ? s.weeks + ' of ' + s.weeks + ' weeks'
    : run > 0
      ? run + ' of ' + s.weeks + ' weeks'
      : lastWeek > 0
        ? times(lastWeek).replace(/^./, (c) => c.toUpperCase()) + ' a week now'
        : 'Not yet';
  return { ...base, met, where, weeksNeeded: Math.max(0, s.weeks - run) };
}

function timeView(s: Extract<Sign, { kind: 'time' }>, since: string | undefined, f: ReadinessFacts, stepName?: string): SignView {
  const base = { id: s.id, title: signTitle(s, stepName), from: signFrom(s) };
  const start = since ?? f.today;
  const daysLeft = dayNo(start) + s.weeks * 7 - dayNo(f.today);
  if (daysLeft <= 0) return { ...base, met: true, where: 'Since ' + shortDate(start), weeksNeeded: 0 };
  const w = Math.ceil(daysLeft / 7);
  return { ...base, met: false, where: w + (w === 1 ? ' more week' : ' more weeks'), weeksNeeded: w };
}

/** The latest answer to a quick check, or null. */
export const lastAnswer = (c: Pick<Check, 'answers'>, id: string): Answer | null => {
  const a = c.answers?.[id];
  return a?.length ? a[a.length - 1] : null;
};

const checkMet = (s: Extract<Sign, { kind: 'check' }>, v: number) => (s.lower ? v <= s.target : v >= s.target);

function quickView(s: Extract<Sign, { kind: 'check' }>, c: Check): SignView {
  const base = { id: s.id, title: signTitle(s), from: signFrom(s) };
  const last = lastAnswer(c, s.id);
  if (!last) return { ...base, met: false, where: 'Not asked yet' };
  return { ...base, met: checkMet(s, last.value), where: 'Last: ' + last.value + ' ' + s.unit + ' (' + shortDate(last.on) + ')' };
}

/** Where you are on one sign of a check. */
export function signView(s: Sign, c: Check, f: ReadinessFacts, stepName?: string): SignView {
  switch (s.kind) {
    case 'did':
      return didView(s, f, c.passes?.[s.id]);
    case 'often':
      return oftenView(s, f);
    case 'streak':
      return { id: s.id, title: signTitle(s), from: signFrom(s), met: f.streak >= s.days, where: f.streak + ' of ' + s.days + ' days' };
    case 'time':
      return timeView(s, c.stepSince ?? c.setOn, f, stepName);
    case 'check':
      return quickView(s, c);
  }
}

// ---- A check ----

/** A weight check's one sign: the step below it, for the usual reps, twice in two weeks. */
export const weightSign = (c: Pick<Check, 'name' | 'target' | 'weightStep' | 'reps'>): Sign => ({
  kind: 'did',
  id: 'weight',
  exercise: c.name,
  sets: 1,
  reps: c.reps ?? 8,
  weight: (c.target ?? 0) - (c.weightStep ?? 5),
});

/** The step a skill check is on, and the one after it (none on the last step). */
export function stepsOf(c: Check): { step: SkillStep; next: SkillStep | null; index: number; count: number } | null {
  const skill = c.type === 'skill' ? skillById(c.skill) : undefined;
  if (!skill) return null;
  const index = Math.max(0, Math.min(skill.steps.length - 1, c.step ?? 0));
  return { step: skill.steps[index], next: skill.steps[index + 1] ?? null, index, count: skill.steps.length };
}

/** The signs a check is judged by. */
export function signsOf(c: Check): Sign[] {
  if (c.type === 'skill') return stepsOf(c)?.step.signs ?? [];
  if (c.type === 'weight') return [weightSign(c)];
  return c.signs ?? [];
}

/** "Pull-up: slow lowers" (the step you're getting ready for), "Pull-up" on the last step, "Lat Pulldown 70 lb". */
export function checkTitle(c: Check): string {
  if (c.type === 'skill') {
    const s = stepsOf(c);
    const name = skillById(c.skill)?.name ?? c.name;
    return s?.next ? name + ': ' + lc(s.next.name) : name;
  }
  if (c.type === 'weight') return c.name + ' ' + (c.target ?? 0) + ' lb';
  return c.name;
}

export type Pill = 'ready' | 'almost' | 'not' | 'reached' | 'on-track' | 'behind' | 'passed';

export interface CheckView {
  id: string;
  title: string;
  pill: Pill;
  /** "Reached Dec 9", "On track", "Ready"… as the pill reads. */
  pillText: string;
  /** What's next or what's left. */
  line: string;
  /** A dated check's "Jan 10 · 3 weeks to go", or ''. */
  when: string;
  met: number;
  total: number;
  signs: SignView[];
  ready: boolean;
  /** Ready now and not yet saved as ready: save today. */
  newlyReady: boolean;
}

const PILL_TEXT: Record<Exclude<Pill, 'reached'>, string> = {
  ready: 'Ready',
  almost: 'Almost',
  not: 'Not yet',
  'on-track': 'On track',
  behind: 'Behind',
  passed: 'Date passed',
};

/** "3 weeks to go", "6 days to go", "Tomorrow", "Today", or "has passed". */
function toGo(date: string, today: string): string {
  const d = dayNo(date) - dayNo(today);
  if (d < 0) return 'has passed';
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d < 7) return d + ' days to go';
  const w = Math.floor(d / 7);
  return w + (w === 1 ? ' week to go' : ' weeks to go');
}

/** How a check reads on Progress (rules 19 to 21 and 24). */
export function checkView(c: Check, f: ReadinessFacts): CheckView {
  const steps = stepsOf(c);
  const signs = signsOf(c).map((s) => signView(s, c, f, steps?.step.name));
  const met = signs.filter((s) => s.met).length;
  const total = signs.length;
  const allMet = total > 0 && met === total;
  const lastStep = c.type === 'skill' && !!steps && !steps.next;
  const reached = !!c.reachedOn || (lastStep && allMet);
  const base = { id: c.id, title: checkTitle(c), met, total, signs };
  const when = c.date ? shortDate(c.date) + (dayNo(c.date) < dayNo(f.today) ? ' has passed' : ' · ' + toGo(c.date, f.today)) : '';
  if (reached) {
    const on = c.reachedOn ?? f.today;
    return { ...base, pill: 'reached', pillText: 'Reached ' + shortDate(on), line: 'Reached ' + shortDate(on) + '. Well done!', when, ready: true, newlyReady: !c.reachedOn };
  }
  const left = signs.filter((s) => !s.met);
  if (allMet) {
    const line = steps?.next ? 'Every sign is met. You’re ready for ' + lc(steps.next.name) + '!' : 'Every sign is met. You’re ready!';
    return { ...base, pill: 'ready', pillText: 'Ready', line, when, ready: true, newlyReady: !c.readyOn };
  }
  let pill: Pill = total >= 2 && left.length === 1 ? 'almost' : 'not';
  let line = left.length === 1 ? 'One sign to go: ' + left[0].title + '.' : met + ' of ' + total + ' signs met.';
  if (c.date) {
    if (dayNo(c.date) < dayNo(f.today)) pill = 'passed';
    else {
      const weeksLeft = Math.floor((dayNo(c.date) - dayNo(f.today)) / 7);
      const late = left.find((s) => (s.weeksNeeded ?? 0) > weeksLeft);
      pill = late ? 'behind' : 'on-track';
      const often = signsOf(c).find((s) => s.kind === 'often' && left.some((l) => l.id === s.id)) as Extract<Sign, { kind: 'often' }> | undefined;
      if (often?.noun) {
        const thisPace = oftenIn(often, f, sundayOf(f.today) - 7);
        const gap = Math.max(1, often.perWeek - thisPace);
        line = (pill === 'on-track' ? 'On track if you add ' : 'Add ') + (gap === 1 ? 'one ' + often.noun : gap + ' ' + often.noun + 's') + ' a week.';
      } else if (late) line = 'Still to go: ' + late.title + '.';
    }
  }
  return { ...base, pill, pillText: PILL_TEXT[pill as Exclude<Pill, 'reached'>], line, when, ready: false, newlyReady: false };
}

// ---- Starting a check ----

/** The step a new skill check starts on (rule 22): the first whose signs (other than time) your logs don't already
 * meet. Quick checks aren't answered yet, so a step with one stops there. */
export function startingStep(skill: SkillId, f: ReadinessFacts): number {
  const sk = skillById(skill);
  if (!sk) return 0;
  const probe: Check = { id: '', type: 'skill', name: sk.name, skill, setOn: f.today };
  for (let i = 0; i < sk.steps.length; i++) {
    const signs = sk.steps[i].signs.filter((s) => s.kind !== 'time');
    if (!signs.every((s) => signView(s, { ...probe, step: i }, f).met)) return i;
  }
  return sk.steps.length - 1;
}

/** The reps logged most for an exercise (8 when none), for a heavier-weight check. */
export function usualReps(exercise: string, f: Pick<ReadinessFacts, 'workouts'>): number {
  const count = new Map<number, number>();
  f.workouts.forEach((w) => w.exercises[exercise]?.sets.forEach((x) => x.r && x.w && count.set(x.r, (count.get(x.r) || 0) + 1)));
  let best = 8;
  let n = 0;
  count.forEach((c, r) => {
    if (c > n || (c === n && r > best)) {
      best = r;
      n = c;
    }
  });
  return best;
}

/** Why a heavier-weight target won't do, or null. */
export function weightProblem(target: number, best: number): string | null {
  if (!Number.isFinite(target) || target <= 0) return 'Enter a weight.';
  if (target <= best) return 'Pick a weight above your best, ' + best + ' lb.';
  return null;
}

// ---- The weekend's quick checks (rule 25) ----

export interface QuickAsk {
  check: Check;
  sign: Extract<Sign, { kind: 'check' }>;
  question: string;
  /** "Last time: 50 sec (Dec 7). Ready at 90 sec." */
  last: string;
}

/** The quick checks to ask today: on a weekend, for checks not yet asked this weekend and added before it, not
 * reached, and only their signs not met yet and not answered this weekend (a check with two is asked one at a time). */
export function quickChecksDue(checks: Check[], f: ReadinessFacts): QuickAsk[] {
  const sat = weekendOf(f.today);
  if (!sat) return [];
  const out: QuickAsk[] = [];
  checks.forEach((c) => {
    if (c.askedFor === sat || c.setOn >= sat || c.reachedOn) return;
    if (c.date && dayNo(c.date) < dayNo(f.today)) return;
    signsOf(c).forEach((s) => {
      if (s.kind !== 'check') return;
      const last = lastAnswer(c, s.id);
      if (last && (checkMet(s, last.value) || last.on >= sat)) return;
      const ready = 'Ready at ' + s.target + ' ' + s.unit + '.';
      out.push({ check: c, sign: s, question: s.question, last: last ? 'Last time: ' + last.value + ' ' + s.unit + ' (' + shortDate(last.on) + '). ' + ready : ready });
    });
  });
  return out;
}

// ---- Goals turned into checks (rule 29) ----

/** A goal set before readiness, as a check. The check keeps the goal's id-free fields; the caller saves it. */
export function checkFromGoal(g: Goal, today: string): Omit<Check, 'id'> {
  const setOn = g.setOn ?? today;
  const reached = g.reachedOn ? { reachedOn: g.reachedOn } : {};
  const by = g.by ? { date: g.by } : {};
  switch (g.kind) {
    case 'lift':
      return { type: 'weight', name: g.exercise ?? '', target: g.target, weightStep: 5, reps: 8, setOn, ...reached, ...by };
    case 'hold':
      return {
        type: 'own',
        name: goalTitle(g),
        signs: [{ kind: 'did', id: 'hold', exercise: g.exercise ?? '', sets: 3, seconds: g.target }],
        setOn,
        ...reached,
        ...by,
      };
    case 'sessions':
      return {
        type: 'own',
        name: goalTitle(g),
        signs: [{ kind: 'often', id: 'often', label: 'Workouts', perWeek: g.target, weeks: 4, kinds: ['lift', 'climb', 'stretch', 'yoga', 'run', 'ride'] }],
        setOn,
        ...by,
      };
    case 'streak':
      return { type: 'own', name: goalTitle(g), signs: [{ kind: 'streak', id: 'streak', days: g.target }], setOn, ...reached, ...by };
    case 'own': {
      const steps = g.measure === 'steps';
      const lower = !steps && g.target < (g.start ?? 0);
      const unit = steps ? 'steps' : g.unit ?? '';
      const answers = g.checks?.length ? { answers: { own: g.checks.map((x) => ({ on: x.on, value: x.value })) } } : {};
      return {
        type: 'own',
        name: g.name ?? '',
        signs: [
          {
            kind: 'check',
            id: 'own',
            title: steps ? 'All ' + g.target + ' steps' : (g.name ?? '') + ' at ' + g.target + (unit ? ' ' + unit : ''),
            question: steps ? (g.name ?? '') + ': how many steps are done? (' + (g.steps ?? []).join(', ') + ')' : (g.name ?? '') + ': how close are you?',
            unit,
            target: g.target,
            ...(lower ? { lower: true } : {}),
          },
        ],
        setOn,
        ...answers,
        ...(g.askedFor ? { askedFor: g.askedFor } : {}),
        ...reached,
        ...by,
      };
    }
  }
}

// ---- Opening a check (rule 21) and the week in review (rule 23) ----

const DAY3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const listed = (xs: string[]) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]);

/** "Wed and Fri" for days in the next week, "Dec 29" past it; the first three. */
export function daysText(isos: string[], today: string): string {
  return listed(
    Array.from(new Set(isos))
      .sort()
      .slice(0, 3)
      .map((iso) => (dayNo(iso) - dayNo(today) < 7 ? DAY3[new Date(dayNo(iso) * 86_400_000).getUTCDay()] : shortDate(iso))),
  );
}

/**
 * To get there: for each sign still left, what does it. A workout target names the planned workouts that hold its
 * exercise ("Hollow Body Hold is on Wed and Fri."), or says to add it; time and quick checks say they come on their own.
 * `plannedDays` gives the planned days (today on) holding an exercise.
 */
export function toGetThere(c: Check, v: CheckView, plannedDays: (exercise: string) => string[], today: string): string[] {
  const left = signsOf(c).filter((s) => v.signs.some((x) => x.id === s.id && !x.met));
  return left.map((s) => {
    switch (s.kind) {
      case 'did': {
        const days = plannedDays(s.exercise);
        return days.length ? s.exercise + ' is on ' + daysText(days, today) + '.' : 'Add ' + s.exercise + ' to a workout to start on it.';
      }
      case 'often':
        return 'Keep ' + lc(s.label) + ' on your plan ' + times(s.perWeek) + ' a week.';
      case 'streak':
        return 'Finish what’s planned each day to keep your streak growing.';
      case 'time': {
        const w = v.signs.find((x) => x.id === s.id)?.weeksNeeded ?? s.weeks;
        return 'Time does this one: ' + w + (w === 1 ? ' more week.' : ' more weeks.');
      }
      case 'check':
        return 'Asked in your weekend check-in: ' + lc(s.title) + '.';
    }
  });
}

/** What changes when you move up: "Scapular Pull-Up 3 × 5 → Negative Pull-Up 3 × 3". Empty on the last step. */
export function moveUpLine(c: Check): string {
  const s = stepsOf(c);
  if (!s?.next) return '';
  return s.step.work.map(doseText).join(', ') + ' → ' + s.next.work.map(doseText).join(', ');
}

/** A skill's steps, done ones met, the one you're on started (or met once reached). */
export function stepMarks(c: Check, reached: boolean): { name: string; state: 'met' | 'part' | 'open' }[] {
  const s = stepsOf(c);
  const skill = skillById(c.skill);
  if (!s || !skill) return [];
  return skill.steps.map((x, i) => ({ name: x.name, state: i < s.index || (reached && i === s.index) ? 'met' : i === s.index ? 'part' : 'open' }));
}

/** Checks that turned Ready or were reached between two days (YYYY-MM-DD, both counted), by name. */
export function readyIn(checks: Check[], start: string, end: string): string[] {
  const within = (d?: string) => !!d && d >= start && d <= end;
  return checks.filter((c) => within(c.readyOn) || within(c.reachedOn)).map(checkTitle);
}
