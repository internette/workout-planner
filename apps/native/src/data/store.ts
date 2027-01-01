import { File, Paths } from 'expo-file-system';

// The phone's own storage for what it keeps (see kept.ts): one JSON file each, in the app's documents folder, which
// Android keeps until the app is removed. Storage can fail or be full: then nothing is kept, and the app just needs a
// connection, as before.

const fileOf = (name: string) => new File(Paths.document, name + '.json');

export async function keep(name: string, value: unknown): Promise<void> {
  try {
    await fileOf(name).write(JSON.stringify(value));
  } catch {
    // Not kept this time.
  }
}

export async function readKept(name: string): Promise<unknown> {
  try {
    const f = fileOf(name);
    return f.exists ? JSON.parse(await f.text()) : null;
  } catch {
    return null;
  }
}

export function forget(name: string): void {
  try {
    const f = fileOf(name);
    if (f.exists) f.delete();
  } catch {
    // Already gone.
  }
}
