'use client';
// Reading a photo of equipment with the coach (POST /api/coach/scan), for Add exercise's "From a photo" and the swap
// sheet's "Scan another machine": the photo on screen, whether it's being read, what went wrong in plain words, and
// how many coach requests are left today. The photo is shrunk on the phone, sent once and not kept.
import { useEffect, useState } from 'react';
import { shrinkPhoto } from './photo';

/** One exercise for the equipment, as the server sends it: from the Spellbook (`known`) or new. */
export type ScanExercise = { name: string; known: boolean; areas: string[]; muscles: string[]; equipment: string[]; how: string };
export type PhotoScan = { equipment: string[]; what: string; exercises: ScanExercise[] };

/** What each answer from the server means for the person. `fallback` is what they can do instead, if anything. */
const trouble = (fallback: string): Record<string, string> => ({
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
const FAILED = 'Couldn’t reach the coach. Check your connection and try again.';

/** `fallback` finishes "Try a closer photo, or …", such as "pick it from the list". */
export function usePhotoScan(onScan: (scan: PhotoScan) => void, fallback = '') {
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [left, setLeft] = useState<number | null>(null);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo);
  }, [photo]);

  /** Shows the photo and asks the coach about it; `area` puts that area's exercises first. */
  const read = async (file: File, area: string | null) => {
    setPhoto(URL.createObjectURL(file));
    setProblem('');
    setBusy(true);
    try {
      const shrunk = await shrinkPhoto(file).catch(() => null);
      if (!shrunk) return setProblem('Couldn’t open that photo. Try another one.');
      const res = await fetch('/api/coach/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photo: shrunk.data, type: shrunk.type, area }),
      });
      const body = await res.json().catch(() => null);
      if (typeof body?.left === 'number') setLeft(body.left);
      if (body?.state === 'ok' && body.scan) return onScan(body.scan as PhotoScan);
      setProblem(trouble(fallback)[body?.state] ?? FAILED);
    } catch {
      setProblem(FAILED);
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setPhoto(null);
    setProblem('');
  };

  return { photo, busy, problem, setProblem, left, online, read, reset };
}
