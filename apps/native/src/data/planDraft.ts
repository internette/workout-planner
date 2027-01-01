import type { Who } from "@moonshot/core/assistant/planCard";
import type { PlanDraft } from "@moonshot/core/planDraft";
import { api } from "../api";

// The plan card from Claude or ChatGPT (assistant-plans spec, rules 3–9), through the server route /api/plan-draft,
// which reads and decides drafts with the web's own code, signed in as the person.

type TokenSource = () => Promise<string | null>;

async function post(
  idToken: TokenSource,
  body: object,
): Promise<{ status: number; json: any } | null> {
  try {
    const res = await api(idToken, "/api/plan-draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { status: res.status, json: await res.json().catch(() => null) };
  } catch {
    return null;
  }
}

/** The newest draft waiting and the assistants switched on; null when it can't be read (offline, say), so no card. */
export async function latestDraft(
  idToken: TokenSource,
): Promise<{ draft: PlanDraft | null; assistants: Who[] } | null> {
  const r = await post(idToken, { do: "latest" });
  if (!r || r.status !== 200 || !r.json || !Array.isArray(r.json.assistants))
    return null;
  return {
    draft: (r.json.draft as PlanDraft | null) ?? null,
    assistants: r.json.assistants as Who[],
  };
}

/** Keeps a program an assistant sent (rules 47 and 48): its id once kept, 'gone' when already decided, else null. */
export async function keepProgram(idToken: TokenSource, id: string): Promise<{ programId: string } | 'gone' | null> {
  const r = await post(idToken, { do: 'keep', id });
  if (!r) return null;
  if (r.status === 200 && r.json?.programId) return { programId: String(r.json.programId) };
  return r.status === 409 ? 'gone' : null;
}

/** Add N workouts, Don't keep it, or a change marked made once it's saved: 'gone' when it was already added or let go (on another device, say). */
export async function decideDraft(
  idToken: TokenSource,
  id: string,
  how: "add" | "discard" | "applied",
): Promise<"ok" | "gone" | "failed"> {
  const r = await post(idToken, { do: how, id });
  if (!r) return "failed";
  if (r.status === 200) return "ok";
  return r.status === 409 ? "gone" : "failed";
}
