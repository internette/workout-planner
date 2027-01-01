// A change to upcoming workouts that an outside assistant sends to look over (docs/specs/assistant-plans.md, rules 49
// to 52). It's the coach's own Suggestion, so Make this change works it out and saves it exactly as for the coach.

import { plural } from '../helpers';
import type { Kind, Plan, Suggestion } from './checkIn';

/** The kinds an assistant can send: those Make this change saves. */
export const ASSISTANT_KINDS = ['heavier', 'lighter', 'more_reps', 'longer_hold', 'move_day', 'add'] as const satisfies readonly Kind[];

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null);
const int = (v: unknown, min: number, max: number) => (Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : null);

/** What the assistant sent, as a Suggestion, or what's missing, worded for it to fix. */
export function toSuggestion(raw: unknown): { suggestion: Suggestion } | { problems: string[] } {
  const a = (raw ?? {}) as Record<string, unknown>;
  const kind = ASSISTANT_KINDS.find((k) => k === a.kind);
  if (!kind) return { problems: [`kind must be one of: ${ASSISTANT_KINDS.join(', ')}.`] };
  const exercise = text(a.exercise, 60) || null;
  const workout = text(a.workout, 60) || null;
  const change = {
    weight_lb: num(a.weight_lb, 0, 1000),
    reps: int(a.reps, 1, 200),
    sets: int(a.sets, 1, 20),
    hold_seconds: int(a.hold_seconds, 5, 600),
    from_date: typeof a.from_date === 'string' && ISO.test(a.from_date) ? a.from_date : null,
    to_date: typeof a.to_date === 'string' && ISO.test(a.to_date) ? a.to_date : null,
    new_exercise: text(a.new_exercise, 60) || null,
  };
  const problems: string[] = [];
  if (kind === 'move_day') {
    if (!workout) problems.push('workout is missing: the name of the workout to move.');
    if (!change.from_date || !change.to_date) problems.push('from_date and to_date are needed (YYYY-MM-DD).');
  } else if (kind === 'add') {
    if (!workout) problems.push('workout is missing: the workout to add it to.');
    if (!change.new_exercise) problems.push('new_exercise is missing.');
  } else {
    if (!exercise) problems.push('exercise is missing.');
    if ((kind === 'heavier' || kind === 'lighter') && change.weight_lb == null) problems.push('weight_lb is missing: the new weight in pounds.');
    if (kind === 'more_reps' && change.reps == null && change.sets == null) problems.push('reps or sets is needed: the new reps a set, or sets.');
    if (kind === 'longer_hold' && change.hold_seconds == null) problems.push('hold_seconds is missing: the new seconds a set.');
  }
  if (problems.length) return { problems };
  return { suggestion: { kind, exercise, workout, text: text(a.why, 300), change } };
}

/** What the card says it does: "Squat: 40 lb → 45 lb in 6 workouts", "Leg Day: Tue, Jan 5 → Thu, Jan 7",
 * "Add Face Pull to 4 workouts". `day` writes a date with its weekday. Empty when it would do nothing. */
export function changeLine(p: Plan, day: (iso: string) => string): string {
  if (p.kind === 'exercise') return `${p.exercise}: ${p.before} → ${p.after} in ${plural(p.count, 'workout')}`;
  if (p.kind === 'move') return `${p.workout}: ${day(p.from)} → ${day(p.to)}`;
  if (p.kind === 'add') return `Add ${p.exercise.name} to ${plural(p.entryIds.length, 'workout')}`;
  return '';
}
