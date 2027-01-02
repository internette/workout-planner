import 'server-only';
import { NextResponse } from 'next/server';
import { caller } from '@/backend/auth0/caller';
import { asPerson, PERSON_CONFIGURED } from '@/backend/mcp/asPerson';
import { readEdit } from './editBody';

// The phone's Edit (workout editor spec, rules 20, 30–33): how far a change reaches, for Save's question, saving it
// with the choice picked, a new workout, and saving new exercises from a photo to the Spellbook. Also the Spellbook's
// exercise page (spellbook spec, rules 9–11): a new exercise, an update, a delete, and the upcoming count; and a saved
// workout's Delete workout and a built-in's Copy (rules 17 and 18). It runs the web editor's own saving code (data/planner/workoutTemplate.ts, planWeights.ts)
// signed in as the caller, so row-level security keeps it to their rows and the rows written are exactly the web's.
// The web app calls its data layer directly and doesn't use this.

const respond = (body: object, status: number) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  const who = await caller();
  if (!who) return respond({ error: 'signed_out' }, 401);
  if (!PERSON_CONFIGURED()) return respond({ error: 'not_configured' }, 503);
  const ask = readEdit(await request.json().catch(() => null));
  if (!ask) return respond({ error: 'bad_request' }, 400);
  try {
    const out = await asPerson(who.sub, async () => {
      switch (ask.do) {
        case 'scope': {
          const s = await import('@/frontend/data/planner/sessions');
          return s.sessionScope(ask.workoutId, ask.entryId, ask.todayIso);
        }
        case 'planScope': {
          const p = await import('@/frontend/data/planner/planWeights');
          return p.planWeightScope(ask.runId, ask.entryId, ask.todayIso, ask.weights);
        }
        case 'save': {
          // Nothing but the session's own date: saved without touching the workout.
          const copies = async () => {
            if (!ask.copy) return;
            const c = await import('@/frontend/data/planner/sessions');
            await c.copySession(ask.edit.entryId, ask.copy.dates, ask.copy.changes);
          };
          if (ask.mode === 'plain') {
            const w = await import('@/frontend/data/planner/workouts');
            await w.updateWorkout(ask.edit);
            await copies();
            return { ok: true };
          }
          const t = await import('@/frontend/data/planner/workoutTemplate');
          const r = await t.updateWorkoutTemplate(ask.edit, { mode: ask.mode, updateUpcoming: ask.upcoming !== false, todayIso: ask.todayIso });
          if (ask.plan && ask.plan.weights.length) {
            const p = await import('@/frontend/data/planner/planWeights');
            await p.spreadPlanWeights(ask.plan.runId, ask.edit.entryId, ask.todayIso, ask.plan.weights);
          }
          // The copies, once the edit is saved: of the workout the session is on by then, so they have the edit.
          await copies();
          return { ok: true, workoutId: r.workoutId, created: !!r.created };
        }
        case 'create': {
          const w = await import('@/frontend/data/planner/workouts');
          return w.createWorkout(ask.workout);
        }
        case 'upcoming': {
          const s = await import('@/frontend/data/planner/sessions');
          return { count: await s.countUpcoming(ask.workoutId, ask.todayIso) };
        }
        case 'exercise': {
          const x = await import('@/frontend/data/planner/exercises');
          if (!ask.id) return x.createLibraryExercise(ask.exercise);
          await x.updateLibraryExercise(ask.id, ask.exercise);
          return { id: ask.id, name: ask.exercise.name };
        }
        case 'exerciseDelete': {
          const x = await import('@/frontend/data/planner/exercises');
          await x.deleteLibraryExercise(ask.id);
          return { ok: true };
        }
        case 'spellbook': {
          const x = await import('@/frontend/data/planner/exercises');
          for (const e of ask.exercises) await x.createLibraryExercise(e);
          return { ok: true };
        }
        case 'workoutAhead': {
          const s = await import('@/frontend/data/planner/sessions');
          return { ahead: (await s.upcomingOfWorkout(ask.workoutId, ask.todayIso)).length };
        }
        case 'workoutDelete':
        case 'copyBuiltin': {
          // The plan, read as the caller: the workout, and for a delete, the exercises made in it and nowhere else,
          // kept as the person's own as the web's Delete workout keeps them.
          const [{ supabase }, { picture }, { readPlanRows }, w] = await Promise.all([
            import('@/frontend/data/supabase'),
            import('@/backend/mcp/picture'),
            import('@/shared/planRows'),
            import('@/frontend/data/planner/workouts'),
          ]);
          const { model } = picture(await readPlanRows(supabase, who.sub), ask.todayIso);
          if (ask.do === 'copyBuiltin') {
            const bw = (model.builtinWorkouts || []).find((x) => x.id === ask.workoutId);
            return bw ? w.ownCopyOfBuiltin(bw) : { gone: true };
          }
          const mine = model.workouts.find((x) => x.id === ask.workoutId);
          if (!mine) return { gone: true };
          const { deleteWorkoutAsk } = await import('@moonshot/core/spellbook/workoutDelete');
          const q = deleteWorkoutAsk(model, mine, 0);
          await w.archiveWorkout(mine.id, ask.todayIso, ask.removeUpcoming, q.keepExercises);
          return { ok: true };
        }
      }
    });
    return respond(out, 200);
  } catch {
    return respond({ error: 'not_saved' }, 500);
  }
}
