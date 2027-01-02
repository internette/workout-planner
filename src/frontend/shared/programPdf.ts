// A program as a PDF, made in the browser (core programPdf.ts draws it, shared with the phone) and handed over: the
// share sheet on a phone, else a download. pdf-lib loads only when one is made.

import { alpha, colors } from '@moonshot/design-system/colors';
import { pdfName, programPdf as draw } from '@moonshot/core/programPdf';
import type { SharedProgram } from '@moonshot/core/sharedProgram';
import { saveFile } from './saveFile';

export { pdfName };

/** The PDF's bytes, for a program called `name`. */
export async function programPdf(name: string, program: SharedProgram): Promise<Uint8Array> {
  const palette = { ink: colors.ink, muted: colors.muted, accentDeep: colors.accentDeep, accentTint: colors.accentTint, mist: colors.mist, lineStrength: parseFloat(alpha[1].value) / 100 };
  return draw(await import('pdf-lib'), palette, name, program);
}

/** Makes the PDF and hands it over (see saveFile): the share sheet on a phone, else a download. */
export async function savePdf(name: string, program: SharedProgram) {
  const bytes = await programPdf(name, program);
  await saveFile(new File([bytes], pdfName(name), { type: 'application/pdf' }), name);
}
