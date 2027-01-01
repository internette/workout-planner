import { Modal, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { splitSide } from '@moonshot/core/sides';
import type { Exercise } from '@moonshot/core/types';
import { sheetView, stepIn, toggleFix, typeIn, type SheetDraft } from '@moonshot/core/session/sheet';
import type { LiveState } from '@moonshot/core/session/live';
import { weightStep } from '@moonshot/core/weightSteps';
import { Button } from '../ui/Button';
import { StepperRow } from '../ui/Stepper';
import { useTheme } from '../ui/theme';
import { Body } from '../ui/Type';

// The exercise's sheet, as the web's (live-workout spec, rules 28–30): weight and reps (or a timed set's time) for every
// set still to do, "Sets and rest" folded to one line, "Fix sets already done", "Same for both sides", then Cancel or
// Save, with "Use in later workouts too" in a program (rule 28b).

export function ExerciseSheet({
  s,
  list,
  draft,
  setDraft,
  lastTime,
  later,
  onCancel,
  onSave,
}: {
  s: LiveState;
  list: Exercise[];
  draft: SheetDraft | null;
  setDraft: (d: SheetDraft) => void;
  lastTime: string;
  /** In a program: its later workouts with this exercise ("Bench Press in 3 later workouts, through Jan 14."). */
  later: string;
  onCancel: () => void;
  onSave: () => void;
}) {
  const t = useTheme();
  const v = draft ? sheetView(s, list, draft) : null;
  const e = draft ? list.find((x) => x.name === draft.name) : null;
  if (!draft || !v || !e) return null;
  const d = draft;
  const step = (key: 'w' | 'r' | 'sets' | 'rest' | 't', dir: 1 | -1) => setDraft(stepIn(d, e, v.done, key, dir));
  const type = (key: 'w' | 'r' | 'sets' | 'rest' | 't') => (text: string) => setDraft(typeIn(d, key, text));
  const other = v.both ? list.find((x) => x.name !== e.name && splitSide(x.name).base === splitSide(e.name).base) : null;
  const lb = weightStep(e);
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onCancel}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: t.colors.scrim }}>
        <View style={{ maxHeight: '90%', backgroundColor: t.colors.surface, borderTopLeftRadius: t.radius.xl, borderTopRightRadius: t.radius.xl, boxShadow: t.elevation.overlay }}>
          <ScrollView contentContainerStyle={{ padding: t.space[6], paddingBottom: t.space[7] }} keyboardShouldPersistTaps="handled">
            <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>{v.name}</Text>
            <Body tone="muted" style={{ marginTop: t.space[1] }}>{v.sub}</Body>
            <View style={{ marginTop: t.space[3] }}>
              {v.time ? <StepperRow label="Time" unit="sec" value={d.t} onChange={type('t')} onLess={() => step('t', -1)} onMore={() => step('t', 1)} lessAria="5 seconds less" moreAria="5 seconds more" /> : null}
              {v.weight ? <StepperRow label="Weight" unit="lb" decimal value={d.w} onChange={type('w')} onLess={() => step('w', -1)} onMore={() => step('w', 1)} lessAria={lb + ' lb lighter'} moreAria={lb + ' lb heavier'} /> : null}
              {v.reps ? <StepperRow label="Reps" value={d.r} onChange={type('r')} onLess={() => step('r', -1)} onMore={() => step('r', 1)} lessAria="One rep fewer" moreAria="One rep more" /> : null}
            </View>
            {/* How many sets and the rest: one line until opened, since they change less often. */}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: d.more }}
              onPress={() => setDraft({ ...d, more: !d.more })}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, marginTop: t.space[2], borderBottomWidth: 1, borderBottomColor: t.colors.line }}
            >
              <Body tone="slate">{v.moreLine}</Body>
              <Body tone="muted">{d.more ? '⌃' : '⌄'}</Body>
            </Pressable>
            {d.more ? (
              <View>
                <StepperRow label="Sets" value={d.sets} onChange={type('sets')} onLess={() => step('sets', -1)} onMore={() => step('sets', 1)} lessAria="One set fewer" moreAria="One set more" />
                <StepperRow label="Rest" unit="sec" value={d.rest} onChange={type('rest')} onLess={() => step('rest', -1)} onMore={() => step('rest', 1)} lessAria="15 seconds less rest" moreAria="15 seconds more rest" />
              </View>
            ) : null}
            {/* Started: its done sets, to fix what was logged. Saved with the rest. */}
            {v.fixLabel ? (
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: !!d.fix }} onPress={() => setDraft(toggleFix(s, d))} style={{ minHeight: 44, justifyContent: 'center', marginTop: t.space[2], alignSelf: 'flex-start' }}>
                <Body tone="accent" bold>{v.fixLabel}</Body>
              </Pressable>
            ) : null}
            {d.fix ? <FixRows e={e} rows={d.fix} labels={v.fixRows} onChange={(fix) => setDraft({ ...d, fix })} /> : null}
            {v.check ? (
              <View style={{ marginTop: t.space[4], backgroundColor: t.colors.canvas, borderColor: t.colors.outline, borderWidth: 1, borderRadius: t.radius.md, padding: t.space[3] }}>
                <Body>{v.check}</Body>
              </View>
            ) : null}
            {lastTime ? <Body tone="muted" style={{ marginTop: t.space[4], fontVariant: ['tabular-nums'] }}>{lastTime}</Body> : null}
            {other ? <SwitchRow label="Same for both sides" description={(splitSide(other.name).side || 'The other side') + ' takes these numbers too.'} value={d.both} onChange={(both) => setDraft({ ...d, both })} /> : null}
            {later && !v.time ? <SwitchRow label="Use in later workouts too" description={later} value={d.later} onChange={(on) => setDraft({ ...d, later: on })} /> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[5] }}>
              <Button variant="quiet" label="Cancel" onPress={onCancel} />
              <View style={{ flex: 1 }}>
                <Button label="Save" onPress={onSave} />
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** Today's done sets of an exercise, a weight and reps row for each: "Set 1", then its boxes. */
export function FixRows({
  e,
  rows,
  labels,
  onChange,
  step,
  aria,
}: {
  e: Exercise;
  rows: { w: string; r: string }[];
  labels: { label: string; weight: boolean; reps: boolean }[];
  onChange: (rows: { w: string; r: string }[]) => void;
  /** − or + on a box, when it steps differently (a day gone by's Log sets). */
  step?: (cur: string, key: 'w' | 'r', dir: 1 | -1) => string;
  /** The weight's − and + labels, when they differ. */
  aria?: { less: string; more: string };
}) {
  const t = useTheme();
  const lb = weightStep(e);
  const put = (i: number, key: 'w' | 'r', value: string) => onChange(rows.map((x, j) => (j === i ? { ...x, [key]: value } : x)));
  const bump = (i: number, key: 'w' | 'r', dir: 1 | -1) => {
    if (step) return put(i, key, step(rows[i][key], key, dir));
    const d = stepIn({ name: e.name, w: rows[i].w, r: rows[i].r, sets: '', rest: '', t: '', more: false, both: false, later: false, fix: null }, e, 0, key, dir);
    put(i, key, d[key]);
  };
  return (
    <View style={{ marginTop: t.space[2] }}>
      {labels.map((l, i) => (
        <View key={l.label} style={{ marginTop: t.space[3] }}>
          <Body bold>{l.label}</Body>
          {l.weight ? <StepperRow label="Weight" unit="lb" decimal value={rows[i].w} onChange={(x) => put(i, 'w', x.replace(/[^0-9.]/g, ''))} onLess={() => bump(i, 'w', -1)} onMore={() => bump(i, 'w', 1)} lessAria={aria ? aria.less : lb + ' lb lighter'} moreAria={aria ? aria.more : lb + ' lb heavier'} /> : null}
          {l.reps ? <StepperRow label="Reps" value={rows[i].r} onChange={(x) => put(i, 'r', x.replace(/[^0-9]/g, ''))} onLess={() => bump(i, 'r', -1)} onMore={() => bump(i, 'r', 1)} lessAria="One rep fewer" moreAria="One rep more" /> : null}
        </View>
      ))}
    </View>
  );
}

/** A switch with its label and a line under it, as the web's switch Checkbox. */
function SwitchRow({ label, description, value, onChange }: { label: string; description: string; value: boolean; onChange: (on: boolean) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], marginTop: t.space[4], minHeight: 48 }}>
      <View style={{ flex: 1 }}>
        <Body bold>{label}</Body>
        <Body tone="muted">{description}</Body>
      </View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: t.colors.accent, false: t.colors.outline }} thumbColor={t.colors.surface} />
    </View>
  );
}
