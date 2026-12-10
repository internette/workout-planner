'use client';

import { useEffect } from 'react';

/**
 * Registers the worker in public/sw.js, which lets the app open with no connection and lets Chrome offer to install it. Production
 * only: in development a worker sits between the page and the dev server, and the install prompt is not wanted there.
 */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  }, []);
  return null;
}
