import { requireOptionalNativeModule, type EventSubscription } from 'expo-modules-core';

// The phone's side of the fenix 7 watch app (watch-app spec), through Garmin Connect. Does nothing on a build made
// before this was added, or on a phone without Garmin Connect.
type Native = {
  start(appId: string): void;
  send(message: Record<string, string | number | boolean>): boolean;
  addListener(event: 'onPress', fn: (e: { message: unknown }) => void): EventSubscription;
  addListener(event: 'onState', fn: (e: { state: 'ready' | 'no-garmin-connect' | 'error' }) => void): EventSubscription;
};
const Watch = requireOptionalNativeModule<Native>('GarminWatch');

export const watchAvailable = !!Watch;

export function startWatch(appId: string) {
  try {
    Watch?.start(appId);
  } catch {
    // No watch link on this build.
  }
}

export function sendToWatch(message: Record<string, string | number | boolean>): boolean {
  try {
    return Watch ? Watch.send(message) : false;
  } catch {
    return false;
  }
}

export function onWatchPress(fn: (message: unknown) => void): () => void {
  if (!Watch) return () => {};
  const sub = Watch.addListener('onPress', (e) => fn(e.message));
  return () => sub.remove();
}
