import { Platform } from 'react-native';
import { nativeTheme } from '@moonshot/design-system/native';
import { isoOf } from '@moonshot/core/helpers';
import type { Model } from '@moonshot/core/types';
import { widgetToday, type WidgetToday } from '@moonshot/core/widget/today';
import type { WidgetColors } from './TodayWidget';

// Gives the home screen widget what to show (phone-app spec, rule 28): today and the six days after, worked out from
// the plan the app has, each time it changes. Signed out, it asks to sign in and shows nothing of the plan.

const colors = (theme: 'light' | 'dark'): WidgetColors => {
  const c = nativeTheme(theme, 'pink').colors;
  return { canvas: c.canvas, surface: c.surface, ink: c.ink, slate: c.slate, muted: c.muted, outline: c.outline, accent: c.accent, accentDeep: c.accentDeep, accentTint: c.accentTint, mist: c.mist };
};

/** What the widget is given: pure, so it's tested without a phone. */
export function widgetProps(model: Model | null, today: Date, signedOut = !model) {
  const days: Record<string, WidgetToday> = {};
  if (model)
    for (let i = 0; i < 7; i++) {
      const iso = isoOf(new Date(today.getFullYear(), today.getMonth(), today.getDate() + i));
      days[iso] = widgetToday(model, iso);
    }
  return { days, light: colors('light'), dark: colors('dark'), signedOut };
}

let last = '';
/** Sends it to the widget, only when it changed. */
export function updateWidget(model: Model | null, signedOut: boolean, today = new Date()) {
  if (Platform.OS !== 'android') return;
  const props = widgetProps(signedOut ? null : model, today, signedOut);
  const key = JSON.stringify(props);
  if (key === last) return;
  last = key;
  try {
    // Loaded here, so the app still runs on a build made before the widget was added.
    const TodayWidget = require('./TodayWidget').default;
    TodayWidget.updateSnapshot(props);
  } catch {
    // No widget in this build.
  }
}
