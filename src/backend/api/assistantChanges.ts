import 'server-only';
import { NextResponse } from 'next/server';
import { caller } from '@/backend/auth0/caller';
import { asPerson, PERSON_CONFIGURED } from '@/backend/mcp/asPerson';
import { canUndo } from '@moonshot/core/assistant/changes';
import { readAssistantChanges } from './assistantChangesBody';

// The phone's notice of what Claude or ChatGPT changed (assistant-plans spec, rules 38–44): the week's changes,
// putting them away, and undoing one, with the web's own code (data/planner/assistantChanges.ts) signed in as the
// caller, so row-level security keeps it to their rows and an undo puts back exactly what the web's would. An undo
// is checked against the week's changes here, so a later change on the same workout has to be undone first. The web
// app calls its data layer directly and doesn't use this.

const respond = (body: object, status: number) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  const who = await caller();
  if (!who) return respond({ error: 'signed_out' }, 401);
  if (!PERSON_CONFIGURED()) return respond({ error: 'not_configured' }, 503);
  const ask = readAssistantChanges(await request.json().catch(() => null));
  if (!ask) return respond({ error: 'bad_request' }, 400);
  try {
    const out = await asPerson(who.sub, async () => {
      const a = await import('@/frontend/data/planner/assistantChanges');
      switch (ask.do) {
        case 'list': {
          const changes = await a.listAssistantChanges(ask.todayIso);
          return changes ? { changes } : { error: 'not_read' };
        }
        case 'seen':
          await a.markSeen(ask.ids);
          return { ok: true };
        case 'undo': {
          const all = await a.listAssistantChanges(ask.todayIso);
          const c = all?.find((x) => x.id === ask.id);
          if (!all || !c) return { error: 'gone' };
          if (!canUndo(c, all)) return { error: 'later_first' };
          await a.undoAssistantChange(c, ask.todayIso);
          return { ok: true };
        }
      }
    });
    if ('error' in out) return respond(out, out.error === 'not_read' ? 500 : 409);
    return respond(out, 200);
  } catch {
    return respond({ error: 'not_saved' }, 500);
  }
}
