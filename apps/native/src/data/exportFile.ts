import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** Writes the file where the phone keeps passing files, then opens Android's share sheet to save or send it. */
export async function shareFile(name: string, text: string, mimeType: string, title: string): Promise<void> {
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  f.create();
  f.write(text);
  await Sharing.shareAsync(f.uri, { mimeType, dialogTitle: title });
}
