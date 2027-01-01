import 'server-only';
import { NextResponse } from 'next/server';
import { caller } from '@/backend/auth0/caller';
import { asPerson, PERSON_CONFIGURED } from '@/backend/mcp/asPerson';
import { readLaterSets } from './laterSetsBody';

// "Use in later workouts too" from the phone (live-workout spec, rule 28b; phone-app spec, rule 22): the program's
// later workouts take the set's change, by as much as it moved from the plan. It runs the web app's own saving code
// (data/planner/planWeights.ts, spreadPlanSets) signed in as the caller, so row-level security keeps it to their rows
// and the rows written are exactly the web's. The web app calls its data layer directly and doesn't use this.

const respond = (body: object, status: number) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  const who = await caller();
  if (!who) return respond({ error: 'signed_out' }, 401);
  if (!PERSON_CONFIGURED()) return respond({ error: 'not_configured' }, 503);
  const ask = readLaterSets(await request.json().catch(() => null));
  if (!ask) return respond({ error: 'bad_request' }, 400);
  try {
    const out = await asPerson(who.sub, async () => {
      const w = await import('@/frontend/data/planner/planWeights');
      // A change kept on the phone with no signal comes in two steps, so sending it again is always right: first the
      // numbers it makes of each later workout (nothing changes), then exactly those numbers.
      if ('targets' in ask) return { changed: await w.spreadPlanTargets(ask.runId, ask.entryId, ask.todayIso, ask.targets) };
      if ('weights' in ask) return { targets: await w.planWeightTargets(ask.runId, ask.entryId, ask.todayIso, ask.weights) };
      if (ask.plan) return { targets: await w.planSetTargets(ask.runId, ask.entryId, ask.todayIso, ask.changes) };
      return { changed: await w.spreadPlanSets(ask.runId, ask.entryId, ask.todayIso, ask.changes) };
    });
    return respond(out, 200);
  } catch {
    return respond({ error: 'not_saved' }, 500);
  }
}
