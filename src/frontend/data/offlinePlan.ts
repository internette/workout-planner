// The plan as last read from the database, kept on this device per account, so the app can open with no connection
// (the service worker in public/sw.js keeps the page itself). It's the raw rows, not the built plan: building it again
// from them works out "today" afresh. Kept in IndexedDB, as it's too big for localStorage on a full account.

const DB_NAME = 'moonshot';
const STORE = 'plan';

export type SavedPlan<T> = { rows: T; at: number };

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('No IndexedDB'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest | void): Promise<T | undefined> {
  return open().then(
    (db) =>
      new Promise<T | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => {
          db.close();
          resolve(req ? (req.result as T) : undefined);
        };
        tx.onerror = tx.onabort = () => {
          db.close();
          reject(tx.error);
        };
      }),
  );
}

/** Keeps the rows just read. Storage can be off or full: then nothing is kept, and the app just needs a connection. */
export function savePlan<T>(key: string, rows: T): Promise<void> {
  if (!key) return Promise.resolve();
  const saved: SavedPlan<T> = { rows, at: Date.now() };
  return run<void>('readwrite', (s) => s.put(saved, key)).then(
    () => undefined,
    () => undefined,
  );
}

/** The rows last kept for this account, and when, or null. */
export function readPlan<T>(key: string): Promise<SavedPlan<T> | null> {
  if (!key) return Promise.resolve(null);
  return run<SavedPlan<T>>('readonly', (s) => s.get(key)).then(
    (r) => (r && typeof r === 'object' && 'rows' in r ? r : null),
    () => null,
  );
}

/** Signing out: the plan kept for this account goes, and the page the worker kept (it has the person's name in it). */
export function forgetPlan(key: string): Promise<void> {
  try {
    navigator.serviceWorker?.controller?.postMessage({ type: 'signedOut' });
  } catch {
    // No worker: nothing kept there.
  }
  if (!key) return Promise.resolve();
  return run<void>('readwrite', (s) => s.delete(key)).then(
    () => undefined,
    () => undefined,
  );
}

/** Tells the worker which build files this page loaded, so files of older builds can go. */
export function keepBuildFiles() {
  try {
    const sw = navigator.serviceWorker?.controller;
    if (!sw || typeof performance === 'undefined') return;
    const urls = performance
      .getEntriesByType('resource')
      .map((e) => e.name)
      .filter((u) => u.startsWith(window.location.origin + '/_next/static/'));
    if (urls.length) sw.postMessage({ type: 'keep', urls });
  } catch {
    // Nothing kept is pruned; the cache just grows a little.
  }
}
