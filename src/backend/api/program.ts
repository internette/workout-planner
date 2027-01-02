import "server-only";
import { NextResponse } from "next/server";
import { caller } from "@/backend/auth0/caller";
import { asPerson, PERSON_CONFIGURED } from "@/backend/mcp/asPerson";
import { readPlanRows } from "@/shared/planRows";
import { readProgram, type ProgramAsk } from "./programBody";
import { programChanges } from "@moonshot/core/lastNumbers";
import { BUILTIN } from "@moonshot/core/spellbook/program";
import { startSheet } from "@moonshot/core/spellbook/programStart";
import { suggestProgram } from "@moonshot/core/setup/suggest";
import { scanDoneText, scanSave } from "@moonshot/core/spellbook/programScan";
import type { Model } from "@moonshot/core/types";

// A program's buttons from the phone (docs/specs/programs.md, rules 10–13, 15–22 and 27): Start program, Change start, Push
// it back (and its Undo), End program and Make it a program. It runs the web app's own saving code (data/planner/programs.ts) signed in as the
// caller, so row-level security keeps it to their rows and the rows written are exactly the web's. The phone works out
// the sheets and their words itself; the web app calls its data layer directly and doesn't use this.

const respond = (body: object, status: number) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

type StartAsk = Extract<ProgramAsk, { do: "start" }>;

/**
 * Start program, the way the web app's Start sheet does it (rules 5 and 11–13): the sheet is worked out again here from
 * what was picked, so the days it moves to and the last numbers it takes are the same ones the phone showed. A built-in
 * one is copied first, then its lifts take their last numbers (when that was the answer), then it moves off another
 * program's days (when it does), then it starts.
 */
async function start(model: Model, ask: StartAsk, read: () => Promise<Model>) {
  const [programs, { programSnapshot }] = await Promise.all([
    import("@/frontend/data/planner/programs"),
    import("@/frontend/data/planner/share"),
  ]);
  const sheet = startSheet(model, ask.programId, ask.todayIso, {
    date: ask.date,
    block: ask.block,
    ...(ask.days ? { days: ask.days } : { both: true }),
  });
  if (!sheet) return { gone: true };
  if (!sheet.canStart) return { error: "cant_start", why: sheet.whyNot };
  const { block, date } = sheet;
  const offers = ask.useLast ? sheet.offers : [];
  let own = (model.programs || []).find((p) => p.id === ask.programId);
  if (!own) {
    const bp = (model.builtinPrograms || []).find(
      (p) => BUILTIN + p.id === ask.programId,
    );
    if (!bp) return { gone: true };
    const id = await programs.copyBuiltinProgram(
      bp,
      model.builtinWorkouts || [],
    );
    own = ((await read()).programs || []).find((p) => p.id === id);
    if (!own) return { gone: true };
  }
  if (offers.length)
    own = await programs.setLiftNumbers(
      own,
      programChanges(own.blocks, block, offers),
    );
  if (sheet.send.days)
    own = await programs.moveProgramDays(own, sheet.send.days);
  const r = await programs.startProgram(own, date, block, ask.todayIso, {
    name: own.name,
    snapshot: programSnapshot(own, { notes: true, by: null }),
  });
  return {
    id: own.id,
    first: r.first,
    count: r.count,
    text: sheet.doneText(r.count, r.first, offers.length > 0),
  };
}

type SetupAsk = Extract<ProgramAsk, { do: "setup" }>;

/**
 * Customize your experience's Start this program, the way the web app's does it: the program is picked again here from
 * the answers, on their days, copied into their programs, and started from the day chosen (today at the earliest).
 */
async function setup(model: Model, ask: SetupAsk, read: () => Promise<Model>) {
  const [programs, { programSnapshot }] = await Promise.all([
    import("@/frontend/data/planner/programs"),
    import("@/frontend/data/planner/share"),
  ]);
  const catalog = model.builtinWorkouts || [];
  const suggestion = suggestProgram(ask, model.builtinPrograms || [], catalog);
  if (!suggestion) return { gone: true };
  const id = await programs.copyBuiltinProgram(suggestion.program, catalog);
  const own = ((await read()).programs || []).find((p) => p.id === id);
  if (!own) return { gone: true };
  const start = ask.start < ask.todayIso ? ask.todayIso : ask.start;
  const r = await programs.startProgram(own, start, 0, ask.todayIso, {
    name: own.name,
    snapshot: programSnapshot(own, { notes: true, by: null }),
  });
  return { name: own.name, count: r.count, first: r.first };
}

type CalendarAsk = Extract<ProgramAsk, { do: "fromCalendar" }>;

/**
 * Make it a program (rule 27), the way the web app's does it: the scan is worked out again here from the plan and the
 * choices made, each workout copied from its latest session, then the web's own programFromCalendar saves it.
 */
async function fromCalendar(model: Model, ask: CalendarAsk) {
  const [programs, share] = await Promise.all([
    import("@/frontend/data/planner/programs"),
    import("@/frontend/data/planner/share"),
  ]);
  const save = scanSave(model, ask.todayIso, ask);
  if (!save) return { gone: true };
  const blocks = save.blocks.map((b) => ({
    name: b.name,
    weeks: b.weeks,
    workouts: b.workouts.map((w) => ({
      days: w.days,
      workout: share.entryCopy(model, w.latest),
    })),
  }));
  const r = await programs.programFromCalendar({
    ...save,
    blocks,
    snapshot: share.copiesSnapshot(blocks),
  });
  return {
    programId: r.programId,
    count: r.count,
    first: r.first,
    text: scanDoneText(save.name, save.keep, r.count, save.end, r.first, save.freshStart),
  };
}

export async function POST(request: Request) {
  const who = await caller();
  if (!who) return respond({ error: "signed_out" }, 401);
  if (!PERSON_CONFIGURED()) return respond({ error: "not_configured" }, 503);
  const ask = readProgram(await request.json().catch(() => null));
  if (!ask) return respond({ error: "bad_request" }, 400);
  try {
    const out = await asPerson(who.sub, async () => {
      const programs = await import("@/frontend/data/planner/programs");
      if (ask.do === "push")
        return await programs.pushRun(ask.runId, ask.from, ask.weeks);
      if (ask.do === "undoPush") {
        await programs.undoPush(ask.pushId, ask.ids, ask.weeks);
        return { ok: true };
      }
      if (ask.do === "end") {
        await programs.endRun(ask.runId, ask.todayIso);
        return { ok: true };
      }
      // Start program and Change start: the plan, read as the caller.
      const [{ supabase }, { picture }] = await Promise.all([
        import("@/frontend/data/supabase"),
        import("@/backend/mcp/picture"),
      ]);
      const read = async () =>
        picture(await readPlanRows(supabase, who.sub), ask.todayIso).model;
      const model = await read();
      if (ask.do === "start") return await start(model, ask, read);
      if (ask.do === "setup") return await setup(model, ask, read);
      if (ask.do === "fromCalendar") return await fromCalendar(model, ask);
      const program = (model.programs || []).find(
        (p) => p.id === ask.programId,
      );
      const run = (model.programRuns || []).find(
        (r) => r.id === ask.runId && r.programId === ask.programId,
      );
      if (!program || !run) return { gone: true };
      return await programs.moveRun(program, run, ask.startIso, ask.todayIso);
    });
    return respond(out, 200);
  } catch {
    return respond({ error: "not_saved" }, 500);
  }
}
