import 'server-only';
import { NextResponse } from 'next/server';
import { caller } from '@/backend/auth0/caller';
import { asPerson, PERSON_CONFIGURED } from '@/backend/mcp/asPerson';
import { vendorOn } from '@/shared/vendors';
import type { Who } from '@moonshot/core/assistant/planCard';
import { readPlanDraft } from './planDraftBody';

// The phone's plan card from Claude or ChatGPT (assistant-plans spec, rules 3–9): the newest draft waiting, with which
// assistants are switched on (the phone can't read the web's settings), adding one to the calendar with the web's own
// saving code (data/planner/drafts.ts addPlanDraft), keeping a program (programs.ts createProgramFromDraft), marking a
// change made (the change itself goes through /api/coach/change, as the check-in's does), and letting one go. It runs signed in as the caller, so row-level
// security keeps it to their drafts and the rows written are exactly the web's. The web app calls its data layer
// directly and doesn't use this.

const respond = (body: object, status: number) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

// As the web's card works it out: ChatGPT also needs its own Auth0 application's Client ID to sign in.
const available = (): Who[] =>
  (['claude', 'chatgpt'] as const).filter((w) => vendorOn(w) && (w === 'claude' || !!process.env.NEXT_PUBLIC_CHATGPT_OAUTH_CLIENT_ID));

export async function POST(request: Request) {
  const who = await caller();
  if (!who) return respond({ error: 'signed_out' }, 401);
  const ask = readPlanDraft(await request.json().catch(() => null));
  if (!ask) return respond({ error: 'bad_request' }, 400);
  const assistants = available();
  // No assistant switched on: no card at all (rule 9).
  if (!assistants.length) return respond({ draft: null, assistants }, 200);
  if (!PERSON_CONFIGURED()) return respond({ error: 'not_configured' }, 503);
  try {
    const out = await asPerson(who.sub, async () => {
      const d = await import('@/frontend/data/planner/drafts');
      switch (ask.do) {
        case 'latest':
          return { draft: await d.latestPlanDraft(), assistants };
        case 'discard':
          await d.discardPlanDraft(ask.id);
          return { ok: true };
        case 'add': {
          const draft = await d.waitingPlanDraft(ask.id);
          // Already added or let go (on another device, say).
          if (!draft) return { error: 'gone' };
          if (!draft.plan?.workouts?.length) return { error: 'bad_request' };
          const { buildModel, fetchPlanRows } = await import('@/frontend/data/planner/read');
          await d.addPlanDraft(draft, buildModel(await fetchPlanRows(), new Date(), false));
          return { ok: true };
        }
        case 'applied': {
          // A change an assistant sent (rule 51), once the phone has made it through /api/coach/change, as the web
          // marks it after its own save.
          const draft = await d.waitingPlanDraft(ask.id);
          if (!draft) return { error: 'gone' };
          if (!draft.plan?.change) return { error: 'bad_request' };
          await d.decidePlanDraft(draft.id, 'added');
          return { ok: true };
        }
        case 'keep': {
          // A program an assistant sent (rules 47 and 48): kept as an ordinary program, as the web keeps it.
          const draft = await d.waitingPlanDraft(ask.id);
          if (!draft) return { error: 'gone' };
          if (!draft.plan?.program) return { error: 'bad_request' };
          const p = await import('@/frontend/data/planner/programs');
          const programId = await p.createProgramFromDraft(draft.plan.program);
          await d.decidePlanDraft(draft.id, 'added');
          return { ok: true, programId };
        }
      }
    });
    if ('error' in out) return respond(out, out.error === 'gone' ? 409 : 400);
    return respond(out, 200);
  } catch {
    return respond({ error: 'not_saved' }, 500);
  }
}
