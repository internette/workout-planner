import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { endWords, moveSheet, pushSheet, type PushFrom } from '@moonshot/core/spellbook/programRun';
import type { Model, Program, ProgramRun } from '@moonshot/core/types';
import { Button } from '../ui/Button';
import { DateField } from '../ui/DateField';
import { Sheet } from '../ui/Sheet';
import { StepperRow } from '../ui/Stepper';
import { useTheme } from '../ui/theme';
import { Body, Micro } from '../ui/Type';

// A running program's sheets, as the web's (programs spec, rules 10 and 15–22): Change start, Push it back and End
// program. What they say and what moves comes from core spellbook/programRun.ts; the page saves through the server.

const OFFLINE = 'This needs a connection. Try again when you have signal.';

function Actions({ label, busy, disabled, danger, onCancel, onSave }: { label: string; busy: boolean; disabled?: boolean; danger?: boolean; onCancel: () => void; onSave: () => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[5] }}>
      <Button variant="quiet" label="Cancel" onPress={onCancel} />
      <View style={{ flex: 1 }}>
        <Button tone={danger ? 'danger' : undefined} label={label} busy={busy} disabled={disabled} onPress={onSave} />
      </View>
    </View>
  );
}

/** Change start: the new day, when it now runs, and Move it. */
export function MoveRunSheet(o: { program: Program; run: ProgramRun; onClose: () => void; onSave: (date: string) => Promise<boolean> }) {
  const t = useTheme();
  const [date, setDate] = useState(o.run.start);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const m = moveSheet(o.program.blocks, o.run, date);
  return (
    <Sheet open onClose={o.onClose} title={m.title}>
      <View style={{ marginTop: t.space[4] }}>
        <DateField label="Starts" value={date} onChange={setDate} />
      </View>
      <View style={{ marginTop: t.space[3], padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.colors.mist }}>
        <Body bold>{m.summary}</Body>
        {m.lands ? <Body tone="muted">{m.lands}</Body> : null}
        <Body tone="muted" style={{ marginTop: t.space[2] }}>
          {m.note}
        </Body>
      </View>
      {problem ? <Body style={{ color: t.colors.danger, marginTop: t.space[3] }}>{problem}</Body> : null}
      <Actions
        label="Move it"
        busy={busy}
        disabled={!m.changed}
        onCancel={o.onClose}
        onSave={async () => {
          setBusy(true);
          const ok = await o.onSave(date);
          setBusy(false);
          if (!ok) setProblem(OFFLINE);
        }}
      />
    </Sheet>
  );
}

/** Push it back: How long, where it starts from, this week and the week they land in, and what moves. */
export function PushRunSheet(o: {
  model: Model;
  program: Program;
  run: ProgramRun;
  todayIso: string;
  onClose: () => void;
  onSave: (m: ReturnType<typeof pushSheet>) => Promise<boolean>;
}) {
  const t = useTheme();
  const [ask, setAsk] = useState<{ from: PushFrom | null; weeks: number }>({ from: null, weeks: 1 });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const m = pushSheet(o.model, o.program, o.run, o.todayIso, ask);
  const setWeeks = (n: number) => setAsk({ ...ask, weeks: Math.min(4, Math.max(1, n)) });
  return (
    <Sheet open onClose={o.onClose} title={m.title}>
      <View style={{ marginTop: t.space[4] }}>
        <StepperRow
          label="How long"
          unit={m.weeksUnit}
          value={String(m.weeks)}
          onChange={(x) => (/^[1-4]$/.test(x) ? setWeeks(Number(x)) : undefined)}
          onLess={() => setWeeks(m.weeks - 1)}
          onMore={() => setWeeks(m.weeks + 1)}
          lessAria="One week less"
          moreAria="One week more"
        />
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Start from" style={{ gap: t.space[2], marginTop: t.space[4] }}>
        {m.choices.map((c) => {
          const on = m.choice === c.value;
          return (
            <Pressable
              key={c.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => setAsk({ ...ask, from: c.value })}
              style={{ padding: t.space[3], borderRadius: t.radius.md, borderWidth: on ? 2 : 1, borderColor: on ? t.colors.accent : t.colors.line, backgroundColor: t.colors.surface }}
            >
              <Body bold>{c.title}</Body>
              <Body tone="muted">{c.note}</Body>
            </Pressable>
          );
        })}
      </View>
      {m.strips.map((w) => (
        <View key={w.key} style={{ marginTop: t.space[4] }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Micro>{w.label}</Micro>
            <Micro>{w.range}</Micro>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: t.space[2] }}>
            {w.days.map((d, i) => (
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
        </View>
      ))}
      <Body tone="muted" style={{ marginTop: t.space[2] }}>
        {m.ringNote}
      </Body>
      <View style={{ marginTop: t.space[3], padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.colors.mist }}>
        <Body bold>{m.summary}</Body>
        {m.detail ? <Body tone="muted">{m.detail}</Body> : null}
        {m.shared ? (
          <Body tone="muted" style={{ marginTop: t.space[2] }}>
            {m.shared}
          </Body>
        ) : null}
      </View>
      {problem ? <Body style={{ color: t.colors.danger, marginTop: t.space[3] }}>{problem}</Body> : null}
      <Actions
        label={m.saveLabel}
        busy={busy}
        disabled={!m.canSave}
        onCancel={o.onClose}
        onSave={async () => {
          setBusy(true);
          const ok = await o.onSave(m);
          setBusy(false);
          if (!ok) setProblem(OFFLINE);
        }}
      />
    </Sheet>
  );
}

/** End program: "are you sure?", with the red final yes. */
export function EndRunSheet(o: { name: string; onClose: () => void; onSave: () => Promise<boolean> }) {
  const t = useTheme();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const w = endWords(o.name);
  return (
    <Sheet open onClose={o.onClose} title={w.title}>
      <Body tone="slate">{w.body}</Body>
      {problem ? <Body style={{ color: t.colors.danger, marginTop: t.space[3] }}>{problem}</Body> : null}
      <Actions
        label={w.label}
        busy={busy}
        danger
        onCancel={o.onClose}
        onSave={async () => {
          setBusy(true);
          const ok = await o.onSave();
          setBusy(false);
          if (!ok) setProblem(OFFLINE);
        }}
      />
    </Sheet>
  );
}
