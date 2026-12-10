// Handing a file the app made to the person: on a phone or tablet, the share sheet (to send it, or save it to Files);
// everywhere else, a download. Desktop Chrome and Safari take files in the share sheet too, but there it should just
// download.

/** A phone or tablet. */
export const isMobile = () =>
  window.matchMedia('(pointer: coarse) and (hover: none)').matches ||
  (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData?.mobile === true;

/** Hands the file over. Resolves once it's out, or the share sheet was closed. */
export async function saveFile(file: File, title: string) {
  if (isMobile() && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return;
    } catch (e: any) {
      if (e?.name === 'AbortError') return;
      // Refused (the tap was too long ago, say): download it instead.
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
