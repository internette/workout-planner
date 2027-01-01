import { Platform } from 'react-native';
import { nativeTheme } from '@moonshot/design-system/native';
import { isoOf } from '@moonshot/core/helpers';
import type { Model } from '@moonshot/core/types';
import { idOf, toMinutes } from '@moonshot/core/helpers';
import { widgetToday, type WidgetToday } from '@moonshot/core/widget/today';
import { widgetLive } from '@moonshot/core/widget/live';
import type { LiveState } from '@moonshot/core/session/live';
import type { WidgetColors, WidgetLiveProps } from './TodayWidget';
import { settingsNow } from '../data/settings';

// Gives the home screen widget what to show (phone-app spec, rule 28): today and the six days after, worked out from
// the plan the app has, each time it changes. Signed out, it asks to sign in and shows nothing of the plan.

const colors = (theme: 'light' | 'dark'): WidgetColors => {
  const c = nativeTheme(theme, settingsNow().accent).colors;
  return { canvas: c.canvas, surface: c.surface, ink: c.ink, slate: c.slate, muted: c.muted, outline: c.outline, accent: c.accent, accentDeep: c.accentDeep, accentTint: c.accentTint, mist: c.mist };
};

/** What the widget is given: pure, so it's tested without a phone. */
/** Today's workout under way (its clock on, not finished), as the widget shows it, with nothing done on the widget yet. */
export function widgetLiveFor(model: Model, lives: Record<string, LiveState>, now: number): WidgetLiveProps | null {
  const todayIso = isoOf(new Date(now));
  for (const e of model.entries) {
    if (e.iso !== todayIso) continue;
    const id = idOf(e.av);
    const s = lives[id];
    const finished = !!e.av.actual && toMinutes(e.av.actual.hrs, e.av.actual.mins) > 0;
    if (!s || !s.clock || finished || e.av.ride) continue;
    const v = widgetLive(id, e.av.name, model.EXV[e.av.exKey] || [], s, now, !!model.setLogReady);
    if (v) return { ...v, at: 0, pressed: [] };
  }
  return null;
}

export function widgetProps(model: Model | null, today: Date, signedOut = !model, live: WidgetLiveProps | null = null) {
  const days: Record<string, WidgetToday> = {};
  if (model)
    for (let i = 0; i < 7; i++) {
      const iso = isoOf(new Date(today.getFullYear(), today.getMonth(), today.getDate() + i));
      days[iso] = widgetToday(model, iso);
    }
  return { live: signedOut ? null : live, days, light: colors('light'), dark: colors('dark'), signedOut };
}

let last = '';
/** Sends it to the widget, only when it changed. */
/** `force`: send it even if it looks the same, as after Done set presses were taken, so they're never taken twice. */
export function updateWidget(model: Model | null, signedOut: boolean, live: WidgetLiveProps | null, force = false, today = new Date()) {
  if (Platform.OS !== 'android') return;
  const props = widgetProps(signedOut ? null : model, today, signedOut, live);
  const key = JSON.stringify(props);
  if (key === last && !force) return;
  last = key;
  try {
    // Loaded here, so the app still runs on a build made before the widget was added.
    const TodayWidget = require('./TodayWidget').default;
    TodayWidget.updateSnapshot(props);
  } catch {
    // No widget in this build.
  }
}

/** Done set (or another control) pressed on the widget while the app is running; returns a function that stops listening. */
export function addWidgetListener(fn: (target: string) => void): () => void {
  if (Platform.OS !== 'android') return () => {};
  try {
    const { addUserInteractionListener } = require('expo-widgets');
    const sub = addUserInteractionListener((e: { source: string; target: string }) => e.source === 'Today' && fn(e.target));
    return () => sub.remove();
  } catch {
    return () => {};
  }
}
