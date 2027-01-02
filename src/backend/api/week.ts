import 'server-only';
import { NextResponse } from 'next/server';
import { weekRange } from '@moonshot/core/calendar/header';
import { weekPushNotice } from '@moonshot/core/weekPush';
import { caller } from '@/backend/auth0/caller';
import { asPerson, PERSON_CONFIGURED } from '@/backend/mcp/asPerson';
import { readPlanRows } from '@/shared/planRows';
import { readWeek } from './weekBody';

// The Calendar's Week view from the phone (docs/specs/calendar.md, rules 16–16e): Push this week back (and its Undo) and
// Save as program. It builds the plan from the caller's rows and runs the web app's own saving code
// (data/planner/programs.ts and share.ts) signed in as the caller, so row-level security keeps it to their rows and the
// rows written are exactly the web's. The web app calls its data layer directly and doesn't use this.

const respond = (body: object, status: number) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const sundayOf = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  const x = new Date(y, m - 1, d);
  return new Date(x.getFullYear(), x.getMonth(), x.getDate() - x.getDay());
};

export async function POST(request: Request) {
  const who = await caller();
  if (!who) return respond({ error: 'signed_out' }, 401);
  if (!PERSON_CONFIGURED()) return respond({ error: 'not_configured' }, 503);
  const ask = readWeek(await request.json().catch(() => null));
  if (!ask) return respond({ error: 'bad_request' }, 400);
  try {
    const out = await asPerson(who.sub, async () => {
      const programs = await import('@/frontend/data/planner/programs');
      if (ask.do === 'undoPush') {
        await programs.undoWeekPush(ask.pushed, ask.weeks);
        return { text: 'This week is back on its days.' };
      }
      const [{ supabase }, { picture }] = await Promise.all([import('@/frontend/data/supabase'), import('@/backend/mcp/picture')]);
      const pic = picture(await readPlanRows(supabase, who.sub), ask.todayIso);
      if (ask.do === 'saveWeek') {
        const { weekBlock } = await import('@/frontend/data/planner/share');
        const start = sundayOf(ask.week);
        const id = await programs.createProgramFrom('Week of ' + weekRange(start), '', [{ name: 'Block 1', weeks: 4, workouts: weekBlock(pic.model, start) }]);
        return { programId: id };
      }
      const { planWeekPush } = await import('@/backend/mcp/moreChanges');
      const plan = planWeekPush(pic, { week: ask.week, weeks: ask.weeks });
      if (typeof plan === 'string') return { nothing: plan };
      const pushed = await programs.pushWeek(plan.plan, ask.weeks);
      return { pushed, text: weekPushNotice(plan.plan, ask.weeks, pushed) };
    });
    return respond(out, 200);
  } catch {
    return respond({ error: 'not_saved' }, 500);
  }
}
