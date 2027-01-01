import 'server-only';
import { NextResponse } from 'next/server';
import { caller } from '@/backend/auth0/caller';
import { asPerson, PERSON_CONFIGURED } from '@/backend/mcp/asPerson';
import { readReadiness } from './readinessBody';

// Readiness's changes to the plan from the phone (progress spec, rules 24 and 27; coach spec, rule 43): Move up and its
// Undo, Build my prep's Add to my plan and its Undo, and a Trial on the calendar. It runs the web app's own saving code
// (data/planner/moveUp.ts) signed in as the caller, so row-level security keeps it to their rows and the rows written
// are exactly the web's. The web app calls its data layer directly and doesn't use this.

const respond = (body: object, status: number) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  const who = await caller();
  if (!who) return respond({ error: 'signed_out' }, 401);
  if (!PERSON_CONFIGURED()) return respond({ error: 'not_configured' }, 503);
  const ask = readReadiness(await request.json().catch(() => null));
  if (!ask) return respond({ error: 'bad_request' }, 400);
  try {
    const out = await asPerson(who.sub, async () => {
      const m = await import('@/frontend/data/planner/moveUp');
      switch (ask.do) {
        case 'swap':
          return { entryIds: await m.swapStep(ask.from, ask.to, ask.areas, ask.fromIso, ask.undo) };
        case 'weight':
          return { before: await m.setWeight(ask.exercise, ask.pounds, ask.fromIso) };
        case 'restore':
          await m.restoreWeights(ask.exercise, ask.before, ask.fromIso);
          return { ok: true };
        case 'addPrep':
          await m.addPrep(ask.items, ask.todayIso);
          return { ok: true };
        case 'removePrep':
          await m.removePrep(ask.items, ask.todayIso);
          return { ok: true };
        case 'trial':
          return { entryId: await m.scheduleTrial(ask.name, ask.exercises, ask.iso) };
      }
    });
    return respond(out, 200);
  } catch {
    return respond({ error: 'not_saved' }, 500);
  }
}
