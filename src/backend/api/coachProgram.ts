import 'server-only';
import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { dailyLimit, isMissing, respond, signedIn, usedToday, type Who } from '@/backend/coach/access';
import { CoachRefused } from '@/backend/coach/claude';
import { gatherContext, weekStartOf } from '@/backend/coach/gather';
import { askProgram, ProgramUnfit } from '@/backend/coach/program';
import { readCatalog } from '@/backend/coach/scan';
import { cleanAnswers, DRAFT_LIMITS, type ProgramAnswers, type ProgramDraft } from '@moonshot/core/programDraft';

// The program wizard (docs/specs/coach.md, "The program wizard", rules 28 to 34).
// - GET: the draft waiting to be looked over, if any, and the last answers given (to fill the wizard in again).
// - POST { answers, today } writes a program; POST { change: { id, ask }, today } changes the waiting draft.
//   Either counts as one coach request, taken only once a program comes back that passes the checks.
// - PATCH { id, status: "saved" | "faded" } closes a draft once it's kept or let fade.
// A draft is a coach_checkins row whose result is { kind: "program", status, answers, draft }, so it needs no migration
// and survives closing the app. Settings are listed in backend/coach/access.ts.

type Row = { id: string; result: { kind: 'program'; status: string; answers: ProgramAnswers; draft: ProgramDraft }; created_at: string };

const STATUSES = ['saved', 'faded'] as const;

function todayFrom(asked: unknown): string {
  const server = new Date().toISOString().slice(0, 10);
  if (typeof asked !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(asked)) return server;
  const gap = Math.abs(Date.parse(asked + 'T00:00:00Z') - Date.parse(server + 'T00:00:00Z'));
  return gap <= 86_400_000 ? asked : server;
}

/** The person's program rows, newest first. */
async function programRows(who: Who, onlyDrafts: boolean) {
  let q = who.db.from('coach_checkins').select('id, result, created_at').eq('result->>kind', 'program');
  if (onlyDrafts) q = q.eq('result->>status', 'draft');
  return q.order('created_at', { ascending: false }).limit(onlyDrafts ? 10 : 1);
}

const shown = (r: Row) => ({ id: r.id, answers: r.result.answers, draft: r.result.draft, createdAt: r.created_at });

export async function GET() {
  const who = await signedIn();
  if (who instanceof NextResponse) return who;
  const [drafts, last] = await Promise.all([programRows(who, true), programRows(who, false)]);
  const error = drafts.error || last.error;
  if (error) {
    if (isMissing(error.code)) return respond({ state: 'not_ready' });
    console.error('Program wizard: reading the draft failed:', error.message);
    return respond({ state: 'error' }, 500);
  }
  const draft = ((drafts.data as Row[] | null) ?? [])[0] ?? null;
  const answers = ((last.data as Row[] | null) ?? [])[0]?.result.answers ?? null;
  const left = Math.max(0, dailyLimit() - (await usedToday(who)));
  return respond({ state: 'ok', left, waiting: draft ? shown(draft) : null, lastAnswers: answers });
}

/** Marks every waiting draft but `keep` with `status`. */
async function closeDrafts(who: Who, status: string, keep?: string) {
  const { data } = await programRows(who, true);
  await Promise.all(
    ((data as Row[] | null) ?? [])
      .filter((r) => r.id !== keep)
      .map((r) => who.db.from('coach_checkins').update({ result: { ...r.result, status } }).eq('id', r.id)),
  );
}

export async function POST(request: Request) {
  const who = await signedIn();
  if (who instanceof NextResponse) return who;
  const body = (await request.json().catch(() => null)) as { answers?: unknown; today?: unknown; change?: { id?: unknown; ask?: unknown } } | null;
  if (!body) return respond({ state: 'bad_request' }, 400);
  const today = todayFrom(body.today);

  // A change works on the waiting draft, with the answers it was written from.
  let answers: ProgramAnswers;
  let change: { draft: ProgramDraft; ask: string } | undefined;
  if (body.change) {
    const ask = typeof body.change.ask === 'string' ? body.change.ask.trim().slice(0, DRAFT_LIMITS.note) : '';
    const { data, error } = await who.db
      .from('coach_checkins').select('id, result, created_at')
      .eq('id', String(body.change.id ?? '')).eq('result->>kind', 'program').eq('result->>status', 'draft').maybeSingle();
    if (error && isMissing(error.code)) return respond({ state: 'not_ready' });
    const row = data as Row | null;
    if (!ask || !row) return respond({ state: 'bad_request' }, 400);
    answers = cleanAnswers(row.result.answers);
    change = { draft: row.result.draft, ask };
  } else answers = cleanAnswers(body.answers);

  const limit = dailyLimit();
  const used = await usedToday(who);
  if (used >= limit) return respond({ state: 'limit', left: 0 }, 429);
  const leftNow = limit - used;

  try {
    const [catalog, recent] = await Promise.all([
      readCatalog(who.db),
      gatherContext(who.db, today).then((c) => c.text).catch(() => ''),
    ]);
    const { draft, model } = await askProgram({ answers, catalog, recent, change });
    const { data: left, error: takeError } = await who.db.rpc('coach_take', { p_limit: limit });
    if (takeError) {
      if (isMissing(takeError.code)) return respond({ state: 'not_ready' });
      console.error('Program wizard: counting the request failed:', takeError.message);
    }
    const { data: saved, error } = await who.db
      .from('coach_checkins')
      .insert({ week_start: weekStartOf(today), result: { kind: 'program', status: 'draft', answers, draft }, model })
      .select('id, result, created_at')
      .single();
    if (error || !saved) {
      console.error('Program wizard: saving the draft failed:', error?.message);
      return respond({ state: 'error', left: leftNow }, 500);
    }
    // A newer draft replaces the one waiting (rule 34).
    await closeDrafts(who, 'replaced', (saved as Row).id);
    return respond({ state: 'ok', left: typeof left === 'number' ? Math.max(0, left) : Math.max(0, leftNow - 1), waiting: shown(saved as Row) });
  } catch (e) {
    if (e instanceof ProgramUnfit) {
      console.error('Program wizard: still unfit after a fix:', e.problems.slice(0, 5).join(' | '));
      return respond({ state: 'unfit', left: leftNow }, 422);
    }
    if (e instanceof CoachRefused) return respond({ state: 'refused', left: leftNow }, 422);
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
      console.error('Program wizard: the Anthropic API key was refused.');
      return respond({ state: 'not_configured' });
    }
    if (e instanceof Anthropic.RateLimitError) return respond({ state: 'busy', left: leftNow }, 503);
    console.error('Program wizard failed:', e instanceof Error ? e.message : e);
    return respond({ state: 'error', left: leftNow }, 502);
  }
}

export async function PATCH(request: Request) {
  const who = await signedIn();
  if (who instanceof NextResponse) return who;
  const body = (await request.json().catch(() => null)) as { id?: unknown; status?: unknown } | null;
  const status = STATUSES.find((s) => s === body?.status);
  if (!status || typeof body?.id !== 'string') return respond({ state: 'bad_request' }, 400);
  const { data, error } = await who.db.from('coach_checkins').select('id, result, created_at').eq('id', body.id).eq('result->>kind', 'program').maybeSingle();
  if (error) {
    if (isMissing(error.code)) return respond({ state: 'not_ready' });
    return respond({ state: 'error' }, 500);
  }
  const row = data as Row | null;
  if (!row) return respond({ state: 'gone' }, 404);
  const { error: upError } = await who.db.from('coach_checkins').update({ result: { ...row.result, status } }).eq('id', row.id);
  if (upError) return respond({ state: 'error' }, 500);
  return respond({ state: 'ok' });
}
