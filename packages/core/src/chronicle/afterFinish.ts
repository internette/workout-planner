// After Finish (docs/specs/chronicle.md, rules 2, 5 and 6; live-workout.md, rule 37): the writing page's words and the
// Workout sealed screen's, shared by the web app and the phone app.

import { DOWFULL, MON3 } from '../constants';
import { idOf } from '../helpers';
import type { Entry, Model } from '../types';

export const MOODS = ['Happy', 'Neutral', 'Sad', 'Mad'] as const;
export type MoodName = (typeof MOODS)[number];
export const RPE_WORDS = ['Easy', 'Steady', 'Solid', 'Hard', 'All out'];

/** "Happy · Hard effort": the mood and the effort in the words a saved entry shows them. */
export const feltLine = (mood: string | null | undefined, rpe: number | null | undefined) =>
  [mood || '', rpe ? RPE_WORDS[Math.max(1, Math.min(5, rpe)) - 1] + ' effort' : ''].filter(Boolean).join(' · ');

/** A mood or an effort is enough (rule 2); with neither, Save says what's missing. */
export const entryHint = (mood: string | null | undefined, rpe: number | null | undefined) => (!mood && !rpe ? 'Pick a mood or an effort.' : '');

/** Workout sealed's line: what was written, if something was, and what was done. "Happy · Hard effort on Upper A. 9 sets
 * in 32 min." */
export function sealedLine(o: { wrote: boolean; mood?: string | null; rpe?: number | null; name: string; line: string }) {
  const felt = o.wrote ? feltLine(o.mood, o.rpe) : '';
  return (felt ? felt + ' on ' + o.name + '. ' : o.name + '. ') + o.line;
}

/** Up next on Workout sealed: the next workout from today on that isn't done ("Get ready for Lower B", "Today · ~45
 * min"), or "Plan your next workout". `isDone` says whether a workout is done. */
export function upNext(model: Pick<Model, 'entries'>, skipId: string, todayIso: string, isDone: (av: Entry) => boolean) {
  const next = model.entries.find((x) => x.iso >= todayIso && idOf(x.av) !== skipId && x.av.s !== 'c' && !isDone(x.av));
  if (!next) return { title: 'Plan your next workout', meta: 'Nothing scheduled ahead', id: null as string | null, iso: '' };
  const [y, m, d] = next.iso.split('-').map(Number);
  const when = next.iso === todayIso ? 'Today' : DOWFULL[new Date(y, m - 1, d).getDay()].slice(0, 3) + ', ' + MON3[m - 1] + ' ' + d;
  return { title: 'Get ready for ' + next.av.name, meta: when + ' · ' + next.av.time, id: idOf(next.av), iso: next.iso };
}
