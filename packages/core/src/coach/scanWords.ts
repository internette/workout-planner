// What reading a photo of equipment with the coach (POST /api/coach/scan) answers, and what each answer means for the
// person, for Add exercise's "From a photo" and the swap sheet's "Scan another machine" (coach spec; live-workout spec,
// rule 32). Shared by the web app and the phone app.

/** One exercise for the equipment, as the server sends it: from the Spellbook (`known`) or new. */
export type ScanExercise = { name: string; known: boolean; areas: string[]; muscles: string[]; equipment: string[]; how: string };
export type PhotoScan = { equipment: string[]; what: string; exercises: ScanExercise[] };

export const SCAN_FAILED = 'Couldn’t reach the coach. Check your connection and try again.';

/** What each answer from the server means for the person. `fallback` is what they can do instead, if anything. */
export const scanTrouble = (fallback: string): Record<string, string> => ({
  unclear: 'Couldn’t tell what this is. Try a closer photo' + (fallback ? ', or ' + fallback : '') + '.',
  limit: 'That’s all your coach requests for today.' + (fallback ? ' You can ' + fallback + ' instead.' : ' Try a photo tomorrow.'),
  off: 'Reading photos is off for your account.' + (fallback ? ' You can ' + fallback + ' instead.' : ''),
  not_configured: 'The coach isn’t set up, so photos can’t be read.' + (fallback ? ' You can ' + fallback + ' instead.' : ''),
  not_ready: 'The coach isn’t set up yet, so photos can’t be read.' + (fallback ? ' You can ' + fallback + ' instead.' : ''),
  refused: 'The coach couldn’t help with this photo. Try another one.',
  busy: 'The coach is busy right now. Try again in a minute.',
  bad_photo: 'Couldn’t send that photo. Try another one.',
  signed_out: 'You’ve been signed out. Sign in again to read a photo.',
});

/** The server's answer read: the equipment and its exercises, or the words for what went wrong; and how many coach
 * requests are left today, when it says. */
export function readScanAnswer(body: unknown, fallback: string): { scan: PhotoScan | null; problem: string; left: number | null } {
  const b = body as { state?: string; scan?: PhotoScan; left?: number } | null;
  const left = typeof b?.left === 'number' ? b.left : null;
  if (b?.state === 'ok' && b.scan) return { scan: b.scan, problem: '', left };
  return { scan: null, problem: (b?.state && scanTrouble(fallback)[b.state]) || SCAN_FAILED, left };
}
