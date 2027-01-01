// Goals from Progress in the program wizard (docs/specs/coach.md, rules 45 to 48): a Readiness check turned into what
// the coach is asked to build in, and where each goal ended up in the draft it wrote.

import { checkRowLine } from '@moonshot/core/progress/progressParts';
import { doseText, signTitle, signsOf, stepsOf, type Check, type CheckView } from '@/frontend/features/progress/readiness';
import type { ProgramDraft, ProgramGoal } from '@moonshot/core/programDraft';

const DAY3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const lower = (s: string) => s.trim().toLowerCase();
const uniq = <T,>(xs: T[]) => Array.from(new Set(xs));
/** "Mon", "Mon and Fri", "Mon, Wed and Fri". */
const andList = (xs: string[]) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]);

/** A goal in the wizard's step: the check as Progress shows it, and what goes to the coach if it stays ticked. */
export interface GoalChoice {
  goal: ProgramGoal;
  title: string;
  pill: CheckView['pill'];
  pillText: string;
  /** The date line for a check with a date, else what's next, as on Progress. */
  line: string;
}

/**
 * What the program should do for a check (rule 46), or null when there's nothing left to work toward: reached, or its
 * date has passed (rule 45).
 */
export function goalFromCheck(c: Check, view: CheckView): ProgramGoal | null {
  if (view.pill === 'reached' || view.pill === 'passed') return null;
  const base = { id: c.id, kind: c.type, name: view.title, ...(c.date ? { date: c.date } : {}) };
  if (c.type === 'skill') {
    const s = stepsOf(c);
    if (!s) return null;
    const detail = 'On ' + lc(s.step.name) + ': ' + s.step.work.map(doseText).join(', ') + '.' + (s.next ? ' Getting ready for ' + lc(s.next.name) + '.' : '');
    return { ...base, exercises: uniq(s.step.work.map((d) => d.exercise)), perWeek: 2, detail };
  }
  if (c.type === 'weight') {
    const detail = 'Getting to ' + (c.target ?? 0) + ' lb' + (c.reps ? ' for ' + c.reps + ' reps' : '') + (c.weightStep ? ', working at ' + c.weightStep + ' lb first.' : '.');
    return { ...base, exercises: [c.name], perWeek: 1, detail };
  }
  // A season or event, or one of their own: the signs still left; the workout targets among them are what to look for.
  const met = new Set(view.signs.filter((s) => s.met).map((s) => s.id));
  const left = signsOf(c).filter((s) => !met.has(s.id));
  const exercises = uniq(left.flatMap((s) => (s.kind === 'did' ? [s.exercise] : [])));
  const still = left.map((s) => (s.kind === 'check' ? s.question : signTitle(s))).join('; ');
  const detail = left.length ? 'Still to go: ' + still + (still.endsWith('?') ? '' : '.') : 'Every sign is met; keep it going.';
  return { ...base, exercises, perWeek: 1, detail };
}

/** The wizard's goal cards, in Progress's order, from the checks as Progress reads them (each with its goal, if any). */
export function goalChoices(rows: (Pick<CheckView, 'title' | 'pill' | 'pillText' | 'line' | 'when'> & { programGoal: ProgramGoal | null })[]): GoalChoice[] {
  return rows.flatMap((r) => (r.programGoal ? [{ goal: r.programGoal, title: r.title, pill: r.pill, pillText: r.pillText, line: checkRowLine(r) }] : []));
}

/**
 * Where each picked goal sits in the draft's first block (rule 48): "Negative Pull-Up on Mon and Fri", "Lat Pulldown
 * 65 lb on Wed", or "Told to the coach" when there's nothing to look for or none of it is there.
 */
export function goalPlaces(draft: ProgramDraft, goals: ProgramGoal[]): { id: string; name: string; line: string }[] {
  const block = draft.blocks[0];
  const byName = new Map(draft.workouts.map((w) => [lower(w.name), w]));
  return goals.map((g) => {
    const parts = g.exercises.flatMap((ex) => {
      const days = (block?.days ?? []).filter((d) => d.workouts.some((n) => byName.get(lower(n))?.exercises.some((e) => lower(e.name) === lower(ex))));
      if (!days.length) return [];
      const found = days.flatMap((d) => d.workouts.flatMap((n) => byName.get(lower(n))?.exercises ?? [])).find((e) => lower(e.name) === lower(ex))!;
      const weight = g.kind === 'weight' && found.weight_lb != null ? ' ' + found.weight_lb + ' lb' : '';
      return [found.name + weight + ' on ' + andList(days.map((d) => DAY3[d.day]))];
    });
    return { id: g.id, name: g.name, line: parts.length ? parts.join('; ') : 'Told to the coach' };
  });
}
