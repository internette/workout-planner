import 'server-only';
import { NextResponse } from 'next/server';
import { caller } from '@/backend/auth0/caller';
import { asPerson, PERSON_CONFIGURED } from '@/backend/mcp/asPerson';
import { readSchedule } from './scheduleBody';

// A workout's "Add to calendar" from the phone (spellbook spec, rules 15 and 17; phone-app spec, rule 38). It runs the
// web app's own saving code (ownCopyOfBuiltin, copyWithNumbers, scheduleWorkout) signed in as the caller, so row-level
// security keeps it to their rows and the rows written are exactly the web's. The web app calls its data layer directly
// and doesn't use this.

const respond = (body: object, status: number) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  const who = await caller();
  if (!who) return respond({ error: 'signed_out' }, 401);
  if (!PERSON_CONFIGURED()) return respond({ error: 'not_configured' }, 503);
  const ask = readSchedule(await request.json().catch(() => null));
  if (!ask) return respond({ error: 'bad_request' }, 400);
  try {
    const out = await asPerson(who.sub, async () => {
      const db = await import('@/frontend/data/plannerData');
      let id = ask.workoutId;
      let saved = false;
      // A built-in workout goes on the calendar as one of the person's own: theirs by that name, or a new copy.
      if (ask.builtin) {
        const { buildModel, fetchPlanRows } = await import('@/frontend/data/planner/read');
        const w = buildModel(await fetchPlanRows(), new Date(), false).builtinWorkouts.find((x) => x.id === ask.workoutId);
        if (!w) return null;
        const c = await db.ownCopyOfBuiltin(w);
        id = c.workoutId;
        saved = c.created;
      }
      if (ask.changes.length) id = await db.copyWithNumbers(id, ask.changes);
      const r = await db.scheduleWorkout(id, ask.dates, ask.repeatDays, ask.done ?? undefined);
      return { entryId: r.entryId, saved };
    });
    return out ? respond(out, 200) : respond({ error: 'not_found' }, 404);
  } catch {
    return respond({ error: 'not_saved' }, 500);
  }
}
