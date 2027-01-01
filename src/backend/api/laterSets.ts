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
    const changed = await asPerson(who.sub, async () => {
      const { spreadPlanSets } = await import('@/frontend/data/planner/planWeights');
      return spreadPlanSets(ask.runId, ask.entryId, ask.todayIso, ask.changes);
    });
    return respond({ changed }, 200);
  } catch {
    return respond({ error: 'not_saved' }, 500);
  }
}
