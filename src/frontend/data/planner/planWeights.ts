// A weight changed in one session of a program's run, carried to the run's later sessions: every later workout in the
// plan that has the same exercise (the same side, for one done a side at a time) gets the new weight. Sessions done,
// and those before this one, keep the weight they had.

import { supabase } from "../supabase";
import type { WorkoutEdit } from "./types";
import { nameKey, toExercise } from "./convert";
import { ok, isFinished, SESSION_COLS } from "./db";
import { updateWorkout } from "./workouts";
import { updateWorkoutTemplate } from "./workoutTemplate";
import { splitSide } from "@/frontend/shared/sides";

/** An exercise's new weight, by its name in the session. */
export interface WeightChange {
  name: string;
  weight: string;
}

const sameExercise = (a: string, b: string) => {
  const x = splitSide(a);
  const y = splitSide(b);
  return (
    nameKey(x.base) === nameKey(y.base) &&
    (x.side === y.side || !x.side || !y.side)
  );
};

const changeFor = (changes: WeightChange[], name: string) =>
  changes.find((c) => sameExercise(c.name, name));

/**
 * The weight patches for one workout's exercise rows (as stored: weight_value + weight_unit). Rows whose exercise
 * isn't in the changes, or that already have the new weight, are left alone.
 */
export function weightPatches(rows: any[], changes: WeightChange[]) {
  return rows
    .map((r) => ({ r, c: changeFor(changes, r.name) }))
    .filter(({ r, c }) => c && (toExercise(r).weight || "") !== c.weight)
    .map(({ r, c }) => ({ id: r.id as string, patch: { weight: c!.weight } }));
}

/** The run's sessions after this one (from today on, not done), and the exercises of the workouts they're on. */
async function laterSessions(runId: string, entryId: string, todayIso: string) {
  const [me]: any[] = await ok(
    supabase.from("plan_entries").select("scheduled_date").eq("id", entryId),
  );
  const from =
    me && me.scheduled_date > todayIso ? me.scheduled_date : todayIso;
  const rows: any[] = await ok(
    supabase
      .from("plan_entries")
      .select(SESSION_COLS + ", workout_id")
      .eq("program_run_id", runId)
      .gte("scheduled_date", from),
  );
  const later = rows.filter((r) => r.id !== entryId && !isFinished(r));
  const ids = [...new Set(later.map((r) => r.workout_id as string))];
  const exercises: any[] = ids.length
    ? await ok(
        supabase.from("workout_exercises").select("*").in("workout_id", ids),
      )
    : [];
  return { later, exercises };
}

/** How many of the run's later sessions have one of these exercises, and the date of the last. */
export async function planWeightScope(
  runId: string,
  entryId: string,
  todayIso: string,
  changes: WeightChange[],
) {
  const { later, exercises } = await laterSessions(runId, entryId, todayIso);
  const has = new Set(
    exercises
      .filter((x) => changeFor(changes, x.name))
      .map((x) => x.workout_id),
  );
  const hit = later
    .filter((r) => has.has(r.workout_id))
    .sort((a, b) => (a.scheduled_date < b.scheduled_date ? -1 : 1));
  return {
    count: hit.length,
    last: hit.length ? (hit[hit.length - 1].scheduled_date as string) : null,
  };
}

/**
 * Gives the run's later sessions the new weights. A workout only those sessions use is changed in place; one shared
 * with other sessions (done ones, earlier ones) is changed the way a saved workout is, with those others moved onto
 * a copy that keeps the old weight.
 */
export async function spreadPlanWeights(
  runId: string,
  entryId: string,
  todayIso: string,
  changes: WeightChange[],
) {
  if (!changes.length) return;
  const { later, exercises } = await laterSessions(runId, entryId, todayIso);
  const follows = new Set(later.map((r) => r.id as string));
  for (const workoutId of [
    ...new Set(later.map((r) => r.workout_id as string)),
  ]) {
    const update = weightPatches(
      exercises.filter((x) => x.workout_id === workoutId),
      changes,
    );
    if (!update.length) continue;
    const edit: WorkoutEdit = {
      entryId: "",
      workoutId,
      actual: null,
      ride: null,
      repeatDates: [],
      exercises: { update, removeIds: [], add: [] },
    };
    const sharers: any[] = await ok(
      supabase.from("plan_entries").select("id").eq("workout_id", workoutId),
    );
    if (sharers.every((r) => follows.has(r.id))) await updateWorkout(edit);
    else
      await updateWorkoutTemplate(edit, {
        mode: "update",
        updateUpcoming: true,
        todayIso,
        follows,
      });
  }
}
