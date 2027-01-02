import { api } from '../api';

// A program's buttons (programs spec, rules 10–13 and 15–22), through the server route /api/program, which runs the
// web's own saving signed in as the person: Start program, Change start, Push it back (and its Undo) and End program.

type TokenSource = () => Promise<string | null>;

async function post<T>(idToken: TokenSource, body: object): Promise<T | null> {
  try {
    const res = await api(idToken, '/api/program', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

export const moveRun = (idToken: TokenSource, programId: string, runId: string, startIso: string, todayIso: string) =>
  post<{ first: string | null; count: number } | { gone: true }>(idToken, { do: 'move', programId, runId, startIso, todayIso });

export const pushRun = (idToken: TokenSource, runId: string, from: string, weeks: number) =>
  post<{ pushId: string | null; ids: string[]; count: number; first: string | null }>(idToken, { do: 'push', runId, from, weeks });

export const undoPush = (idToken: TokenSource, pushId: string, ids: string[], weeks: number) => post<{ ok: true }>(idToken, { do: 'undoPush', pushId, ids, weeks });

export const endRun = (idToken: TokenSource, runId: string, todayIso: string) => post<{ ok: true }>(idToken, { do: 'end', runId, todayIso });

/** Start program: the day, block and days it moves to (null when it stays on its own), and whether its lifts take their last numbers. */
export const startProgram = (
  idToken: TokenSource,
  send: { programId: string; date: string; block: number; days: number[] | null; useLast: boolean; todayIso: string },
) =>
  post<{ id: string; first: string | null; count: number; text: string } | { gone: true } | { error: string; why?: string }>(idToken, { do: 'start', ...send });

/** Customize your experience's Start this program: the server picks the program again from the answers and starts it. */
export const setupStart = (
  idToken: TokenSource,
  send: { trains: string[]; equipment: string[] | null; days: number[]; minutes: number; start: string; todayIso: string },
) => post<{ name: string; count: number; first: string | null } | { gone: true }>(idToken, { do: 'setup', ...send });

/** Make it a program (rule 27): the choices made on the scan; the server works the scan out again from the plan. */
export const programFromCalendar = (
  idToken: TokenSource,
  send: { off: string[]; name: string | null; blockNames: string[] | null; keep: boolean; date: string; endSeries: boolean; todayIso: string },
) => post<{ programId: string; count: number; first: string | null; text: string } | { gone: true }>(idToken, { do: 'fromCalendar', ...send });
