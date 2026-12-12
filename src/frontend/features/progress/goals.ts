// Goals on Progress (docs/specs/progress.md, Your goals): what each says, how close it is, when it's reached, and
// what a new one may aim for. Pure: the card passes in the goals and where you are now.

export type GoalKind = 'lift' | 'hold' | 'sessions' | 'streak' | 'own';

/** One answer to the weekend check-in: the number, or how many steps are done. */
export interface GoalCheck {
  on: string;
  value: number;
}

export interface Goal {
  id: string;
  kind: GoalKind;
  /** The lift or hold, for those kinds. */
  exercise?: string;
  /** An own goal's name. */
  name?: string;
  /** An own goal: a number you measure yourself, or steps you set. */
  measure?: 'number' | 'steps';
  /** An own number's unit ("cm"), where it started, and its answers to the weekend check-in. */
  unit?: string;
  start?: number;
  checks?: GoalCheck[];
  /** An own goal's steps, in order. */
  steps?: string[];
  /** The Saturday (YYYY-MM-DD) of the last weekend its check-in was answered or skipped. */
  askedFor?: string;
  /** YYYY-MM-DD, the day it was set. */
  setOn?: string;
  /** What it aims for. An own number: its Done at; own steps: how many steps. */
  target: number;
  /** YYYY-MM-DD, when one was set. */
  by?: string;
  /** YYYY-MM-DD: the first day Progress saw it reached. */
  reachedOn?: string;
}

/** Where you are now: your best lifts (lb) and longest holds (sec) by exercise, this week's sessions done, the streak. */
export interface GoalFacts {
  lifts: Record<string, number>;
  holds: Record<string, number>;
  weekDone: number;
  streak: number;
}

export const MAX_GOALS = 6;

const MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Dec 9" from "2026-12-09". */
export const shortDate = (iso: string) => MON3[Number(iso.slice(5, 7)) - 1] + ' ' + Number(iso.slice(8, 10));

const unit = (kind: GoalKind) => (kind === 'lift' ? 'lb' : kind === 'hold' ? 'sec' : kind === 'streak' ? 'days' : '');

/** "Lat Pulldown 70 lb", "Dead Hang 60 sec", "4 sessions a week", "30 day streak", or an own goal's name. */
export function goalTitle(g: Pick<Goal, 'kind' | 'exercise' | 'target' | 'name'>): string {
  if (g.kind === 'own') return g.name ?? '';
  if (g.kind === 'sessions') return g.target + (g.target === 1 ? ' session a week' : ' sessions a week');
  if (g.kind === 'streak') return g.target + ' day streak';
  return (g.exercise ?? '') + ' ' + g.target + ' ' + unit(g.kind);
}

/** An own goal's latest answer: where it started, before any. */
export const ownNow = (g: Pick<Goal, 'checks' | 'start' | 'measure'>): number =>
  g.checks?.length ? g.checks[g.checks.length - 1].value : g.measure === 'steps' ? 0 : g.start ?? 0;

/** An own goal is reached at its Done at (either way) or its last step. */
function ownReached(g: Goal): boolean {
  const now = ownNow(g);
  if (g.measure === 'steps') return now >= g.target;
  const start = g.start ?? 0;
  return g.target < start ? now <= g.target : now >= g.target;
}

/** Where you are now for a goal of this kind: 0 for an exercise not done yet. */
export function goalNow(kind: GoalKind, exercise: string | undefined, f: GoalFacts): number {
  if (kind === 'lift') return (exercise && f.lifts[exercise]) || 0;
  if (kind === 'hold') return (exercise && f.holds[exercise]) || 0;
  if (kind === 'sessions') return f.weekDone;
  return f.streak;
}

export interface GoalView {
  id: string;
  title: string;
  /** "60 of 70 lb", "3 of 4 this week", "12 of 30 days"; "Reached Dec 9" once reached. */
  line: string;
  /** "By Jan 31", or '' with no date. */
  by: string;
  /** An own goal's second line: "Started at 30 cm on Nov 2", "Next: Hips square"; '' for the rest. */
  sub: string;
  pct: number;
  reached: boolean;
  /** Reached now, and not yet saved as reached: save today as its day. */
  newlyReached: boolean;
}

/** How a goal reads on the card. Sessions a week is never reached for good: it starts again each Sunday. */
export function goalView(g: Goal, f: GoalFacts): GoalView {
  if (g.kind === 'own') return ownView(g);
  const now = goalNow(g.kind, g.exercise, f);
  const lasting = g.kind !== 'sessions';
  const reached = lasting && (!!g.reachedOn || now >= g.target);
  const line =
    reached && g.reachedOn
      ? 'Reached ' + shortDate(g.reachedOn)
      : g.kind === 'sessions'
        ? Math.min(now, g.target) + ' of ' + g.target + ' this week'
        : (reached ? g.target : now) + ' of ' + g.target + ' ' + unit(g.kind);
  return {
    id: g.id,
    title: goalTitle(g),
    line,
    by: g.by ? 'By ' + shortDate(g.by) : '',
    sub: '',
    pct: reached ? 100 : g.target > 0 ? Math.min(100, Math.round((now / g.target) * 100)) : 0,
    reached,
    newlyReached: reached && !g.reachedOn,
  };
}

function ownView(g: Goal): GoalView {
  const now = ownNow(g);
  const reached = !!g.reachedOn || ownReached(g);
  const by = g.by ? 'By ' + shortDate(g.by) : '';
  const base = { id: g.id, title: goalTitle(g), by, reached, newlyReached: reached && !g.reachedOn };
  const reachedLine = g.reachedOn ? 'Reached ' + shortDate(g.reachedOn) : '';
  if (g.measure === 'steps') {
    const steps = g.steps ?? [];
    const done = Math.min(now, steps.length);
    return {
      ...base,
      line: reachedLine || done + ' of ' + steps.length + ' steps',
      sub: reached ? '' : 'Next: ' + steps[done],
      pct: steps.length ? Math.round((done / steps.length) * 100) : 0,
    };
  }
  const start = g.start ?? 0;
  const unitText = g.unit ? ' ' + g.unit : '';
  const span = Math.abs(start - g.target);
  const gone = g.target < start ? start - now : now - start;
  return {
    ...base,
    line: reachedLine || (reached ? 'Reached' : Math.abs(g.target - now) + unitText + ' to go'),
    sub: 'Started at ' + start + unitText + (g.setOn ? ' on ' + shortDate(g.setOn) : ''),
    pct: reached ? 100 : span ? Math.max(0, Math.min(100, Math.round((gone / span) * 100))) : 0,
  };
}

/** Why an own goal won't do, or null when it will. */
export function ownProblem(o: { name: string; measure: 'number' | 'steps'; start?: number; target?: number; steps?: string[] }): string | null {
  if (!o.name.trim()) return 'Give your goal a name.';
  if (o.measure === 'steps') {
    const steps = (o.steps ?? []).filter((x) => x.trim());
    if (steps.length < 2) return 'Add at least two steps.';
    if (steps.length > 5) return 'Up to five steps.';
    return null;
  }
  if (o.start == null || !Number.isFinite(o.start) || o.target == null || !Number.isFinite(o.target)) return 'Enter where you are now and where it’s done.';
  if (o.start === o.target) return 'Done at has to differ from where you are now.';
  return null;
}

/** The Saturday (YYYY-MM-DD) of the weekend today is in, or null on a weekday. */
export function weekendOf(todayIso: string): string | null {
  const d = new Date(todayIso + 'T00:00:00Z');
  const wd = d.getUTCDay();
  if (wd !== 6 && wd !== 0) return null;
  if (wd === 0) d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** The own goals the weekend check-in asks about today: not reached, not answered or skipped this weekend, and set
 * before it. None on a weekday. */
export function checkInsDue(goals: Goal[], todayIso: string): Goal[] {
  const sat = weekendOf(todayIso);
  if (!sat) return [];
  return goals.filter((g) => g.kind === 'own' && !g.reachedOn && !ownReached(g) && g.askedFor !== sat && (!g.setOn || g.setOn < sat));
}

/** What the check-in says: "Front splits: how close are you?" and "Last time: 15 cm (Nov 29)". */
export function checkInWords(g: Goal): { question: string; last: string } {
  const question = goalTitle(g) + ': how close are you?';
  const last = g.checks?.length ? g.checks[g.checks.length - 1] : null;
  if (g.measure === 'steps') {
    const steps = g.steps ?? [];
    return { question, last: last && last.value > 0 ? 'Last time: ' + steps[last.value - 1] + ' (' + shortDate(last.on) + ')' : 'No steps done yet' };
  }
  const unitText = g.unit ? ' ' + g.unit : '';
  return {
    question,
    last: last
      ? 'Last time: ' + last.value + unitText + ' (' + shortDate(last.on) + ')'
      : 'Started at ' + (g.start ?? 0) + unitText + (g.setOn ? ' (' + shortDate(g.setOn) + ')' : ''),
  };
}

/** Why a target won't do, or null when it will. */
export function targetProblem(kind: GoalKind, target: number, now: number): string | null {
  if (!Number.isFinite(target) || target <= 0) return 'Enter a number.';
  if (kind === 'sessions') return target >= 1 && target <= 7 && Number.isInteger(target) ? null : 'Pick 1 to 7 sessions a week.';
  if (target <= now) return 'Pick a target above ' + now + ' ' + unit(kind) + '.';
  return null;
}

/** "Your best now is 45 sec", "This week: 3 done", "Your streak now is 12 days". */
export function nowLine(kind: GoalKind, now: number): string {
  if (kind === 'sessions') return 'This week: ' + now + ' done';
  if (kind === 'streak') return 'Your streak now is ' + now + (now === 1 ? ' day' : ' days');
  return 'Your best now is ' + now + ' ' + unit(kind);
}

/** The goals reached between two days (YYYY-MM-DD, both counted), by title, for the week in review. */
export function reachedIn(goals: Goal[], start: string, end: string): string[] {
  return goals.filter((g) => g.reachedOn && g.reachedOn >= start && g.reachedOn <= end).map(goalTitle);
}
