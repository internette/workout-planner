// Moving up (docs/specs/progress.md, Readiness, rules 23 and 24): what the Finish sheet says when a workout made a check
// Ready, which workout offers Move up, what Move up changes in a workout's exercises, and what it saves on the check.
// Pure: pass in the checks, the facts before and after, and the planned workouts.
import { skillById, type Dose } from '@/frontend/shared/skills';
import { baseName } from '@/frontend/shared/trainingStory';
import { checkTitle, checkView, doseText, stepsOf, type Check, type ReadinessFacts } from './readiness';

const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const key = (n: string) => baseName(n).trim().toLowerCase();

/** A dose as a workout's sets: "3 × 5", "3 × 20 sec". */
export const doseSets = (d: Dose) => (d.seconds ? d.sets + ' × ' + d.seconds + ' sec' : d.sets + ' × ' + (d.reps ?? 1));

/** What a ready check moves up to: the exercises it takes out and puts in, and how it's named. Null when it can't move
 * up (not a skill step or weight, or the last step). */
export function moveUpPlan(c: Check): { from: string[]; to: Dose[]; name: string; line: string } | null {
  if (c.type === 'weight') {
    if (c.reachedOn || !c.target) return null;
    return { from: [c.name], to: [{ exercise: c.name, sets: 0, weight: c.target }], name: c.target + ' lb', line: c.name + ' → ' + c.target + ' lb' };
  }
  const s = stepsOf(c);
  if (!s?.next) return null;
  return {
    from: s.step.work.map((d) => d.exercise),
    to: s.next.work,
    name: lc(s.next.name),
    line: s.step.work.map(doseText).join(', ') + ' → ' + s.next.work.map(doseText).join(', '),
  };
}

/** A planned workout from today on, not done: its day, entry, name and exercises. */
export interface PlannedWorkout {
  iso: string;
  entryId: string;
  name: string;
  exercises: string[];
}

export interface Offer {
  checkId: string;
  entryId: string;
  iso: string;
  workout: string;
  /** "Move up to slow lowers?" */
  title: string;
  /** "Scapular Pull-Up 3 × 5 → Negative Pull-Up 3 × 3" */
  line: string;
}

/** The next workout (today on, after any "Not today") that holds a Ready check's exercise, for each check that can
 * move up (rule 24). */
export function moveUpOffers(checks: Check[], f: ReadinessFacts, planned: PlannedWorkout[]): Offer[] {
  const out: Offer[] = [];
  const sorted = [...planned].sort((a, b) => a.iso.localeCompare(b.iso));
  checks.forEach((c) => {
    const plan = moveUpPlan(c);
    if (!plan || checkView(c, f).pill !== 'ready') return;
    const wanted = new Set(plan.from.map(key));
    const w = sorted.find((p) => p.iso >= f.today && (!c.askAfter || p.iso > c.askAfter) && p.exercises.some((n) => wanted.has(key(n))));
    if (w) out.push({ checkId: c.id, entryId: w.entryId, iso: w.iso, workout: w.name, title: 'Move up to ' + plan.name + '?', line: plan.line });
  });
  return out;
}

/** An exercise as a workout holds it. */
export interface Row {
  id: string;
  name: string;
}

/**
 * The change Move up makes to one workout's exercises: the step's exercises out and the next step's in, where the
 * first of them was (an exercise in both just gets its new sets). Each side of a one-side-at-a-time exercise counts.
 * Null when the workout holds none of the step's exercises.
 */
export function moveUpEdit(
  rows: Row[],
  from: string[],
  to: Dose[],
  make: (d: Dose) => { name: string; sets: string },
): { update: { id: string; patch: { sets: string } }[]; removeIds: string[]; add: { name: string; sets: string }[]; order: string[] } | null {
  const fromKeys = new Set(from.map(key));
  const toKeys = new Map(to.map((d) => [key(d.exercise), d]));
  const hit = rows.filter((r) => fromKeys.has(key(r.name)));
  if (!hit.length) return null;
  const update = rows.filter((r) => toKeys.has(key(r.name))).map((r) => ({ id: r.id, patch: { sets: doseSets(toKeys.get(key(r.name))!) } }));
  const removeIds = hit.filter((r) => !toKeys.has(key(r.name))).map((r) => r.id);
  const have = new Set(rows.map((r) => key(r.name)));
  const add = to.filter((d) => !have.has(key(d.exercise))).map(make);
  // The order: the new exercises where the step's first one was, the rest as they were.
  const first = rows.findIndex((r) => fromKeys.has(key(r.name)));
  const kept = rows.filter((r) => !removeIds.includes(r.id)).map((r) => r.name);
  const at = rows.slice(0, first).filter((r) => !removeIds.includes(r.id)).length;
  const order = [...kept.slice(0, at), ...add.map((a) => a.name), ...kept.slice(at)];
  return { update, removeIds, add, order };
}

/** What Move up saves on the check: the next step, its time starting today; or, for a weight, reached. */
export function movedUp(c: Check, today: string): Partial<Check> {
  if (c.type === 'weight') return { reachedOn: today };
  return { step: (stepsOf(c)?.index ?? 0) + 1, stepSince: today, readyOn: undefined, askAfter: undefined };
}

/** The fields Move up changes, as they were, for Undo. */
export const beforeMoveUp = (c: Check): Partial<Check> => ({ step: c.step, stepSince: c.stepSince, readyOn: c.readyOn, reachedOn: c.reachedOn, askAfter: c.askAfter });

export interface FinishNews {
  checkId: string;
  /** "You're ready for slow lowers" */
  title: string;
  /** "Hollow Body Hold 3 × 30 sec today. That was the last sign." */
  why: string;
  /** Whether it moves up (a skill step or a weight), with the next workout that holds it. */
  offer: Offer | null;
}

/**
 * What the Finish sheet says (rule 23): the first check this workout made Ready, and one line for another check whose
 * signs went up ("Also: Ski season, 3 of 4 signs."). `before` counts without this workout, `after` with it.
 */
export function finishNews(
  checks: Check[],
  before: ReadinessFacts,
  after: ReadinessFacts,
  planned: PlannedWorkout[],
): { ready: FinishNews | null; also: string } {
  let ready: FinishNews | null = null;
  let also = '';
  checks.forEach((c) => {
    if (c.reachedOn) return;
    const was = checkView(c, before);
    const now = checkView(c, after);
    if (!was.ready && now.ready && !ready) {
      const flipped = now.signs.find((s) => s.met && !was.signs.find((x) => x.id === s.id)?.met);
      const plan = moveUpPlan(c);
      const target = c.type === 'skill' ? (plan ? plan.name : lc(skillById(c.skill)?.name ?? c.name)) : checkTitle(c);
      // The next workout after today's, so Move up doesn't land on the one just done.
      const offer = plan ? moveUpOffers([c], after, planned.filter((p) => p.iso > after.today))[0] ?? null : null;
      ready = {
        checkId: c.id,
        title: now.pill === 'reached' ? 'You did it: ' + checkTitle(c) + '!' : 'You’re ready for ' + target,
        why: flipped ? flipped.title.replace(/, twice in 2 weeks$/, '') + ' today. That was the last sign.' : 'Every sign is met.',
        offer,
      };
      return;
    }
    if (!also && now.met > was.met && !now.ready) also = 'Also: ' + now.title + ', ' + now.met + ' of ' + now.total + (now.total === 1 ? ' sign.' : ' signs.');
  });
  return { ready, also };
}

/** Where Move up shows on the Day view (calendar spec rule 3a): inside the workout it changes. Its place is the day's
 * key + '@' + that workout, so leaving the day (its key) also ends the Undo shown inside one of its workouts. */
export const moveUpPlace = (day: string, entryId: string) => day + '@' + entryId;

/** Whether a workout card shows Move up: an offer for it, or its Undo just after moving up. */
export const showsMoveUp = (offers: Pick<Offer, 'entryId'>[], undoWhere: string | null | undefined, day: string, entryId: string) =>
  undoWhere === moveUpPlace(day, entryId) || offers.some((o) => o.entryId === entryId);

/** Whether leaving `where` (a day, or the Finish sheet) ends the Undo kept at `undoWhere`. */
export const endsUndo = (undoWhere: string | null | undefined, where: string) =>
  !!undoWhere && (undoWhere === where || undoWhere.startsWith(where + '@'));
