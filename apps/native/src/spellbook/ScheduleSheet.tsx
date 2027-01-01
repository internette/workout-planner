import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { DOW3 } from '@moonshot/core/constants';
import { isoOf } from '@moonshot/core/helpers';
import { lastAskVals } from '@moonshot/core/lastAsk';
import { REPEAT_WEEKS, toggleDay } from '@moonshot/core/schedule';
import { scheduleSheet, type ScheduleChoice } from '@moonshot/core/spellbook/addToCalendar';
import type { Model } from '@moonshot/core/types';
import { api } from '../api';
import { Button } from '../ui/Button';
import { DateField } from '../ui/DateField';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Sheet, SwitchRow } from '../ui/Sheet';
import { useTheme } from '../ui/theme';

// A workout's "Add to calendar", as the web's (spellbook spec, rules 15 and 17): the day it starts on (today to begin
// with), the weekdays, Repeat weekly for 4, 8 or 12 weeks, "Log it as done" for a day gone by, and what it will add.
// "Pick up where you left off?" comes first when a lift was different last time. It needs a connection: the server
// saves it with the web app's own code, then the plan is read again.

const WEEKS = [...REPEAT_WEEKS].reverse().map(String);

export function ScheduleSheet({
  model,
  id,
  open,
  onClose,
  onAdded,
  idToken,
  startIso,
}: {
  model: Model;
  id: string;
  open: boolean;
  onClose: () => void;
  onAdded: (text: string, dayIso: string) => void;
  idToken: () => Promise<string | null>;
  /** The day it starts on to begin with: today unless given (New workout's day). */
  startIso?: string;
}) {
  const t = useTheme();
  const [choice, setChoice] = useState<ScheduleChoice>({ date: startIso || isoOf(new Date()), repeat: false });
  const [asking, setAsking] = useState(false);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const v = useMemo(() => scheduleSheet(model, id, choice, new Date()), [model, id, choice]);
  if (!v) return null;
  const set = (patch: Partial<ScheduleChoice>) => setChoice({ ...choice, ...patch });
  const close = () => {
    if (busy) return;
    setAsking(false);
    setMore(false);
    setError('');
    setChoice({ date: startIso || isoOf(new Date()), repeat: false });
    onClose();
  };
  const add = async (withLast: boolean) => {
    if (busy || !v.canAdd) return;
    setBusy(true);
    setError('');
    const changes = withLast ? v.offers.map((o) => ({ name: o.name, sets: o.sets, weight: o.weight })) : [];
    try {
      const res = await api(idToken, '/api/schedule', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...v.send, changes }) });
      if (res.ok) {
        const { saved } = (await res.json().catch(() => ({}))) as { saved?: boolean };
        const text = v.doneText(withLast);
        setBusy(false);
        close();
        onAdded(saved === false && text.startsWith('Saved to your workouts. ') ? text.slice(24) : text, v.firstIso);
        return;
      }
      setError('That didn’t save. Try again in a moment.');
    } catch {
      setError('This needs a connection. Try again when you have signal.');
    }
    setBusy(false);
  };
  const ask = lastAskVals(v.offers, { program: false, more, showMore: () => setMore(true), use: () => void add(true), keep: () => void add(false), close: () => setAsking(false), busy });
  const muted = { color: t.colors.muted, fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base) };
  if (asking)
    return (
      <Sheet open={open} onClose={() => setAsking(false)} title={ask.title}>
        <Text style={[muted, { marginTop: t.space[2] }]}>{ask.note}</Text>
        <View style={{ marginTop: t.space[3] }}>
          {ask.rows.map((r) => (
            <View key={r.name} style={{ borderTopWidth: 1, borderTopColor: t.colors.line, paddingVertical: t.space[2] }}>
              <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{r.name}</Text>
              <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{r.plan}</Text>
              <Text style={{ color: t.colors.accentDeep, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{r.last}</Text>
            </View>
          ))}
        </View>
        {ask.moreLabel ? (
          <View style={{ alignSelf: 'flex-start' }}>
            <Button variant="outline" size="sm" label={ask.moreLabel} onPress={ask.showMore} />
          </View>
        ) : null}
        {error ? <Text accessibilityRole="alert" style={{ color: t.colors.danger, fontSize: t.text.base, marginTop: t.space[3] }}>{error}</Text> : null}
        <View style={{ flexDirection: 'row', gap: t.space[2], marginTop: t.space[4] }}>
          <View style={{ flex: 1 }}>
            <Button variant="quiet" label={ask.keepLabel} onPress={ask.keep} disabled={busy} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label={busy ? ask.busyLabel : ask.useLabel} onPress={ask.use} disabled={busy} />
          </View>
        </View>
      </Sheet>
    );
  return (
    <Sheet open={open} onClose={close} title={v.title}>
      <Text style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold, marginTop: t.space[4] }}>Starting</Text>
      <View style={{ marginTop: t.space[2] }}>
        <DateField label="Starting" value={choice.date} onChange={(date) => set({ date })} />
      </View>
      {v.showDays ? (
        <>
          <Text importantForAccessibility="no" style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold, marginTop: t.space[3] }}>
            ON
          </Text>
          <View accessibilityLabel="Days it goes on" style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: t.space[2] }}>
            {DOW3.map((d, i) => {
              const on = v.days.includes(i);
              return (
                <Pressable
                  key={d}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={d}
                  onPress={() => set({ days: toggleDay(v.days, i) })}
                  style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.colors.accent : t.colors.surface, borderWidth: 1.5, borderColor: on ? t.colors.accent : t.colors.outline }}
                >
                  <Text style={{ color: on ? t.colors.surface : t.colors.ink, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{d.charAt(0)}</Text>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}
      <SwitchRow label="Repeat weekly" note="" value={choice.repeat} onChange={(repeat) => set({ repeat })} />
      {choice.repeat ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[3] }}>
          <Text importantForAccessibility="no" style={muted}>
            For
          </Text>
          <View style={{ flex: 1 }}>
            <SegmentedControl label="Weeks to repeat for" options={WEEKS} value={String(v.weeks)} onChange={(w) => set({ weeks: Number(w) })} />
          </View>
          <Text importantForAccessibility="no" style={muted}>
            weeks
          </Text>
        </View>
      ) : null}
      {v.showLogDone ? <SwitchRow label="Log it as done" note="" value={v.logDone} onChange={(logDone) => set({ logDone })} /> : null}
      <Text style={[muted, { marginTop: t.space[3] }]}>{v.note}</Text>
      {error ? <Text accessibilityRole="alert" style={{ color: t.colors.danger, fontSize: t.text.base, marginTop: t.space[3] }}>{error}</Text> : null}
      <View style={{ flexDirection: 'row', gap: t.space[2], marginTop: t.space[4] }}>
        <View style={{ flex: 1 }}>
          <Button variant="quiet" label="Cancel" onPress={close} disabled={busy} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label={busy ? 'Adding…' : 'Add to calendar'} onPress={() => (v.offers.length ? setAsking(true) : void add(false))} disabled={!v.canAdd || busy} />
        </View>
      </View>
    </Sheet>
  );
}
