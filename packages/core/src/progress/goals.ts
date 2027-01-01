// Goals set before readiness (docs/specs/progress.md, Your goals, before readiness, rule 29): their shape, and the
// title a goal gives the readiness check it turns into. Goals themselves are gone; this is all the conversion needs.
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

const unit = (kind: GoalKind) => (kind === 'lift' ? 'lb' : kind === 'hold' ? 'sec' : kind === 'streak' ? 'days' : '');

/** "Lat Pulldown 70 lb", "Dead Hang 60 sec", "4 sessions a week", "30 day streak", or an own goal's name. */
export function goalTitle(g: Pick<Goal, 'kind' | 'exercise' | 'target' | 'name'>): string {
  if (g.kind === 'own') return g.name ?? '';
  if (g.kind === 'sessions') return g.target + (g.target === 1 ? ' session a week' : ' sessions a week');
  if (g.kind === 'streak') return g.target + ' day streak';
  return (g.exercise ?? '') + ' ' + g.target + ' ' + unit(g.kind);
}
