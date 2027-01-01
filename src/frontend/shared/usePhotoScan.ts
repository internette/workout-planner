'use client';
// Reading a photo of equipment with the coach (POST /api/coach/scan), for Add exercise's "From a photo" and the swap
// sheet's "Scan another machine": the photo on screen, whether it's being read, what went wrong in plain words, and
// how many coach requests are left today. The photo is shrunk on the phone, sent once and not kept.
import { useEffect, useState } from 'react';
import { readScanAnswer, SCAN_FAILED, type PhotoScan } from '@moonshot/core/coach/scanWords';
import { shrinkPhoto } from './photo';

export type { PhotoScan, ScanExercise } from '@moonshot/core/coach/scanWords';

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
      const answer = readScanAnswer(await res.json().catch(() => null), fallback);
      if (answer.left != null) setLeft(answer.left);
      if (answer.scan) return onScan(answer.scan);
      setProblem(answer.problem);
    } catch {
      setProblem(SCAN_FAILED);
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
