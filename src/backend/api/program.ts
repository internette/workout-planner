import "server-only";
import { NextResponse } from "next/server";
import { caller } from "@/backend/auth0/caller";
import { asPerson, PERSON_CONFIGURED } from "@/backend/mcp/asPerson";
import { readPlanRows } from "@/shared/planRows";
import { readProgram } from "./programBody";

// A running program's buttons from the phone (docs/specs/programs.md, rules 10 and 15–22): Change start, Push it back
// (and its Undo) and End program. It runs the web app's own saving code (data/planner/programs.ts) signed in as the
// caller, so row-level security keeps it to their rows and the rows written are exactly the web's. The phone works out
// the sheets and their words itself; the web app calls its data layer directly and doesn't use this.

const respond = (body: object, status: number) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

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
      // Change start: the program's blocks and the run's first block, read as the caller.
      const [{ supabase }, { picture }] = await Promise.all([
        import("@/frontend/data/supabase"),
        import("@/backend/mcp/picture"),
      ]);
      const { model } = picture(
        await readPlanRows(supabase, who.sub),
        ask.todayIso,
      );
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
