import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { readScanAnswer, SCAN_FAILED, type PhotoScan } from '@moonshot/core/coach/scanWords';
import { api } from '../api';

// Reading a photo of a machine with the coach, for the swap sheet's "Scan another machine" (live-workout spec, rule
// 32; phone-app spec, rule 27): the same server route and words as the web. The photo is shrunk on the phone (longest
// side 1280 px, JPEG), sent once and not kept.

export type Picked = { uri: string; width: number; height: number };

/** The camera or the photo library; null when the person backs out or says no to the camera. */
export async function pickPhoto(from: 'camera' | 'library'): Promise<Picked | 'denied' | null> {
  if (from === 'camera') {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) return 'denied';
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsEditing: false };
  const r = from === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (r.canceled || !r.assets?.length) return null;
  const a = r.assets[0];
  return { uri: a.uri, width: a.width, height: a.height };
}

/** The photo as base64 JPEG, its longest side at most `max` pixels, as the web's shrinkPhoto. */
export async function shrink(p: Picked, max = 1280): Promise<string> {
  const ctx = ImageManipulator.manipulate(p.uri);
  if (Math.max(p.width, p.height) > max) ctx.resize(p.width >= p.height ? { width: max } : { height: max });
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.82, base64: true });
  if (!out.base64) throw new Error('Couldn’t open that photo.');
  return out.base64;
}

/** Asks the coach about the photo; `area` puts that area's exercises first. */
export async function askScan(idToken: () => Promise<string | null>, data: string, area: string | null, fallback: string): Promise<{ scan: PhotoScan | null; problem: string; left: number | null }> {
  try {
    const res = await api(idToken, '/api/coach/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ photo: data, type: 'image/jpeg', area }),
    });
    return readScanAnswer(await res.json().catch(() => null), fallback);
  } catch {
    return { scan: null, problem: SCAN_FAILED, left: null };
  }
}
