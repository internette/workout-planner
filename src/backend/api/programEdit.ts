import "server-only";
import { NextResponse } from "next/server";
import { caller } from "@/backend/auth0/caller";
import { asPerson, PERSON_CONFIGURED } from "@/backend/mcp/asPerson";
import { readPlanRows } from "@/shared/planRows";
import { BUILTIN } from "@moonshot/core/spellbook/program";
import { isoOf } from "@moonshot/core/helpers";
import { keptRuns } from "@moonshot/core/profile/runs";
import { readProgramEdit } from "./programEditBody";
import type { ProgramDraft } from "@moonshot/core/programDraft";

// The program editor from the phone (docs/specs/programs.md, rules 1–2 and 5, and Editing a program): + New program,
// Copy to my programs, and every change the web's editor makes. It runs the web app's own saving code
// (data/planner/programs.ts) signed in as the caller, so row-level security keeps it to their rows and the rows written
// are exactly the web's. The phone works out the editor's words itself; the web app calls its data layer directly.

const respond = (body: object, status: number) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  const who = await caller();
  if (!who) return respond({ error: "signed_out" }, 401);
  if (!PERSON_CONFIGURED()) return respond({ error: "not_configured" }, 503);
  const ask = readProgramEdit(await request.json().catch(() => null));
  if (!ask) return respond({ error: "bad_request" }, 400);
  try {
    const out = await asPerson(who.sub, async () => {
      const programs = await import("@/frontend/data/planner/programs");
      if (ask.do === "new")
        return { id: await programs.createProgram("My program") };
      if (ask.do === "keepDraft") {
        // The coach's look-over (coach spec, rule 32): the draft still waiting, saved as an ordinary program with its
        // new exercises, then closed so it isn't offered again.
        const { supabase } = await import("@/frontend/data/supabase");
        const { data } = await supabase
          .from("coach_checkins")
          .select("id, result")
          .eq("id", ask.draftId)
          .eq("result->>kind", "program")
          .eq("result->>status", "draft")
          .maybeSingle();
        const row = data as {
          id: string;
          result: { draft: ProgramDraft } & Record<string, unknown>;
        } | null;
        if (!row) return { gone: true };
        const id = await programs.createProgramFromDraft(row.result.draft);
        await supabase
          .from("coach_checkins")
          .update({ result: { ...row.result, status: "saved" } })
          .eq("id", row.id);
        return { id, name: row.result.draft.name };
      }
      const [{ supabase }, { picture }] = await Promise.all([
        import("@/frontend/data/supabase"),
        import("@/backend/mcp/picture"),
      ]);
      const todayIso = "todayIso" in ask ? ask.todayIso : isoOf(new Date());
      const { model } = picture(
        await readPlanRows(supabase, who.sub),
        todayIso,
      );
      if (ask.do === "copyRun") {
        // Add to my programs, on a run's page (rule 29): the program as it ran, copied into the person's own.
        const page = keptRuns(model, todayIso).runs.find(
          ({ r }) => r.id === ask.runId,
        );
        if (!page) return { gone: true };
        const { copySharedProgram } =
          await import("@/frontend/data/planner/share");
        return { id: await copySharedProgram(page.r.name, page.shown) };
      }
      if (ask.do === "copy") {
        const bp = (model.builtinPrograms || []).find(
          (p) => BUILTIN + p.id === ask.programId,
        );
        if (!bp) return { gone: true };
        return {
          id: await programs.copyBuiltinProgram(
            bp,
            model.builtinWorkouts || [],
          ),
        };
      }
      const program = (model.programs || []).find(
        (p) => p.id === ask.programId,
      );
      if (!program) return { gone: true };
      if (ask.do === "rename") {
        await programs.updateProgram(program.id, { name: ask.name });
        return { ok: true };
      }
      if (ask.do === "notes") {
        await programs.updateProgram(program.id, { notes: ask.notes });
        return { ok: true };
      }
      if (ask.do === "delete") {
        const live = (model.programRuns || [])
          .filter(
            (r) => r.programId === program.id && !r.ended && r.end >= todayIso,
          )
          .map((r) => r.id);
        await programs.deleteProgram(program, live, todayIso);
        return { ok: true };
      }
      if (ask.do === "addBlock") {
        const from = ask.fromBlockId
          ? program.blocks.find((b) => b.id === ask.fromBlockId)
          : null;
        if (ask.fromBlockId && !from) return { gone: true };
        await programs.addBlock(program, from || null);
        return { ok: true };
      }
      const block = program.blocks.find((b) => b.id === ask.blockId);
      if (!block) return { gone: true };
      switch (ask.do) {
        case "blockName":
          await programs.updateBlock(block.id, { name: ask.name });
          break;
        case "blockWeeks":
          await programs.setBlockWeeks(program, block, ask.weeks, todayIso);
          break;
        case "byWeek":
          if (!model.weeksReady) return { error: "not_ready" };
          await programs.setBlockByWeek(program, block, ask.on, todayIso);
          break;
        case "deleteBlock":
          if (program.blocks.length < 2) return { error: "last_block" };
          await programs.deleteBlock(block);
          break;
        case "removeWorkout": {
          const w = block.workouts.find((x) => x.id === ask.workoutId);
          if (!w) return { gone: true };
          await programs.removeWorkoutFromDay(block, w, ask.day);
          break;
        }
        case "addWorkout": {
          // One of the person's own workouts, or a built-in one, copied into the block the way the web's picker does.
          const builtin = (model.builtinWorkouts || []).find(
            (w) => w.id === ask.workoutId,
          );
          const own = builtin
            ? null
            : model.workouts.find((w) => w.id === ask.workoutId);
          if (!builtin && !own) return { gone: true };
          const copy = builtin
            ? programs.builtinCopy(builtin)
            : {
                name: own!.name,
                isRide: own!.kind === "ride",
                minutes: own!.minutes,
                ride: own!.ride || null,
                icon: own!.icon,
                iconColor: own!.iconColor,
                notes: own!.notes,
                warmup: own!.warmup,
                stretch: own!.stretch,
                yoga: own!.yoga,
                exercises: model.EX[own!.name] || [],
              };
          await programs.addWorkoutToDay(block, ask.day, copy);
          break;
        }
      }
      return { ok: true };
    });
    return respond(out, 200);
  } catch {
    return respond({ error: "not_saved" }, 500);
  }
}
