// Getting a photo ready to send: shrunk so its longest side is at most `max` pixels and saved as a JPEG, which keeps
// it well under the server's limit and quick to upload on a phone. Also turns an iPhone photo into something the
// coach can read.

/** The photo as base64 JPEG (without the "data:" prefix). Throws when the browser can't open it. */
export async function shrinkPhoto(file: File, max = 1280): Promise<{ data: string; type: 'image/jpeg' }> {
  const img = await load(file);
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Couldn’t open that photo.');
  ctx.drawImage(img.source, 0, 0, w, h);
  if ('close' in img.source) img.source.close();
  const url = canvas.toDataURL('image/jpeg', 0.82);
  return { data: url.slice(url.indexOf(',') + 1), type: 'image/jpeg' };
}

type Loaded = { source: ImageBitmap | HTMLImageElement; width: number; height: number };

async function load(file: File): Promise<Loaded> {
  // createImageBitmap turns the photo the right way up (from its camera orientation) where it's supported.
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: bmp, width: bmp.width, height: bmp.height };
    } catch {
      // Falls back to an <img>, which opens more kinds of photo on some browsers.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const el = new Image();
    el.src = url;
    await el.decode();
    return { source: el, width: el.naturalWidth, height: el.naturalHeight };
  } catch {
    throw new Error('Couldn’t open that photo.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
