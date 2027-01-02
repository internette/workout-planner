import { useMemo, useState } from 'react';
import { AccessibilityInfo, Pressable, Text, View } from 'react-native';
import { DOW3 } from '@moonshot/core/constants';
import { isoOf } from '@moonshot/core/helpers';
import { lastAskVals } from '@moonshot/core/lastAsk';
import { toggleDay } from '@moonshot/core/schedule';
import { firstStartDay, startSheet, type StartAsk } from '@moonshot/core/spellbook/programStart';
import type { Model } from '@moonshot/core/types';
import { startProgram } from '../data/program';
import { Button } from '../ui/Button';
import { DateField } from '../ui/DateField';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Sheet } from '../ui/Sheet';
import { useTheme } from '../ui/theme';
import { Body, Micro } from '../ui/Type';

// Start program, as the web's Start sheet (programs spec, rules 5 and 11–13): the day it starts (the coming Sunday to
// begin with), the block, its week with another running program's and, on shared days, the free days or both; then
// "Pick up where you left off?" when a lift was different last time. What it says comes from core
// spellbook/programStart.ts; the server starts it with the web's own saving, then the plan is read again.

const OFFLINE = 'This needs a connection. Try again when you have signal.';

export function ProgramStartSheet(o: {
  model: Model;
  programId: string;
  idToken: () => Promise<string | null>;
  onClose: () => void;
  onStarted: (text: string, firstIso: string, programId: string) => void;
}) {
  const t = useTheme();
  const todayIso = isoOf(new Date());
  const [ask, setAsk] = useState<StartAsk>({ date: firstStartDay(new Date()), block: 0 });
  const [asking, setAsking] = useState(false);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const s = useMemo(() => startSheet(o.model, o.programId, todayIso, ask), [o.model, o.programId, todayIso, ask]);
  if (!s) return null;
  const set = (patch: Partial<StartAsk>) => setAsk({ ...ask, ...patch });
  const begin = async (useLast: boolean) => {
    if (busy) return;
    setBusy(true);
    setProblem('');
    const r = await startProgram(o.idToken, { ...s.send, useLast, todayIso });
    setBusy(false);
    if (!r || 'error' in r) return setProblem(r && 'why' in r && r.why ? r.why : OFFLINE);
    if ('gone' in r) return setProblem('This program changed. Have another look.');
    o.onStarted(r.text, r.first || s.date, r.id);
  };
  const start = () => {
    if (s.whyNot) return AccessibilityInfo.announceForAccessibility(s.whyNot);
    if (s.offers.length) return setAsking(true);
    void begin(false);
  };
  const problemLine = problem ? (
    <Text accessibilityRole="alert" style={{ color: t.colors.danger, fontSize: t.text.base, marginTop: t.space[3] }}>
      {problem}
    </Text>
  ) : null;

  if (asking) {
    const a = lastAskVals(s.offers, { program: true, more, showMore: () => setMore(true), use: () => void begin(true), keep: () => void begin(false), close: () => setAsking(false), busy });
    return (
      <Sheet open onClose={busy ? () => undefined : a.close} title={a.title}>
        <Body tone="muted" style={{ marginTop: t.space[2] }}>
          {a.note}
        </Body>
        <View style={{ marginTop: t.space[3] }}>
          {a.rows.map((r) => (
            <View key={r.name} style={{ borderTopWidth: 1, borderTopColor: t.colors.line, paddingVertical: t.space[2] }}>
              <Body bold>{r.name}</Body>
              <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{r.plan}</Text>
              <Text style={{ color: t.colors.accentDeep, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{r.last}</Text>
            </View>
          ))}
        </View>
        {a.moreLabel ? (
          <View style={{ alignSelf: 'flex-start' }}>
            <Button variant="outline" size="sm" label={a.moreLabel} onPress={a.showMore} />
          </View>
        ) : null}
        {problemLine}
        <View style={{ flexDirection: 'row', gap: t.space[2], marginTop: t.space[4] }}>
          <View style={{ flex: 1 }}>
            <Button variant="quiet" label={a.keepLabel} onPress={a.keep} disabled={busy} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label={busy ? a.busyLabel : a.useLabel} onPress={a.use} disabled={busy} />
          </View>
        </View>
      </Sheet>
    );
  }

  const labels = s.blocks ? s.blocks.map((b) => b.label) : [];
  return (
    <Sheet open onClose={busy ? () => undefined : o.onClose} title={s.title}>
      <View style={{ marginTop: t.space[4] }}>
        <DateField label="Starting" value={s.date} min={s.min} onChange={(date) => set({ date })} />
      </View>
      {s.blocks ? (
        <View style={{ marginTop: t.space[3] }}>
          <Micro>Start at</Micro>
          <View style={{ marginTop: t.space[2] }}>
            <SegmentedControl label="Start at" options={labels} value={labels[s.block]} onChange={(l) => set({ block: Math.max(0, labels.indexOf(l)) })} />
          </View>
        </View>
      ) : null}
      {s.week ? (
        <View style={{ marginTop: t.space[4] }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {s.week.map((d, i) => (
              <View key={i} accessible accessibilityLabel={d.label} style={{ flex: 1, alignItems: 'center', gap: t.space[1] }}>
                <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{d.letter}</Text>
                <View
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: 8,
                    borderWidth: d.flag ? 2 : 0,
                    borderColor: t.colors.accentDeep,
                    backgroundColor: d.icons.length ? t.colors.accent : t.colors.line,
                  }}
                />
              </View>
            ))}
          </View>
          <Body tone="muted" style={{ marginTop: t.space[2] }}>
            {s.weekNote}
          </Body>
        </View>
      ) : null}
      {s.clash ? (
        <View style={{ marginTop: t.space[4] }}>
          <Body bold>{s.clash.title}</Body>
          <View accessibilityRole="radiogroup" accessibilityLabel={s.clash.title} style={{ gap: t.space[2], marginTop: t.space[2] }}>
            {(
              [
                ['move', s.clash.moveTitle, s.clash.moveNote],
                ['both', s.clash.bothTitle, s.clash.bothNote],
              ] as const
            ).map(([value, title, note]) => {
              const on = s.clash!.value === value;
              return (
                <Pressable
                  key={value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => set({ both: value === 'both' })}
                  style={{ padding: t.space[3], borderRadius: t.radius.md, borderWidth: on ? 2 : 1, borderColor: on ? t.colors.accent : t.colors.line, backgroundColor: t.colors.surface }}
                >
                  <Body bold>{title}</Body>
                  <Body tone="muted">{note}</Body>
                </Pressable>
              );
            })}
          </View>
          {s.clash.value === 'move' ? (
            <>
              <View accessibilityLabel="Days it goes on" style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: t.space[3] }}>
                {DOW3.map((d, i) => {
                  const on = s.clash!.days.includes(i);
                  return (
                    <Pressable
                      key={d}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={d}
                      onPress={() => {
                        const next = toggleDay(s.clash!.days, i);
                        if (next.length) set({ days: next });
                      }}
                      style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.colors.accent : t.colors.surface, borderWidth: 1.5, borderColor: on ? t.colors.accent : t.colors.outline }}
                    >
                      <Text style={{ color: on ? t.colors.surface : t.colors.ink, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{d.charAt(0)}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {s.clash.daysNote ? (
                <Body style={{ color: s.clash.daysNoteTone === 'danger' ? t.colors.danger : t.colors.muted, marginTop: t.space[2] }}>{s.clash.daysNote}</Body>
              ) : null}
            </>
          ) : null}
        </View>
      ) : null}
      <View style={{ marginTop: t.space[4], padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.colors.mist }}>
        <Body bold>{s.summary}</Body>
        {s.lands ? <Body tone="muted">{s.lands}</Body> : null}
        {s.overlap ? (
          <Body tone="muted" style={{ marginTop: t.space[2] }}>
            {s.overlap}
          </Body>
        ) : null}
      </View>
      {s.emptyNote ? <Body style={{ color: t.colors.danger, marginTop: t.space[3] }}>{s.emptyNote}</Body> : null}
      {problemLine}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[5] }}>
        <Button variant="quiet" label="Cancel" onPress={o.onClose} disabled={busy} />
        <View style={{ flex: 1 }}>
          <Button label={busy ? 'Starting…' : 'Start program'} busy={busy} onPress={start} />
        </View>
      </View>
    </Sheet>
  );
}
