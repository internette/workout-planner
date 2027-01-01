import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { muscleBalance } from './balance';
import { weightSteps, weightStepsText, type LiftSession, type WeightStep } from '@moonshot/core/coach/progression';

// What the coach reads: the person's last four weeks of sessions (what was planned, what was done, each set as
// logged, how it felt) and the week ahead, written out as plain text for Claude. Read with the person's own sign-in,
// so row-level security keeps it to their rows.

export const LOOK_BACK_DAYS = 28;
const LOOK_AHEAD_DAYS = 7;
const DAY = 86_400_000;

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const toDate = (iso: string) => new Date(iso + 'T00:00:00Z');
const isoPlus = (iso: string, n: number) => new Date(toDate(iso).getTime() + n * DAY).toISOString().slice(0, 10);
const dayLabel = (iso: string) => `${iso} ${DOW[toDate(iso).getUTCDay()]}`;

/** The Monday of the week `iso` falls in. */
export const weekStartOf = (iso: string) => isoPlus(iso, -((toDate(iso).getUTCDay() + 6) % 7));

type LoggedSet = { w: number | null; r: number | null };
const BANDS = ['', 'light band', 'medium band', 'heavy band', 'extra heavy band'];

function planLine(e: any): string {
  const sets = e.sets ?? null;
  const hold = e.hold_seconds ?? null;
  const work = hold != null ? `${hold} sec` : e.reps != null ? `${e.reps} reps` : '';
  let line = sets != null && work ? `${sets} × ${work}` : work || (sets != null ? `${sets} sets` : '');
  if (e.band_level != null) line += ` with a ${BANDS[e.band_level] || 'band'}`;
  if (e.weight_unit === 'band') {
    if (e.band_level == null) line += ` with a ${BANDS[Number(e.weight_value)] || 'band'}`;
  } else if (e.weight_value != null) line += ` at ${Number(e.weight_value)} ${e.weight_unit || 'lb'}`;
  return line || 'no sets given';
}

const setText = (s: LoggedSet) => (s.w != null ? `${s.w} lb × ${s.r ?? '?'}` : s.r != null ? `${s.r} reps` : 'done');

async function rows<T = any>(q: PromiseLike<{ data: T[] | null; error: { message: string; code?: string } | null }>, optional = false): Promise<T[]> {
  const { data, error } = await q;
  if (error) {
    if (optional) return [];
    throw new Error(error.message);
  }
  return data ?? [];
}

export type CoachContext = {
  text: string;
  /** Every workout and exercise name in it, so a suggestion can be checked against what's really there. */
  workouts: Set<string>;
  exercises: Set<string>;
  /** Exercises the coach may add for a low muscle, by their names in Moonshot. */
  addable: Set<string>;
  /** Workouts in the week ahead, by name: where an exercise can be added. */
  ahead: Set<string>;
  sessions: { done: number; planned: number };
  /** Lifts that went up in weight lately, by exercise name (coach spec rules 49 to 51). */
  steps?: Map<string, WeightStep>;
};

/** Gathers the person's recent training as text, as of `today` (their own date, YYYY-MM-DD). */
export async function gatherContext(db: SupabaseClient, today: string): Promise<CoachContext> {
  const from = isoPlus(today, -LOOK_BACK_DAYS);
  const to = isoPlus(today, LOOK_AHEAD_DAYS);
  const entries = await rows(
    db.from('plan_entries').select('*').gte('scheduled_date', from).lte('scheduled_date', to).order('scheduled_date').order('id'),
  );
  const workoutIds = [...new Set(entries.map((e) => e.workout_id).filter(Boolean))];
  const entryIds = entries.map((e) => e.id);
  const [workouts, exercises, diary, runs, lighter] = await Promise.all([
    workoutIds.length ? rows(db.from('workouts').select('*').in('id', workoutIds)) : Promise.resolve([]),
    workoutIds.length
      ? rows(db.from('workout_exercises').select('*').in('workout_id', workoutIds).order('order_index'))
      : Promise.resolve([]),
    entryIds.length ? rows(db.from('diary_entries').select('*').in('plan_entry_id', entryIds), true) : Promise.resolve([]),
    rows(db.from('program_runs').select('*').order('created_at', { ascending: false }).limit(3), true),
    // Lighter weeks taken (notes in coach_checkins, see frontend data/planner/lighterWeek.ts).
    rows(db.from('coach_checkins').select('result').eq('result->>kind', 'lighter_week').order('week_start', { ascending: false }).limit(5), true),
  ]);

  const workoutById = new Map(workouts.map((w) => [w.id, w]));
  const exByWorkout = new Map<string, any[]>();
  exercises.forEach((e) => exByWorkout.set(e.workout_id, [...(exByWorkout.get(e.workout_id) ?? []), e]));
  const diaryByEntry = new Map(diary.map((d) => [d.plan_entry_id, d]));

  const workoutNames = new Set<string>();
  const exerciseNames = new Set<string>();
  let done = 0;
  let planned = 0;

  const kindOf = (w: any) => (w.is_run ? 'run or walk' : w.kind === 'ride' ? 'ride' : w.is_yoga ? 'yoga' : w.is_stretch ? 'stretch' : 'lift');

  const sessionBlock = (e: any, ahead: boolean): string => {
    const w = workoutById.get(e.workout_id);
    if (!w) return '';
    workoutNames.add(w.name);
    const completed = e.status === 'completed';
    const past = e.scheduled_date < today;
    if (!ahead && e.scheduled_date <= today) {
      planned++;
      if (completed) done++;
    }
    const state = ahead ? 'planned' : completed ? 'done' : past ? 'missed' : 'today, not done yet';
    const extra: string[] = [];
    if (w.is_warmup) extra.push('warm-up');
    if (completed && e.actual_minutes) extra.push(`${e.actual_minutes} min`);
    if (completed && e.actual_distance_miles != null) extra.push(`${Number(e.actual_distance_miles)} mi`);
    let head = `${dayLabel(e.scheduled_date)} · ${w.name} (${kindOf(w)}) · ${state}${extra.length ? ' (' + extra.join(', ') + ')' : ''}`;
    const d = diaryByEntry.get(e.id);
    if (d) {
      const feel: string[] = [];
      if (d.mood) feel.push(`mood ${d.mood}`);
      if (d.rpe) feel.push(`effort ${d.rpe}/5`);
      if (typeof d.notes === 'string' && d.notes.trim() && d.notes !== 'No notes for this one.') feel.push(`note: "${d.notes.trim().slice(0, 300)}"`);
      if (feel.length) head += `\n  Felt: ${feel.join(', ')}`;
    }
    // A missed session is one line: its exercises would only repeat "skipped".
    if (!ahead && !completed && past) return head;
    const log: Record<string, LoggedSet[]> = e.set_log && typeof e.set_log === 'object' ? e.set_log : {};
    const doneNames: string[] | null = Array.isArray(e.done_exercises) ? e.done_exercises : null;
    const lines = (exByWorkout.get(w.id) ?? []).map((x) => {
      exerciseNames.add(x.name);
      let line = `  ${x.name}: plan ${planLine(x)}`;
      if (ahead) return line;
      const sets = Array.isArray(log[x.name]) ? log[x.name] : [];
      if (sets.length) line += `; did ${sets.map(setText).join(', ')}`;
      else if (doneNames ? doneNames.includes(x.name) : completed) line += '; done as planned (sets not logged)';
      else if (completed || past) line += '; skipped';
      return line;
    });
    return [head, ...lines].join('\n');
  };

  const back = entries.filter((e) => e.scheduled_date <= today).map((e) => sessionBlock(e, false)).filter(Boolean);
  const ahead = entries.filter((e) => e.scheduled_date > today).map((e) => sessionBlock(e, true)).filter(Boolean);

  const aheadNames = new Set(
    entries.filter((e) => e.scheduled_date > today).map((e) => workoutById.get(e.workout_id)?.name).filter(Boolean) as string[],
  );
  // Lifts that stepped up in weight, from every done session's logged sets.
  const lifts: LiftSession[] = entries
    .filter((e) => e.scheduled_date <= today && e.status === 'completed' && e.set_log && typeof e.set_log === 'object')
    .flatMap((e) =>
      Object.entries(e.set_log as Record<string, LoggedSet[]>)
        .filter(([, sets]) => Array.isArray(sets))
        .map(([name, sets]) => ({ iso: e.scheduled_date, name, sets })),
    );
  const steps = weightSteps(lifts);
  const stepsText = weightStepsText(steps);

  const balance = await muscleBalance({ db, today, entries, workoutById, exByWorkout });

  // Average effort for each of the last four weeks (Monday to Sunday), from the Chronicle.
  const thisMonday = weekStartOf(today);
  const effortWeeks = [3, 2, 1, 0].map((k) => {
    const start = isoPlus(thisMonday, -7 * k);
    const end = isoPlus(start, 6);
    const rpes = entries
      .filter((e) => e.scheduled_date >= start && e.scheduled_date <= end && e.scheduled_date <= today)
      .map((e) => Number(diaryByEntry.get(e.id)?.rpe))
      .filter((n) => n > 0);
    const avg = rpes.length ? Math.round((rpes.reduce((a, n) => a + n, 0) / rpes.length) * 10) / 10 : null;
    return `- Week of ${start}${k === 0 ? ' (this week so far)' : ''}: ${avg != null ? `${avg} from ${rpes.length} workout${rpes.length === 1 ? '' : 's'}` : 'none written'}`;
  });
  const lighterLines = lighter
    .map((r: any) => r.result)
    .filter((x: any) => typeof x?.from === 'string' && typeof x?.to === 'string')
    .map((x: any) => `- ${x.from} to ${x.to}`);

  const running = runs.filter((r) => !r.ended_at).map((r) => `${r.program_name || 'A program'}, started ${r.start_date}`);
  const text = [
    `Today is ${dayLabel(today)}. Weights are in pounds.`,
    running.length ? `Program running: ${running.join('; ')}.` : 'No program is running.',
    '',
    `## The last ${LOOK_BACK_DAYS} days`,
    back.length ? back.join('\n\n') : '(nothing on the calendar)',
    '',
    '## The week ahead',
    ahead.length ? ahead.join('\n\n') : '(nothing planned yet)',
    ...(stepsText ? ['', stepsText] : []),
    ...(balance.text ? ['', balance.text] : []),
    '',
    '## Effort by week (average, 1 easy to 5 all-out)',
    ...effortWeeks,
    '',
    '## Lighter weeks',
    ...(lighterLines.length ? lighterLines : ['- none yet']),
  ].join('\n');

  return { text, workouts: workoutNames, exercises: exerciseNames, addable: balance.addable, ahead: aheadNames, sessions: { done, planned }, steps: new Map(steps.map((x) => [x.name, x])) };
}
