// Trials (docs/specs/progress.md, rules 26 to 28): a short test workout for a check that's Almost. Which check gets
// one and on which day, what the Trial holds, how it went, and what finishing it saves. Pure: pass in the checks, the
// facts and the planned workouts.
import { skillById, type Sign } from '../skills';
import { checkView, lastAnswer, signsOf, signTitle, type Check, type DoneWorkout, type ReadinessFacts } from './readiness';
import { isoDay, plural } from '../helpers';
import type { PlannedWorkout } from './moveUp';

const GAP = 14;
const dayNo = (iso: string) => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000);
const DAY3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

type Did = Extract<Sign, { kind: 'did' }>;
type Quick = Extract<Sign, { kind: 'check' }>;
const testable = (c: Check) => signsOf(c).filter((s): s is Did | Quick => s.kind === 'did' || s.kind === 'check');

/** "Trial of the Pull-up", "Trial of Ski season" */
export const trialName = (c: Check) => 'Trial of ' + (c.type === 'skill' ? 'the ' + (skillById(c.skill)?.name ?? c.name) : c.name);

/** "Trial on Sat, Dec 27" */
export const trialLine = (iso: string) => 'Trial on ' + DAY3[new Date(dayNo(iso) * 86_400_000).getUTCDay()] + ', ' + isoDay(iso);

/** The Trial's exercises (rule 26): each workout target as one all-out set at its weight. Quick checks are asked at
 * the end, and time signs aren't tested. */
export function trialExercises(c: Check): { name: string; sets: string; weight: string }[] {
  return testable(c)
    .filter((s): s is Did => s.kind === 'did')
    .map((s) => ({ name: s.exercise, sets: '1 × ' + (s.seconds ? s.seconds + ' sec' : s.reps ?? 1), weight: s.weight ? s.weight + ' lb' : 'body' }));
}

/**
 * The Trial to put on the calendar now, if any (rule 27): for the first skill or own check that's Almost, has
 * something to test, and had no Trial in the last two weeks, on the next day from today with a planned workout. Only
 * one Trial waits at a time.
 */
export function trialDue(checks: Check[], f: ReadinessFacts, planned: PlannedWorkout[]): { checkId: string; iso: string } | null {
  if (checks.some((c) => c.trial)) return null;
  const day = [...planned].filter((p) => p.iso >= f.today).sort((a, b) => a.iso.localeCompare(b.iso))[0];
  if (!day) return null;
  const c = checks.find(
    (x) =>
      (x.type === 'skill' || x.type === 'own') &&
      !x.reachedOn &&
      (!x.lastTrial || dayNo(f.today) - dayNo(x.lastTrial) >= GAP) &&
      testable(x).length > 0 &&
      checkView(x, f).pill === 'almost',
  );
  return c ? { checkId: c.id, iso: day.iso } : null;
}

export interface TrialTest {
  id: string;
  title: string;
  passed: boolean;
  /** "58 sec · needed 45", "4 reps · needed 5", "Not done · needed 5" */
  line: string;
}

/** How a Trial went (rule 28), from its workout and the quick-check answers given at the end. */
export function trialResults(c: Check, workout: DoneWorkout | null, answers: Record<string, number | undefined>) {
  const tests: TrialTest[] = testable(c).map((s) => {
    if (s.kind === 'check') {
      const v = answers[s.id] ?? lastAnswer(c, s.id)?.value;
      const unit = s.unit ? ' ' + s.unit : '';
      if (v == null) return { id: s.id, title: s.title, passed: false, line: 'Not answered · needed ' + s.target };
      const passed = s.lower ? v <= s.target : v >= s.target;
      return { id: s.id, title: s.title, passed, line: v + unit + ' · needed ' + s.target };
    }
    const ex = workout?.exercises[s.exercise];
    const title = signTitle(s).replace(/, twice in 2 weeks$/, '');
    if (s.seconds) {
      const sec = ex ? ex.seconds ?? 0 : 0;
      return { id: s.id, title, passed: !!ex && sec >= s.seconds, line: (ex ? sec + ' sec' : 'Not done') + ' · needed ' + s.seconds };
    }
    const reps = ex ? Math.max(0, ...ex.sets.filter((x) => !s.weight || (x.w ?? 0) >= s.weight).map((x) => x.r ?? 0)) : 0;
    return { id: s.id, title, passed: !!ex && reps >= (s.reps ?? 1), line: (ex ? plural(reps, 'rep') : 'Not done') + ' · needed ' + (s.reps ?? 1) };
  });
  const passed = tests.filter((t) => t.passed).length;
  const grow = tests.find((t) => !t.passed);
  return {
    tests,
    passed,
    total: tests.length,
    headline: passed === tests.length ? 'Trial passed!' : 'So close! ' + passed + ' of ' + tests.length,
    note: grow ? 'Keep growing ' + grow.title.charAt(0).toLowerCase() + grow.title.slice(1) + '. The next Trial comes in two weeks.' : 'Every test passed.',
  };
}

/** What finishing a Trial saves on its check: the workout targets passed, from the Trial's day; and that day as the
 * last Trial, so the next comes two weeks on. */
export function closeTrial(c: Check, workout: DoneWorkout | null): Partial<Check> {
  const iso = c.trial?.iso ?? workout?.iso ?? '';
  const r = trialResults(c, workout, {});
  const passes = { ...(c.passes ?? {}) };
  r.tests.forEach((t) => {
    const s = signsOf(c).find((x) => x.id === t.id);
    if (t.passed && s?.kind === 'did') passes[t.id] = iso;
  });
  return { trial: undefined, lastTrial: iso, ...(Object.keys(passes).length ? { passes } : {}) };
}

/** A waiting Trial moved to another day (rule 27): what its check saves. */
export const trialMoved = (c: Check, iso: string): Partial<Check> => (c.trial ? { trial: { entryId: c.trial.entryId, iso } } : {});

/** A waiting Trial taken off (rule 27): today counts as the last Trial, so the next comes two weeks on. */
export const trialTakenOff = (todayIso: string): Partial<Check> => ({ trial: undefined, lastTrial: todayIso });

/** Moving a Trial: to today or later only. */
export const canMoveTrialTo = (iso: string, todayIso: string) => /^\d{4}-\d{2}-\d{2}$/.test(iso) && iso >= todayIso;
