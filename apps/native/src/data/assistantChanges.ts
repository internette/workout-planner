import type { AssistantChange } from "@moonshot/core/assistant/changes";
import { api } from "../api";

// What Claude or ChatGPT changed (assistant-plans spec, rules 38–44), through the server route /api/assistant-changes,
// which reads, puts away and undoes them with the web's own code, signed in as the person.

type TokenSource = () => Promise<string | null>;

async function post(
  idToken: TokenSource,
  body: object,
): Promise<{ status: number; json: any } | null> {
  try {
    const res = await api(idToken, "/api/assistant-changes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { status: res.status, json: await res.json().catch(() => null) };
  } catch {
    return null;
  }
}

/** The week's changes, newest first; null when they can't be read (offline, say), so nothing shows. */
export async function listChanges(
  idToken: TokenSource,
  todayIso: string,
): Promise<AssistantChange[] | null> {
  const r = await post(idToken, { do: "list", todayIso });
  return r && r.status === 200 && Array.isArray(r.json?.changes)
    ? (r.json.changes as AssistantChange[])
    : null;
}

/** Puts these away, so no device shows them again. */
export const markSeen = async (idToken: TokenSource, ids: string[]) => {
  if (ids.length) await post(idToken, { do: "seen", ids });
};

/** Undoes one change: true once it's put back. */
export async function undoChange(
  idToken: TokenSource,
  id: string,
  todayIso: string,
): Promise<boolean> {
  const r = await post(idToken, { do: "undo", id, todayIso });
  return !!r && r.status === 200;
}
