import { Alert } from 'react-native';
import { dayShort, idOf } from '@moonshot/core/helpers';
import { entryPatch } from '@moonshot/core/plan/convert';
import type { Model } from '@moonshot/core/types';
import type { SupabaseClient } from '@supabase/supabase-js';
import { sendSave } from '../data/sessions';

// Do it today (live-workout rule 42; calendar's "Do it today instead"): the workout moves to today, asking first when
// it's already there, since moving this one too would put it there twice. Needs a connection, as on the web.

/** Asks if needed, then moves it: `moved(text)` once saved, `failed()` if it didn't go through. */
export function doItToday(o: { db: SupabaseClient; model: Model; id: string; todayIso: string; moved: (text: string) => void; failed: () => void }) {
  const at = o.model.entries.find((x) => idOf(x.av) === o.id);
  if (!at) return;
  const name = at.av.name;
  const move = () =>
    sendSave(o.db, { table: 'plan_entries', id: o.id, patch: entryPatch({ moveTo: o.todayIso }) }).then(
      () => o.moved('“' + name + '” moved to today.'),
      o.failed,
    );
  const twice = o.model.entries.some((x) => x.iso === o.todayIso && x.av.name === name && idOf(x.av) !== o.id);
  if (!twice) return move();
  const [y, m, d] = at.iso.split('-').map(Number);
  Alert.alert('“' + name + '” is already on today', 'Moving this one to today too puts it there twice.', [
    { text: 'Leave it on ' + dayShort(new Date(y, m - 1, d)) + ' ' + d, style: 'cancel' },
    { text: 'Move it to today', onPress: move },
  ]);
}
