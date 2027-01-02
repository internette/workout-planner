import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isoOf } from '@moonshot/core/helpers';
import { programEditor, programPicker } from '@moonshot/core/spellbook/programEdit';
import { usePlanContext } from '../src/data/PlanContext';
import { programEdit, type ProgramEditSend } from '../src/data/programEdit';
import { Notice } from '../src/spellbook/Page';
import { Button } from '../src/ui/Button';
import { SegmentedControl } from '../src/ui/SegmentedControl';
import { Sheet } from '../src/ui/Sheet';
import { StepperRow } from '../src/ui/Stepper';
import { SyncPill } from '../src/ui/SyncPill';
import { useTheme } from '../src/ui/theme';
import { Body, Micro } from '../src/ui/Type';
import { setAfterEdit, takeAfterEdit } from '../src/workout/afterEdit';

const OFFLINE = 'This needs a connection. Try again when you have signal.';
type Ask = { title: string; body: string; label: string; then: () => Promise<void> };

/**
 * Editing a program, as the web's editor (programs spec, rules 1–2, and Editing a program): its name and notes, and
 * each block's name, weeks, Same every week / Week by week, and its week of workouts (or each week's, week by week),
 * with Copy as next block, Delete block, Empty block and Delete program. Every change saves as it's made, through the
 * server with the web's own saving; a workout is picked from the Spellbook and the program gets its own copy. A
 * workout's own editor is still the web app's.
 */
export default function ProgramEdit() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { model, session, reload } = usePlanContext();
  const todayIso = isoOf(new Date());
  const e = useMemo(() => (model && id ? programEditor(model, id, todayIso) : null), [model, id, todayIso]);
  const [busy, setBusy] = useState('');
  const [problem, setProblem] = useState('');
  const [notice, setNotice] = useState('');
  const [ask, setAsk] = useState<Ask | null>(null);
  const [pick, setPick] = useState<{ blockId: string; day: number | null; chosen: number; q: string } | null>(null);
  useFocusEffect(
    useCallback(() => {
      const text = id ? takeAfterEdit('programEdit:' + id) : null;
      if (text) setNotice(text);
    }, [id]),
  );
  const picker = useMemo(() => (model && pick ? programPicker(model, pick.day, pick.q) : null), [model, pick]);
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;
  if (!e) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas, padding: t.space[5] }}>
        <Body tone="muted">{model ? 'This program isn’t in your Spellbook any more.' : 'Opening…'}</Body>
      </SafeAreaView>
    );
  }
  // Saves one change, then reads the plan again. The key keeps a second tap from working on the program as it was.
  const save = async (key: string, body: ProgramEditSend) => {
    if (busy) return false;
    setBusy(key);
    setProblem('');
    const r = await programEdit(session.idToken, body);
    if (r && !r.error) await reload();
    setBusy('');
    if (!r || r.error) {
      setProblem(OFFLINE);
      AccessibilityInfo.announceForAccessibility(OFFLINE);
      return false;
    }
    return true;
  };
  const p = { programId: e.id };
  const done = () => router.back();
  const field = { color: t.colors.ink, fontSize: t.text.base, minHeight: 48, backgroundColor: t.colors.surface, borderColor: t.colors.line, borderWidth: 1, borderRadius: t.radius.md, paddingHorizontal: t.space[3] };
  const label = (text: string) => <Micro style={{ marginBottom: t.space[2] }}>{text}</Micro>;
  // A program's own workout opens in the workout editor (rule 9).
  const row = (key: string, name: string, meta: string, removeLabel: string, remove: () => void, openLabel: string, workoutId: string) => (
    <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1], paddingLeft: t.space[3], borderRadius: t.radius.md, backgroundColor: t.colors.canvas }}>
      <Pressable accessibilityRole="button" accessibilityLabel={openLabel} onPress={() => router.push({ pathname: '/template-edit', params: { id: workoutId, from: 'programEdit' } })} style={{ flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center', paddingVertical: t.space[1] }}>
        <Body bold>{name}</Body>
        <Body tone="muted">{meta}</Body>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={removeLabel} onPress={remove} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: t.colors.muted, fontSize: t.text.base }}>✕</Text>
      </Pressable>
    </View>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView contentContainerStyle={{ padding: t.space[5], paddingBottom: t.space[7] }} keyboardShouldPersistTaps="handled">
        <SyncPill />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={done} style={{ minHeight: 48, justifyContent: 'center', paddingRight: t.space[3] }}>
            <Text style={{ color: t.colors.accentDeep, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>‹ Back</Text>
          </Pressable>
          <Button size="sm" label="Done" onPress={done} />
        </View>
        <Micro style={{ marginTop: t.space[5] }}>Editing program</Micro>
        <Notice text={notice} />
        {/* Saved when the field is left, so each letter typed isn't a save. Keyed by the saved value, so a change saved shows. */}
        <View style={{ gap: t.space[3], marginTop: t.space[3] }}>
          <View>
            {label('Program name')}
            <TextInput
              key={'n' + e.name}
              accessibilityLabel="Program name"
              defaultValue={e.name}
              maxLength={80}
              onEndEditing={(x) => {
                const name = x.nativeEvent.text;
                if (name.trim() && name !== e.name) void save('name', { do: 'rename', ...p, name });
              }}
              style={field}
            />
          </View>
          <View>
            {label('Notes · Optional')}
            <TextInput
              key={'t' + e.notes}
              accessibilityLabel="Notes, optional"
              defaultValue={e.notes}
              multiline
              placeholder="What it's for, how to run it"
              placeholderTextColor={t.colors.muted}
              onEndEditing={(x) => {
                const notes = x.nativeEvent.text;
                if (notes !== e.notes) void save('notes', { do: 'notes', ...p, notes });
              }}
              style={[field, { paddingVertical: t.space[2] }]}
            />
          </View>
        </View>
        {e.runningNote ? (
          <Body tone="muted" style={{ marginTop: t.space[3] }}>
            {e.runningNote}
          </Body>
        ) : null}
        {problem ? (
          <Text accessibilityRole="alert" style={{ color: t.colors.danger, fontSize: t.text.base, marginTop: t.space[3] }}>
            {problem}
          </Text>
        ) : null}
        <View style={{ gap: t.space[3], marginTop: t.space[5] }}>
          {e.blocks.map((b) => {
            const bk = { ...p, blockId: b.key };
            const weeksKey = 'weeks:' + b.key;
            const setWeeks = (weeks: number) => save(weeksKey, { do: 'blockWeeks', ...bk, weeks, todayIso });
            const fewer = () => {
              if (!b.canFewer) return;
              if (b.fewerAsk) setAsk({ ...b.fewerAsk, then: async () => void (await setWeeks(b.weeks - 1)) });
              else void setWeeks(b.weeks - 1);
            };
            const setMode = (v: string) => {
              const on = v === 'Week by week';
              if (on === b.byWeek) return;
              if (!on && b.sameAsk) setAsk({ ...b.sameAsk, then: async () => void (await save(weeksKey, { do: 'byWeek', ...bk, on: false, todayIso })) });
              else void save(weeksKey, { do: 'byWeek', ...bk, on, todayIso });
            };
            return (
              <View key={b.key} style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[4] }}>
                <Micro>{b.heading}</Micro>
                <View style={{ marginTop: t.space[3] }}>
                  {label('Block name')}
                  <TextInput
                    key={'b' + b.name}
                    accessibilityLabel="Block name"
                    defaultValue={b.name}
                    maxLength={40}
                    onEndEditing={(x) => {
                      const name = x.nativeEvent.text;
                      if (name !== b.name) void save('block:' + b.key, { do: 'blockName', ...bk, name });
                    }}
                    style={field}
                  />
                </View>
                <StepperRow
                  label="Weeks"
                  value={String(b.weeks)}
                  onChange={(x) => {
                    const n = Number(x);
                    if (Number.isInteger(n) && n >= 1 && n <= 52 && n !== b.weeks && (!b.byWeek || n > b.weeks)) void setWeeks(n);
                  }}
                  onLess={fewer}
                  onMore={() => b.canMore && void setWeeks(b.weeks + 1)}
                  lessAria="One week fewer"
                  moreAria="One week more"
                />
                {b.weekModes ? (
                  <View style={{ marginTop: t.space[4], opacity: busy === weeksKey ? 0.5 : 1 }} pointerEvents={busy === weeksKey ? 'none' : 'auto'}>
                    <SegmentedControl label="How its weeks go" options={b.weekModes.map((m) => m.label)} value={b.byWeek ? 'Week by week' : 'Same every week'} onChange={setMode} />
                  </View>
                ) : null}
                {busy === weeksKey ? (
                  <Body tone="muted" style={{ marginTop: t.space[2] }}>
                    Updating its weeks…
                  </Body>
                ) : null}
                {b.weekList ? (
                  <View style={{ gap: t.space[4], marginTop: t.space[4] }}>
                    {b.weekList.map((wk, k) => (
                      <View key={wk.key} style={{ gap: t.space[2], ...(k ? { borderTopWidth: 1, borderTopColor: t.colors.line, paddingTop: t.space[4] } : {}) }}>
                        <Micro>{wk.label}</Micro>
                        {wk.workouts.map((w) => row(w.key, w.name, w.meta, w.removeLabel, () => void save('w:' + w.key, { do: 'removeWorkout', ...bk, workoutId: w.id, day: w.day }), w.openLabel, w.id))}
                        {!wk.workouts.length ? <Body tone="muted">No workouts yet.</Body> : null}
                      </View>
                    ))}
                    <Button variant="outline" label="+ Add a workout to every week" onPress={() => setPick({ blockId: b.key, day: null, chosen: 1, q: '' })} />
                  </View>
                ) : (
                  <View style={{ gap: t.space[2], marginTop: t.space[4] }}>
                    {b.days.map((d) => (
                      <View key={d.key} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space[2] }}>
                        <Micro style={{ width: 88, paddingTop: t.space[3] }}>{d.day}</Micro>
                        <View style={{ flex: 1, minWidth: 0, gap: t.space[1] }}>
                          {d.workouts.map((w) => row(w.key, w.name, w.meta, w.removeLabel, () => void save('w:' + w.key + d.key, { do: 'removeWorkout', ...bk, workoutId: w.id, day: d.key }), 'Edit ' + w.name, w.id))}
                          <View style={{ alignSelf: 'flex-start' }}>
                            <Button variant="outline" size="sm" label={'+ ' + d.addText} a11y={d.addLabel} onPress={() => setPick({ blockId: b.key, day: d.key, chosen: d.key, q: '' })} />
                          </View>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2], marginTop: t.space[4] }}>
                  <Button variant="outline" size="sm" label="⧉ Copy as next block" a11y="Copy as next block" busy={busy === 'copy:' + b.key} onPress={() => void save('copy:' + b.key, { do: 'addBlock', ...p, fromBlockId: b.key })} />
                  {b.deleteAsk ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setAsk({ ...b.deleteAsk!, then: async () => void (await save('del:' + b.key, { do: 'deleteBlock', ...bk })) })}
                      style={{ minHeight: 44, justifyContent: 'center', marginLeft: 'auto' }}
                    >
                      <Text style={{ color: t.colors.danger, fontSize: t.text.base, fontWeight: t.weight.semibold }}>Delete block</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
        <View style={{ marginTop: t.space[4] }}>
          <Button variant="outline" label="+ Empty block" busy={busy === 'empty'} onPress={() => void save('empty', { do: 'addBlock', ...p, fromBlockId: null })} />
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            setAsk({
              ...e.deleteAsk,
              then: async () => {
                if (await save('delete', { do: 'delete', ...p, todayIso })) {
                  setAfterEdit('spellbook', e.deleteAsk.done);
                  router.dismissTo('/spellbook');
                }
              },
            })
          }
          style={{ minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start', marginTop: t.space[7] }}
        >
          <Text style={{ color: t.colors.danger, fontSize: t.text.base, fontWeight: t.weight.semibold }}>Delete program</Text>
        </Pressable>
      </ScrollView>

      {/* "Are you sure?" before something leaves the program: the red final yes. */}
      <Sheet open={!!ask} onClose={() => setAsk(null)} title={ask?.title ?? ''}>
        <Body tone="slate">{ask?.body ?? ''}</Body>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[5] }}>
          <Button variant="quiet" label="Cancel" onPress={() => setAsk(null)} />
          <View style={{ flex: 1 }}>
            <Button
              tone="danger"
              label={ask?.label ?? ''}
              busy={!!busy}
              onPress={async () => {
                const a = ask;
                setAsk(null);
                if (a) await a.then();
              }}
            />
          </View>
        </View>
      </Sheet>

      {/* A workout for a day: one of yours or a built-in one; the program gets its own copy. */}
      <Sheet open={!!picker} onClose={() => setPick(null)} title={picker?.title ?? ''}>
        {picker && pick ? (
          <>
            <Body tone="muted">{picker.note}</Body>
            {picker.days ? (
              <View style={{ marginTop: t.space[3] }}>
                <Micro style={{ marginBottom: t.space[2] }}>On</Micro>
                <SegmentedControl label="On" options={picker.days.map((d) => d.label)} value={picker.days[pick.chosen].label} onChange={(l) => setPick({ ...pick, chosen: Math.max(0, picker.days!.findIndex((d) => d.label === l)) })} />
              </View>
            ) : null}
            <TextInput
              accessibilityLabel="Search workouts"
              placeholder="Search workouts"
              placeholderTextColor={t.colors.muted}
              value={pick.q}
              onChangeText={(q) => setPick({ ...pick, q })}
              returnKeyType="search"
              style={[field, { marginTop: t.space[3], borderWidth: 1.5, borderColor: t.colors.outline }]}
            />
            <ScrollView style={{ maxHeight: 360, marginTop: t.space[4] }} contentContainerStyle={{ gap: t.space[4] }} keyboardShouldPersistTaps="handled">
              {picker.groups.map((g) => (
                <View key={g.label}>
                  <Micro style={{ marginBottom: t.space[2] }}>{g.label.toUpperCase()}</Micro>
                  {g.items.map((w) => (
                    <Pressable
                      key={w.key}
                      accessibilityRole="button"
                      accessibilityLabel={'Add ' + w.name + ', ' + w.meta}
                      disabled={!!busy}
                      onPress={async () => {
                        const day = pick.day ?? pick.chosen;
                        if (await save('add', { do: 'addWorkout', ...p, blockId: pick.blockId, day, workoutId: w.id })) setPick(null);
                      }}
                      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 56, paddingVertical: t.space[2], backgroundColor: pressed ? t.colors.mist : 'transparent' })}
                    >
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Body bold>{w.name}</Body>
                        <Body tone="muted">{w.meta}</Body>
                      </View>
                      <Text importantForAccessibility="no" style={{ color: t.colors.accentDeep, fontSize: t.text.xl, fontWeight: t.weight.bold }}>
                        +
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ))}
              {picker.empty ? <Body tone="muted">{picker.empty}</Body> : null}
            </ScrollView>
            {problem ? (
              <Text accessibilityRole="alert" style={{ color: t.colors.danger, fontSize: t.text.base, marginTop: t.space[3] }}>
                {problem}
              </Text>
            ) : null}
          </>
        ) : null}
      </Sheet>
    </SafeAreaView>
  );
}
