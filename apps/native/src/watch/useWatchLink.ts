import { useEffect, useRef } from 'react';
import { WATCH_APP_ID, watchChanged, watchMessage, watchPressFits, watchPressOf, watchScreen, watchWords, type WatchInput, type WatchPress, type WatchScreen } from '@moonshot/core/watch/screen';
import { onWatchPress, sendToWatch, startWatch, watchAvailable } from '../../modules/garmin-watch';

// The workout page's link to the fenix 7 (watch-app spec, rule 0): what the page shows goes to the watch whenever it
// changes, and the watch's presses do what the page's own buttons do, so either one controls the workout and each
// follows the other. The page fills the ref on every draw; this sends only on a change, never each second (rule 4).

export type WatchLink = {
  input: WatchInput['session'];
  act: Partial<Record<WatchPress, () => void>>;
};

export function useWatchLink(ref: React.MutableRefObject<WatchLink | null>) {
  const last = useRef<WatchScreen | null>(null);
  const shown = useRef<WatchScreen | null>(null);
  // Just finished: the watch says Workout sealed as the page goes (rule 7).
  const sealed = useRef<{ name: string; minutes: number } | null>(null);

  useEffect(() => {
    if (!watchAvailable) return;
    startWatch(WATCH_APP_ID);
    const off = onWatchPress((message) => {
      // The watch app just opened: send it the screen again.
      if (message === 'hello' || (message && typeof message === 'object' && (message as { hello?: unknown }).hello)) {
        last.current = null;
        return;
      }
      const press = watchPressOf(message);
      const link = ref.current;
      const screen = shown.current;
      if (!press || !link || !screen || !watchPressFits(screen, press)) return;
      link.act[press]?.();
    });
    return () => {
      off();
      // Leaving the page: Workout sealed if it was just finished, else back to "Start a workout on your phone".
      const done = sealed.current;
      const end: WatchScreen = done ? { k: 'sealed', name: done.name, minutes: done.minutes, line: watchWords.write } : watchScreen({ session: null, now: Date.now() });
      sendToWatch(watchMessage(end, Date.now()));
    };
  }, [ref]);

  // Every draw: work out the watch's screen and send it if it changed.
  useEffect(() => {
    if (!watchAvailable) return;
    const link = ref.current;
    const now = Date.now();
    const screen = watchScreen({ session: link ? link.input : null, now });
    shown.current = screen;
    if (!watchChanged(last.current, screen)) return;
    if (sendToWatch(watchMessage(screen, now))) last.current = screen;
  });

  return { seal: (name: string, minutes: number) => (sealed.current = { name, minutes }) };
}
