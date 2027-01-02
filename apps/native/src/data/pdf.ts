import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { alpha, nativeTheme } from '@moonshot/design-system/native';
import { pdfName, programPdf } from '@moonshot/core/programPdf';
import type { SharedProgram } from '@moonshot/core/sharedProgram';

// Save as PDF on the phone (programs spec, rule 32): the same PDF the web app makes (core programPdf.ts draws it, in
// the design system's own colors), written where the phone keeps passing files and handed to Android's share sheet.

export async function savePdf(name: string, program: SharedProgram): Promise<void> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const c = nativeTheme('light', 'pink').colors;
  const bytes = await programPdf({ PDFDocument, StandardFonts, rgb }, { ink: c.ink, muted: c.muted, accentDeep: c.accentDeep, accentTint: c.accentTint, mist: c.mist, lineStrength: alpha[1] }, name, program);
  const f = new File(Paths.cache, pdfName(name));
  if (f.exists) f.delete();
  f.create();
  f.write(bytes);
  await Sharing.shareAsync(f.uri, { mimeType: 'application/pdf', dialogTitle: name, UTI: 'com.adobe.pdf' });
}
