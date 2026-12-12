// Goals on Progress (docs/specs/progress.md, Your goals): what each says, how close it is, when it's reached, and
// what a new one may aim for. Pure: the card passes in the goals and where you are now.

export type GoalKind = 'lift' | 'hold' | 'sessions' | 'streak';

export interface Goal {
  id: string;
  kind: GoalKind;
  /** The lift or hold, for those kinds. */
  exercise?: string;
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

/** "Lat Pulldown 70 lb", "Dead Hang 60 sec", "4 sessions a week", "30 day streak". */
export function goalTitle(g: Pick<Goal, 'kind' | 'exercise' | 'target'>): string {
  if (g.kind === 'sessions') return g.target + (g.target === 1 ? ' session a week' : ' sessions a week');
  if (g.kind === 'streak') return g.target + ' day streak';
  return (g.exercise ?? '') + ' ' + g.target + ' ' + unit(g.kind);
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
  pct: number;
  reached: boolean;
  /** Reached now, and not yet saved as reached: save today as its day. */
  newlyReached: boolean;
}

/** How a goal reads on the card. Sessions a week is never reached for good: it starts again each Sunday. */
export function goalView(g: Goal, f: GoalFacts): GoalView {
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
    pct: reached ? 100 : g.target > 0 ? Math.min(100, Math.round((now / g.target) * 100)) : 0,
    reached,
    newlyReached: reached && !g.reachedOn,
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
