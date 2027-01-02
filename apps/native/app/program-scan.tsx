import { Redirect, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { AccessibilityInfo, Pressable, Switch, Text, TextInput, View } from 'react-native';
import { isoOf, nextSunday } from '@moonshot/core/helpers';
import { scanFound, scanNaming, scanNothing, scanOf, type ScanChoices, type ScanIcon } from '@moonshot/core/spellbook/programScan';
import { usePlanContext } from '../src/data/PlanContext';
import { programFromCalendar } from '../src/data/program';
import { SpellbookPage } from '../src/spellbook/Page';
import { setAfterEdit } from '../src/workout/afterEdit';
import { Button } from '../src/ui/Button';
import { DateField } from '../src/ui/DateField';
import { useIconColor, WorkoutIcon } from '../src/ui/WorkoutIcon';
import { useTheme } from '../src/ui/theme';
import { Body, Micro } from '../src/ui/Type';

/**
 * Make it a program, as the web's (programs spec, rule 27): what the scan of the calendar found (its weeks in blocks,
 * each with its week strip and the workouts to tick in or out, and what was left out), then naming it and choosing
 * Keep them, as this program or Start it fresh instead. With nothing repeating, why not, and Save a week as a program.
 * The words come from the shared rules; the server works the scan out again and saves it as the web does.
 */
export default function ProgramScan() {
  const t = useTheme();
  const router = useRouter();
  const { model, session, reload } = usePlanContext();
  const todayIso = isoOf(new Date());
  const [step, setStep] = useState<'found' | 'name'>('found');
  const [choices, setChoices] = useState<ScanChoices>({ off: [], name: null, blockNames: null, keep: true, date: isoOf(nextSunday(new Date())), endSeries: true });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const found = useMemo(() => (model ? scanFound(model, todayIso, choices) : null), [model, todayIso, choices]);
  const naming = useMemo(() => (model ? scanNaming(model, todayIso, choices) : null), [model, todayIso, choices]);
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;
  if (!model) {
    return (
      <SpellbookPage eyebrow="" title="Make it a program">
        <Body tone="muted" style={{ marginTop: t.space[4] }}>
          Loading…
        </Body>
      </SpellbookPage>
    );
  }
  const set = (patch: Partial<ScanChoices>) => setChoices((c) => ({ ...c, ...patch }));
  const toggle = (name: string) => set({ off: choices.off.includes(name) ? choices.off.filter((n) => n !== name) : [...choices.off, name] });

  // Nothing repeating outside a program: why not, and the Week view's Save as program instead.
  if (!scanOf(model, todayIso) || !found) {
    return (
      <SpellbookPage eyebrow="" title={scanNothing.title}>
        <Body tone="muted" style={{ marginTop: t.space[2] }}>
          {scanNothing.body}
        </Body>
        <View style={{ marginTop: t.space[5] }}>
          <Button
            variant="outline"
            label="Save a week as a program"
            onPress={() => {
              setAfterEdit('home', scanNothing.notice);
              router.replace({ pathname: '/home', params: { view: 'Week' } });
            }}
          />
        </View>
      </SpellbookPage>
    );
  }

  const section = (s: string) => (
    <Text accessibilityRole="header" style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6, marginTop: t.space[5], marginBottom: t.space[2] }}>
      {s.toUpperCase()}
    </Text>
  );

  if (step === 'name' && naming) {
    const make = async () => {
      setBusy(true);
      setProblem('');
      const r = await programFromCalendar(session.idToken, { ...choices, name: naming.name, date: naming.date, todayIso });
      setBusy(false);
      if (!r || 'gone' in r) {
        setProblem(r ? 'Your calendar changed. Go back to see what it finds now.' : 'That didn’t save. Try again once you’re back online.');
        return;
      }
      AccessibilityInfo.announceForAccessibility(r.text);
      setAfterEdit('program:' + r.programId, r.text);
      reload();
      router.replace({ pathname: '/program/[id]', params: { id: r.programId } });
    };
    return (
      <SpellbookPage eyebrow="" title="Make it a program">
        <Pressable accessibilityRole="button" onPress={() => setStep('found')} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
          <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.semibold }}>‹ What it found</Text>
        </Pressable>
        <Field label="Program name" value={naming.name} onChange={(name) => set({ name })} max={80} />
        {naming.blockNames.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
            {naming.blockNames.map((n, i) => (
              <View key={i} style={{ flexGrow: 1, flexBasis: 140 }}>
                <Field label={'Block ' + (i + 1)} value={n} onChange={(x) => set({ blockNames: naming.blockNames.map((y, j) => (j === i ? x : y)) })} max={40} />
              </View>
            ))}
          </View>
        ) : null}
        {section('The sessions on your calendar')}
        <View accessibilityRole="radiogroup" style={{ gap: t.space[2] }}>
          <Choice on={choices.keep} title="Keep them, as this program" line={naming.keepNote} onPress={() => set({ keep: true })} />
          <Choice on={!choices.keep} title="Start it fresh instead" line={naming.freshNote} onPress={() => set({ keep: false })} />
        </View>
        {!choices.keep ? (
          <View style={{ marginTop: t.space[4] }}>
            <Micro style={{ color: t.colors.slate }}>Starting</Micro>
            <DateField label="Starting" value={naming.date} min={todayIso} onChange={(date) => set({ date })} />
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], marginTop: t.space[4] }}>
          <View style={{ flex: 1 }}>
            <Body bold>End the weekly series</Body>
            <Body tone="muted">Their weekly repeats are now the program’s, so nothing doubles up.</Body>
          </View>
          <Switch accessibilityLabel="End the weekly series" value={choices.endSeries} onValueChange={(endSeries) => set({ endSeries })} trackColor={{ true: t.colors.accent, false: t.colors.outline }} thumbColor={t.colors.surface} />
        </View>
        {problem ? (
          <Text accessibilityRole="alert" style={{ color: t.colors.danger, fontSize: t.text.base, marginTop: t.space[3] }}>
            {problem}
          </Text>
        ) : null}
        <View style={{ marginTop: t.space[6] }}>
          <Button size="lg" label={busy ? 'Making it…' : 'Make program'} onPress={make} busy={busy} disabled={!naming.canMake || busy} />
        </View>
      </SpellbookPage>
    );
  }

  return (
    <SpellbookPage eyebrow="From your calendar" title={found.title}>
      <Body tone="muted" style={{ marginTop: t.space[1] }}>
        {found.meta}
      </Body>
      {found.bar.length > 1 ? (
        <View accessibilityLabel={found.bar.map((b) => b.name).join(', ')} style={{ flexDirection: 'row', gap: t.space[1], marginTop: t.space[4] }}>
          {found.bar.map((b) => (
            <View key={b.name} style={{ flex: b.length, height: 8, borderRadius: 4, backgroundColor: t.colors.accent }} />
          ))}
        </View>
      ) : null}
      <View style={{ gap: t.space[2], marginTop: t.space[4] }}>
        {found.blocks.map((b, i) => (
          <View key={i} accessibilityLabel={b.title} style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[4] }}>
            <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>
              {b.title}
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: t.space[3] }}>
              {b.strip.map((d, j) => (
                <View key={j} accessible accessibilityLabel={d.label} style={{ alignItems: 'center', gap: t.space[1], width: 36 }}>
                  <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{d.letter}</Text>
                  <View style={{ width: 32, height: 32, borderRadius: t.radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: d.icon ? t.colors.accentTint : t.colors.mist }}>
                    {d.icon ? <Glyph icon={d.icon} size={18} /> : null}
                  </View>
                </View>
              ))}
            </View>
            {b.change ? <Body tone="muted" style={{ marginTop: t.space[3] }}>{b.change}</Body> : null}
            {b.workouts.length ? (
              <View style={{ gap: t.space[2], marginTop: t.space[3] }}>
                {b.workouts.map((r) => (
                  <Tick key={r.name} row={r} onPress={() => toggle(r.name)} />
                ))}
              </View>
            ) : null}
          </View>
        ))}
        {found.leftOut.length || found.oneOffs ? (
          <View accessibilityLabel="Left out" style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[4] }}>
            {found.leftOut.length ? (
              <>
                <Micro style={{ color: t.colors.slate }}>Left out</Micro>
                <View style={{ gap: t.space[2], marginTop: t.space[2] }}>
                  {found.leftOut.map((r) => (
                    <Tick key={r.name} row={r} onPress={() => toggle(r.name)} />
                  ))}
                </View>
              </>
            ) : null}
            {found.oneOffs ? <Body tone="muted" style={{ marginTop: found.leftOut.length ? t.space[2] : 0 }}>{found.oneOffs}</Body> : null}
          </View>
        ) : null}
      </View>
      <View style={{ marginTop: t.space[5] }}>
        <Button size="lg" label="Next" onPress={() => setStep('name')} disabled={!found.canNext} />
      </View>
    </SpellbookPage>
  );
}

/** A workout's icon, in its own color (the accent when none). */
function Glyph({ icon, size = 20 }: { icon: ScanIcon; size?: number }) {
  const color = useIconColor(icon.color);
  return <WorkoutIcon name={icon.icon} color={color} size={size} />;
}

/** A workout the scan found, ticked in or out: its icon, name and days. */
function Tick({ row, onPress }: { row: { name: string; meta: string; on: boolean } & ScanIcon; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: row.on }}
      accessibilityLabel={row.name + '. ' + row.meta}
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 56, padding: t.space[3], borderRadius: t.radius.md, borderWidth: 1.5, borderColor: row.on ? t.colors.accent : t.colors.line, backgroundColor: pressed ? t.colors.mist : t.colors.surface })}
    >
      <View style={{ width: 22, height: 22, borderRadius: t.radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: row.on ? t.colors.accent : 'transparent', borderWidth: row.on ? 0 : 1.5, borderColor: t.colors.outline }}>
        {row.on ? <Text style={{ color: t.colors.surface, fontSize: t.text.sm, fontWeight: t.weight.bold }}>✓</Text> : null}
      </View>
      <Glyph icon={row} />
      <View style={{ flex: 1 }}>
        <Body bold>{row.name}</Body>
        <Body tone="muted">{row.meta}</Body>
      </View>
    </Pressable>
  );
}

/** Keep them, or Start it fresh: a title and what it does. */
function Choice({ on, title, line, onPress }: { on: boolean; title: string; line: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={title + '. ' + line}
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', gap: t.space[3], padding: t.space[4], borderRadius: t.radius.md, borderWidth: 1.5, borderColor: on ? t.colors.accent : t.colors.line, backgroundColor: pressed ? t.colors.mist : t.colors.surface })}
    >
      <View style={{ width: 22, height: 22, marginTop: 1, borderRadius: t.radius.full, borderWidth: 1.5, borderColor: on ? t.colors.accent : t.colors.outline, alignItems: 'center', justifyContent: 'center' }}>
        {on ? <View style={{ width: 12, height: 12, borderRadius: t.radius.full, backgroundColor: t.colors.accent }} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <Body bold>{title}</Body>
        <Body tone="muted" style={{ marginTop: t.space[1] }}>{line}</Body>
      </View>
    </Pressable>
  );
}

/** A text field with its label above, as the web's TextField. */
function Field({ label, value, onChange, max }: { label: string; value: string; onChange: (v: string) => void; max: number }) {
  const t = useTheme();
  return (
    <View style={{ marginTop: t.space[3] }}>
      <Body tone="slate" bold>{label}</Body>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        maxLength={max}
        style={{ marginTop: t.space[1], minHeight: 48, paddingHorizontal: t.space[3], borderRadius: t.radius.md, borderWidth: 1.5, borderColor: t.colors.outline, backgroundColor: t.colors.surface, color: t.colors.ink, fontSize: t.text.lg }}
      />
    </View>
  );
}
