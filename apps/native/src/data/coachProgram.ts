import type { ProgramAnswers, ProgramDraft } from '@moonshot/core/programDraft';
import { api } from '../api';

// The coach's program wizard on the phone (coach spec, rules 21–40; phone-app spec, rule 57): the same
// /api/coach/program the web asks, signed with the phone's ID token. GET reads the waiting draft and the last answers;
// POST writes a program or changes the waiting draft (one coach request); PATCH lets a draft fade.

type TokenSource = () => Promise<string | null>;

export type Waiting = { id: string; answers: ProgramAnswers; draft: ProgramDraft; createdAt: string };
export type CoachProgramReply = { state: string; left?: number; waiting?: Waiting | null; lastAnswers?: ProgramAnswers | null };

const json = { 'Content-Type': 'application/json' };

export async function readCoachProgram(idToken: TokenSource): Promise<CoachProgramReply> {
  try {
    const res = await api(idToken, '/api/coach/program');
    return (await res.json()) as CoachProgramReply;
  } catch {
    return { state: 'error' };
  }
}

/** Writes a program from the answers, or changes the waiting draft as asked. */
export async function writeCoachProgram(idToken: TokenSource, body: { answers: ProgramAnswers; today: string } | { change: { id: string; ask: string }; today: string }): Promise<CoachProgramReply> {
  try {
    const res = await api(idToken, '/api/coach/program', { method: 'POST', headers: json, body: JSON.stringify(body) });
    return (await res.json()) as CoachProgramReply;
  } catch {
    return { state: 'error' };
  }
}

/** Don't keep it: the draft fades and isn't offered again. */
export async function fadeCoachProgram(idToken: TokenSource, id: string): Promise<void> {
  try {
    await api(idToken, '/api/coach/program', { method: 'PATCH', headers: json, body: JSON.stringify({ id, status: 'faded' }) });
  } catch {
    // Nothing to do: a draft left waiting is offered again next time.
  }
}
