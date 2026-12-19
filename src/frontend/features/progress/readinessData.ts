// Readiness (docs/specs/progress.md, rules 20 and 21): the finished workouts a check's signs are judged on, and the
// planned workouts that hold an exercise, built from the loaded planner data. Pure: pass in the data.
import { parseSets, parseWeight } from '@/frontend/data/planner/convert';
import type { Exercise, Model, SetLog } from '@/frontend/data/planner/types';
import { baseName, sessionsFrom } from '@/frontend/shared/trainingStory';
import type { DoneExercise, DoneWorkout } from './readiness';
import type { PlannedWorkout } from './moveUp';

type Data = Pick<Model, 'entries' | 'EXV' | 'done' | 'rideDone' | 'setLog' | 'DIARY'>;

/** An exercise's planned sets, as if each was done as planned: its sets of reps at its weight. */
function planned(e: Exercise): DoneExercise {
  const p = parseSets(String(e.sets || ''));
  const w = parseWeight(String(e.weight || '')).value;
  const n = p?.sets ?? 1;
  if (p?.hold) return { sets: Array.from({ length: n }, () => ({ w: null, r: null })), seconds: p.hold };
  return { sets: Array.from({ length: n }, () => ({ w, r: p?.reps ?? null })), seconds: null };
}

/**
 * Every finished workout, with each exercise done in it (ticked or logged). Logged sets count as done; an exercise
 * ticked without its sets logged counts its planned sets, and a timed one its planned time, since holds aren't logged.
 * The sides of a one-side-at-a-time exercise count as the same exercise, judged by the side with fewer sets.
 */
export function workoutsFrom(data: Data): DoneWorkout[] {
  const sessions = sessionsFrom(data);
  const out: DoneWorkout[] = [];
  data.entries.forEach(({ av }, i) => {
    if (av.s !== 'c') return;
    const s = sessions[i];
    const ticked = data.done[av.id] || [];
    const log: SetLog = data.setLog[av.id] || {};
    const exercises: Record<string, DoneExercise> = {};
    (data.EXV[av.exKey] || []).forEach((e) => {
      const sets = log[e.name] || [];
      if (!ticked.includes(e.name) && !sets.length) return;
      const plan = planned(e);
      const ex: DoneExercise = sets.length && !plan.seconds ? { sets: sets.map((x) => ({ w: x.w, r: x.r })), seconds: null } : plan;
      const name = baseName(e.name);
      const had = exercises[name];
      if (!had || ex.sets.length < had.sets.length) exercises[name] = ex;
    });
    out.push({ iso: s.iso, kind: s.kind, areas: s.areas, exercises });
  });
  return out;
}

/** The planned workouts from today on, not done, that hold an exercise (either side): their days, for "To get there". */
export function plannedWith(data: Pick<Model, 'entries' | 'EXV'>, exercise: string, today: string): string[] {
  const key = exercise.trim().toLowerCase();
  return data.entries
    .filter((x) => x.iso >= today && x.av.s !== 'c' && (data.EXV[x.av.exKey] || []).some((e) => baseName(e.name).trim().toLowerCase() === key))
    .map((x) => x.iso)
    .sort();
}

/** Every planned workout from today on, not done: its day, entry, name and exercises, for Move up. */
export function plannedFrom(data: Pick<Model, 'entries' | 'EXV'>, today: string): PlannedWorkout[] {
  return data.entries
    .filter((x) => x.iso >= today && x.av.s !== 'c')
    .map((x) => ({ iso: x.iso, entryId: String(x.av.id), name: x.av.name, exercises: (data.EXV[x.av.exKey] || []).map((e) => e.name) }));
}

/** The data with one session counted as done, or as not done, for what a workout being finished changes. */
export function withSession<T extends Pick<Model, 'entries'>>(data: T, entryId: string, done: boolean): T {
  return { ...data, entries: data.entries.map((x) => (String(x.av.id) === entryId ? { ...x, av: { ...x.av, s: done ? 'c' : x.av.s === 'c' ? 'p' : x.av.s } } : x)) };
}
