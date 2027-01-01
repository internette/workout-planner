import 'server-only';
import { NextResponse } from 'next/server';
import { caller } from '@/backend/auth0/caller';
import { asPerson, PERSON_CONFIGURED } from '@/backend/mcp/asPerson';
import { readCoachChange } from './coachChangeBody';

// A weekly check-in change from the phone, and its Undo (coach spec, rules 5 and 6), and a lighter week (rule 18): what
// it would change, taking it (worked out again here, not taken from the phone) and its Undo. It runs the web app's own saving
// code (data/planner/coachChanges.ts) signed in as the caller, so row-level security keeps it to their rows and the
// rows written are exactly the web's. An added exercise is read from the caller's Spellbook here, not taken from the
// phone. The web app calls its data layer directly and doesn't use this.

const respond = (body: object, status: number) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  const who = await caller();
  if (!who) return respond({ error: 'signed_out' }, 401);
  if (!PERSON_CONFIGURED()) return respond({ error: 'not_configured' }, 503);
  const ask = readCoachChange(await request.json().catch(() => null));
  if (!ask) return respond({ error: 'bad_request' }, 400);
  try {
    const out = await asPerson(who.sub, async () => {
      const c = await import('@/frontend/data/planner/coachChanges');
      switch (ask.do) {
        case 'patch':
          await c.patchSessions(ask.exercise, ask.plan, ask.todayIso);
          return { ok: true };
        case 'add': {
          const found = await c.spellbookExercise(ask.exercise);
          if (!found) return null;
          await c.addToSessions({ ...found, sets: ask.sets }, ask.entryIds, ask.todayIso);
          return { ok: true };
        }
        case 'remove':
          await c.removeFromSessions(ask.exercise, ask.entryIds, ask.todayIso);
          return { ok: true };
        case 'move':
          await c.moveSession(ask.entryId, ask.to);
          return { ok: true };
        case 'lighterPlan': {
          const l = await import('@/frontend/data/planner/lighterWeek');
          return { plan: await l.lighterPlan(ask.from, ask.to, ask.mode, ask.todayIso) };
        }
        case 'lighter': {
          const l = await import('@/frontend/data/planner/lighterWeek');
          const plan = await l.lighterPlan(ask.from, ask.to, ask.mode, ask.todayIso);
          if (!plan.sessions.length) return null;
          await l.patchLighter(l.lighterPatches(plan), ask.todayIso);
          const markId = await l.markLighterWeek(plan.from, plan.to, plan.mode).catch(() => null);
          return { markId, undo: l.lighterUndo(plan), count: plan.sessions.length };
        }
        case 'unlighter': {
          const l = await import('@/frontend/data/planner/lighterWeek');
          await l.patchLighter(ask.undo, ask.todayIso);
          if (ask.markId) await l.unmarkLighterWeek(ask.markId).catch(() => undefined);
          return { ok: true };
        }
      }
    });
    return out ? respond(out, 200) : respond({ error: 'not_found' }, 404);
  } catch {
    return respond({ error: 'not_saved' }, 500);
  }
}
