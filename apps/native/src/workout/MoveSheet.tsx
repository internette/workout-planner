import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { entryPatch } from '@moonshot/core/plan/convert';
import { moveDayWords } from '@moonshot/core/session/moveDay';
import type { Model } from '@moonshot/core/types';
import type { SupabaseClient } from '@supabase/supabase-js';
import { sendSave } from '../data/sessions';
import { Button } from '../ui/Button';
import { DateField } from '../ui/DateField';
import { Sheet } from '../ui/Sheet';
import { useTheme } from '../ui/theme';
import { Body } from '../ui/Type';

// Moving a workout from its page, as the web's (calendar spec, rule 23): before it starts, its date line says
// **Move ⌄** and opens this, with the day to move it to, what happens, **Cancel** and **Move it**. Needs a
// connection, as Do it today does.

/** The date line, as a chip that opens the Move sheet. */
export function MoveDayLine({ label, today, onPress }: { label: string; today: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={'Move workout. On ' + label + (today ? ', today' : '')}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'baseline', gap: t.space[2], minHeight: 44, marginTop: t.space[4], paddingVertical: t.space[2], borderTopWidth: 1, borderBottomWidth: 1, borderColor: t.colors.line }}
    >
      <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{label}</Text>
      {today ? <Body tone="accent" bold>Today</Body> : null}
      <Text style={{ marginLeft: 'auto', color: t.colors.accent, fontSize: t.text.base, fontWeight: t.weight.semibold }}>Move ⌄</Text>
    </Pressable>
  );
}

export function MoveSheet(o: {
  open: boolean;
  onClose: () => void;
  db: SupabaseClient;
  model: Model;
  id: string;
  name: string;
  program?: { name: string } | null;
  fromIso: string;
  /** Once it's saved: the notice to show. */
  moved: (text: string) => void;
}) {
  const t = useTheme();
  const [to, setTo] = useState(o.fromIso);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const words = moveDayWords({ name: o.name, program: o.program, fromIso: o.fromIso, toIso: to, entries: o.model.entries });
  const close = () => {
    setTo(o.fromIso);
    setError('');
    o.onClose();
  };
  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await sendSave(o.db, { table: 'plan_entries', id: o.id, patch: entryPatch({ moveTo: to }) });
      setBusy(false);
      o.moved(words.moved);
    } catch {
      setBusy(false);
      setError('This needs a connection. Try again when you have signal.');
    }
  };
  return (
    <Sheet open={o.open} onClose={close} title={words.title}>
      <View style={{ gap: t.space[3], marginTop: t.space[4] }}>
        <View style={{ borderWidth: 1, borderColor: t.colors.outline, borderRadius: t.radius.md, paddingHorizontal: t.space[3] }}>
          <Text style={{ color: t.colors.muted, fontSize: t.text.sm, marginTop: t.space[2] }}>Day</Text>
          <DateField label="Day" value={to} onChange={setTo} />
        </View>
        <Body tone="muted">{words.note}</Body>
        {error ? <Body style={{ color: t.colors.danger }}>{error}</Body> : null}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[5] }}>
        <Button variant="quiet" label="Cancel" onPress={close} />
        <View style={{ flex: 1 }}>
          <Button label="Move it" busy={busy} disabled={!words.canSave} onPress={save} />
        </View>
      </View>
    </Sheet>
  );
}
