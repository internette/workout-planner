// The home screen widget during a workout (phone-app spec, rule 29; widget option B): the workout's name and time,
// the current set ("Set 2 of 3", "Lat Pulldown", "40 lb × 10") and Done set, and "Resting" with the time rest ends.
// Android draws the widget on its own, so Done set there can't run the app's rules: the app works out the sets ahead
// of time, each as Done set would leave it, and the widget steps through them. What it stepped through is read back
// by the app (widgetPresses) and done for real, with the same Done set as the workout page.
import type { Exercise, SetLog } from '../types';
import { doneSetLive, liveView, type LiveState } from '../session/live';

export interface WidgetSet {
  name: string;
  /** "Set 2 of 3". */
  label: string;
  /** "40 lb × 10", or '' for a timed set. */
  logged: string;
  /** Seconds of rest after it, 0 for none. */
  rest: number;
  /** A timed set: its countdown runs in the app, so the widget opens the app for it instead of Done set. */
  timed: boolean;
}

export interface WidgetLive {
  id: string;
  name: string;
  /** When the workout clock would have started had it never paused (ms), so the widget can say how long it's been; null while paused. */
  startedAt: number | null;
  /** While paused, how many minutes in. */
  minutes: number;
  /** The set on the card now and the ones after it, in order, as Done set leads from each to the next. */
  sets: WidgetSet[];
  /** Resting now: when it ends (ms), or null. */
  restEnds: number | null;
}

/** During a workout (its clock on, not finished): what the widget shows, or null otherwise. `max` sets ahead. */
export function widgetLive(id: string, name: string, list: Exercise[], s: LiveState, now: number, setLogReady: boolean, max = 12): WidgetLive | null {
  if (!s.clock) return null;
  const sets: WidgetSet[] = [];
  let at = s;
  for (let i = 0; i < max; i++) {
    const v = liveView({ id, list, s: at, finished: false, now });
    const card = v.setCard;
    if (!card) break;
    const timed = card.button !== 'done';
    sets.push({ name: card.name, label: card.label, logged: card.logged, rest: 0, timed });
    if (timed) break;
    const step = doneSetLive(at, id, list, card.name, now, false, setLogReady);
    if (!step) break;
    const r = step.s.rest;
    sets[sets.length - 1].rest = r ? Math.round(r.total) : 0;
    at = { ...step.s, rest: null, justDone: null };
  }
  const elapsed = s.clock.elapsed + (s.clock.runningSince ? Math.floor((now - s.clock.runningSince) / 1000) : 0);
  const rest = s.rest && !s.rest.pausedAt ? s.rest.endsAt : null;
  return {
    id,
    name,
    startedAt: s.clock.runningSince ? now - elapsed * 1000 : null,
    minutes: Math.floor(elapsed / 60),
    sets,
    restEnds: rest && rest > now ? rest : null,
  };
}

/** What the widget hands back: when Done set was pressed on it (ms, in order) since the app last gave it the sets. */
export function widgetPresses(stored: unknown, id: string): number[] {
  const p = stored as { live?: { id?: string; pressed?: unknown } | null } | null;
  if (!p || !p.live || p.live.id !== id || !Array.isArray(p.live.pressed)) return [];
  return p.live.pressed.filter((t): t is number => typeof t === 'number' && Number.isFinite(t) && t > 0);
}

/** Done set for each press on the widget, at the time it was pressed, as the workout page does it: the sets logged,
 * the rest after the last one counting from when it was pressed. Stops at a set the widget couldn't have shown. */
export function applyPresses(s: LiveState, id: string, list: Exercise[], pressed: number[], now: number, setLogReady: boolean) {
  let at = s;
  let ticks: { names: string[]; completed: boolean; log?: SetLog } | undefined;
  let done = 0;
  for (const t of pressed) {
    const card = liveView({ id, list, s: { ...at, rest: null }, finished: false, now: t }).setCard;
    if (!card || card.button !== 'done') break;
    const step = doneSetLive({ ...at, rest: null }, id, list, card.name, t, false, setLogReady);
    if (!step) break;
    at = step.s;
    if (step.ticks) ticks = step.ticks;
    done++;
  }
  // A rest that has run out by now is over.
  if (at.rest && at.rest.endsAt <= now) at = { ...at, rest: null };
  return { s: at, ticks: done ? ticks : undefined, done };
}
