import { api } from '../api';

// The program editor (programs spec, rules 1–2 and 5, and Editing a program), through the server route
// /api/program-edit, which runs the web's own saving signed in as the person: + New program, Copy to my programs, and
// every change the editor makes.

type TokenSource = () => Promise<string | null>;

export type ProgramEditSend =
  | { do: 'new' }
  | { do: 'copy'; programId: string }
  | { do: 'copyRun'; runId: string }
  | { do: 'keepDraft'; draftId: string }
  | { do: 'rename'; programId: string; name: string }
  | { do: 'notes'; programId: string; notes: string }
  | { do: 'blockName'; programId: string; blockId: string; name: string }
  | { do: 'blockWeeks'; programId: string; blockId: string; weeks: number; todayIso: string }
  | { do: 'byWeek'; programId: string; blockId: string; on: boolean; todayIso: string }
  | { do: 'addBlock'; programId: string; fromBlockId: string | null }
  | { do: 'deleteBlock'; programId: string; blockId: string }
  | { do: 'addWorkout'; programId: string; blockId: string; day: number; workoutId: string }
  | { do: 'removeWorkout'; programId: string; blockId: string; workoutId: string; day: number }
  | { do: 'delete'; programId: string; todayIso: string };

/** What the server answered, or null with no connection or a failed save. */
export async function programEdit(idToken: TokenSource, body: ProgramEditSend): Promise<{ ok?: true; id?: string; gone?: true; error?: string } | null> {
  try {
    const res = await api(idToken, '/api/program-edit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return res.ok ? ((await res.json()) as { ok?: true; id?: string; gone?: true; error?: string }) : null;
  } catch {
    return null;
  }
}
