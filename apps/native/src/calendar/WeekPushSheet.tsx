import { useState } from 'react';
import { Text, View } from 'react-native';
import { PUSH_WEEKS } from '@moonshot/core/programs';
import { isDone } from '@moonshot/core/streak/now';
import { weekPushPlan, weekPushSheet } from '@moonshot/core/weekPush';
import type { Model } from '@moonshot/core/types';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { StepperRow } from '../ui/Stepper';
import { useTheme } from '../ui/theme';
import { Body, Micro } from '../ui/Type';

// Push this week back, as the web's sheet (calendar spec, rules 16a–16e): **How long** (1 to 4 weeks) and **What
// moves**, each workout still to do from its day to its new one, how many, when each program now ends, and which
// repeats are skipped. The words and what moves are the web's, from core weekPush.ts; saving goes through the server.

const addDays = (iso: string, n: number) => {
  const [y, m, d] = iso.split('-').map(Number);
  const x = new Date(y, m - 1, d + n);
  return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
};

/** What pushing the week from `startIso` back `weeks` weeks would do, from the plan. */
export function weekPushOf(model: Model, startIso: string, weeks: number) {
  const endIso = addDays(startIso, 6);
  const entries = model.entries
    .filter((e) => e.iso >= startIso && e.iso <= endIso)
    .map((e) => ({ id: e.av.id as string, iso: e.iso, name: e.av.name, done: isDone(model, e.av), runId: e.av.program?.runId || null, repeat: !!e.av.series }));
  const plan = weekPushPlan(entries, startIso, weeks);
  const runs = plan.runs.map((r) => model.programRuns.find((x) => x.id === r.runId)).filter((r): r is NonNullable<typeof r> => !!r);
  return weekPushSheet(plan, weeks, runs);
}

export function WeekPushSheet(o: { open: boolean; model: Model; startIso: string; onClose: () => void; onSave: (weeks: number) => Promise<string | null> }) {
  const t = useTheme();
  const [weeks, setWeeks] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const w = weekPushOf(o.model, o.startIso, weeks);
  const set = (n: number) => setWeeks(Math.min(PUSH_WEEKS.max, Math.max(PUSH_WEEKS.min, n)));
  const close = () => {
    setWeeks(1);
    setError('');
    o.onClose();
  };
  const save = async () => {
    setBusy(true);
    setError('');
    const problem = await o.onSave(weeks);
    setBusy(false);
    if (problem) return setError(problem);
    setWeeks(1);
  };
  return (
    <Sheet open={o.open} onClose={close} title="Push this week back">
      <View style={{ marginTop: t.space[4] }}>
        <StepperRow
          label="How long"
          unit={weeks === 1 ? 'week' : 'weeks'}
          value={String(weeks)}
          onChange={(x) => (/^[1-4]$/.test(x) ? set(Number(x)) : undefined)}
          onLess={() => set(weeks - 1)}
          onMore={() => set(weeks + 1)}
          lessAria="Fewer weeks"
          moreAria="More weeks"
        />
      </View>
      <Micro style={{ marginTop: t.space[5] }}>What moves</Micro>
      <View style={{ marginTop: t.space[2], gap: t.space[2] }}>
        {w.moves.map((m) => (
          <View key={m.key} accessible accessibilityLabel={m.name + ', ' + m.from + ' to ' + m.to} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: t.space[3] }}>
            <Body style={{ flex: 1 }}>{m.name}</Body>
            <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{m.from + ' → ' + m.to}</Text>
          </View>
        ))}
      </View>
      <Body tone="slate" style={{ marginTop: t.space[3] }}>
        {w.summary}
      </Body>
      {w.programs.map((p) => (
        <Body key={p} tone="muted" style={{ marginTop: t.space[2] }}>
          {p}
        </Body>
      ))}
      {w.skips ? (
        <Body tone="muted" style={{ marginTop: t.space[2] }}>
          {w.skips}
        </Body>
      ) : null}
      {error ? <Body style={{ color: t.colors.danger, marginTop: t.space[3] }}>{error}</Body> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[5] }}>
        <Button variant="quiet" label="Cancel" onPress={close} />
        <View style={{ flex: 1 }}>
          <Button label={w.saveLabel} busy={busy} disabled={!w.canSave} onPress={save} />
        </View>
      </View>
    </Sheet>
  );
}
