// How long a lift is, as its editor works it out (docs/specs/workout-editor.md, rule 15).
import { estimateMinutes } from '@/frontend/data/planner/convert';

type Ex = { id?: string; name: string; sets?: string; rest?: string };

const setsOf = (e: Ex) => parseInt(String(e.sets || ''), 10) || 0;
const restOf = (e: Ex) => parseInt(String(e.rest || ''), 10) || 60;

/** The minutes more or fewer sets add: each set about 40 seconds of work plus its rest. Each exercise is matched by its
 * row, so one renamed in the editor (labeled Left) is still itself. */
export const setChangeMinutes = (before: Ex[], now: Ex[]) =>
  before.reduce((sum, orig) => {
    const e = now.find((x) => (orig.id && x.id === orig.id) || x.name === orig.name);
    return e ? sum + ((setsOf(e) - setsOf(orig)) * (restOf(e) + 40)) / 60 : sum;
  }, 0);

/**
 * A lift's length after an edit. It follows its exercises: about ten minutes each added or taken out, and the sets'
 * change, so a length set by hand keeps its difference. Rounded to 5 minutes, at least twenty. `fresh`: worked out
 * again from scratch (a new workout, or one whose kind or warm-up changed, or a quick one); `quick`: a warm-up, stretch
 * or yoga flow, whose exercises are quick ones.
 */
export function editedMinutes(o: { before: Ex[]; now: Ex[]; baseMin: number; fresh: boolean; quick: boolean }) {
  if (o.fresh) return estimateMinutes(o.now.length, o.quick);
  const added = o.now.length - o.before.length;
  return Math.max(20, Math.round((o.baseMin + added * 10 + setChangeMinutes(o.before, o.now)) / 5) * 5);
}
