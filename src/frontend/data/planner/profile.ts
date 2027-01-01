// What a person said in "Customize your experience": one row each, in profiles.

import { supabase } from '../supabase';
import type { Profile } from '@moonshot/core/types';
import { ok } from './db';

export { toProfile } from '@moonshot/core/plan/convert';

// Writes it whole: the first time a new row, after that the same one again.
export const saveProfile = (p: Profile) =>
  ok(
    supabase.from('profiles').upsert(
      { name: p.name?.trim().slice(0, 40) || null, trains: p.trains, equipment: p.equipment, days: p.days, minutes: p.minutes, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' },
    ),
  );
