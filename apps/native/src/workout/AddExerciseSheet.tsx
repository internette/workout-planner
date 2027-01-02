import { useState } from 'react';
import { AccessibilityInfo, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { addable, addRow, addTo, areasOf, pickList } from '@moonshot/core/editor/add';
import { addNew, AREAS, draftNeeds, draftProblem, equipmentKnown, inWorkout, newDraft, pickBand, sidedOf, toggleArea, type NewDraft } from '@moonshot/core/editor/create';
import { BAND_LEVELS, bandLevelOf } from '@moonshot/core/bands';
import type { Exercise, Model } from '@moonshot/core/types';
import { musclesKnown, muscleChoice } from '@moonshot/core/muscles';
import { AreaChoice } from '../ui/AreaChoice';
import { IconGrid } from '../ui/WorkoutIcon';
import { EquipmentChoice } from '../ui/EquipmentChoice';
import { Button } from '../ui/Button';
import { SegmentedControl } from '../ui/SegmentedControl';
import { SwitchRow } from '../ui/Sheet';
import { StepperRow } from '../ui/Stepper';
import { useTheme } from '../ui/theme';
import { Body } from '../ui/Type';
import { PhotoAdd } from './PhotoAdd';

// Add exercise, as the web's (workout editor spec, rules 17–19). From Spellbook: narrowed to the workout's target areas
// ("Showing exercises for Chest and Arms." with Show everything), searchable, and open for several adds in a row; each
// row's + adds it (both sides for one done a side at a time), and it leaves the list. Create new: a name, Reps or Time,
// sets, weight and rest (3 × 10, 60 sec rest, no weight to start), target areas and Each side, then Add to workout.
// From a photo: the coach reads a photo of the equipment, or pick it from the chips (PhotoAdd).

const TABS = [
  { value: 'lib' as const, label: 'From Spellbook' },
  { value: 'new' as const, label: 'Create new' },
  { value: 'photo' as const, label: 'From a photo' },
];

const num = (text: string, n: number, min: number) => String(Math.max(min, (parseInt(text, 10) || 0) + n));

export function AddExerciseSheet({
  model,
  list,
  timeReady,
  workoutName,
  online,
  idToken,
  onAdd,
  onFresh,
  onBrowse,
  onClose,
  startQ,
}: {
  model: Model;
  list: Exercise[];
  timeReady: boolean;
  workoutName: string;
  online: boolean;
  idToken: () => Promise<string | null>;
  onAdd: (list: Exercise[]) => void;
  /** New exercises from a photo, to save to the Spellbook; false when that didn't work. */
  onFresh: (fresh: Exercise[]) => Promise<boolean>;
  /** "Browse the full Spellbook": Edit opens the Spellbook to pick from. */
  onBrowse: () => void;
  onClose: () => void;
  /** Opened from the check-in's Swap in Edit: the coach's pick already searched for, in every area. */
  startQ?: string;
}) {
  const t = useTheme();
  // Narrowed to the areas the workout had when the list opened, so adding one doesn't shrink the list under you.
  const [areas] = useState(() => areasOf(list));
  const [everything, setEverything] = useState(!!startQ);
  const [q, setQ] = useState(startQ ?? '');
  const [note, setNote] = useState('');
  const [mode, setMode] = useState<'lib' | 'new' | 'photo'>('lib');
  const [d, setD] = useState<NewDraft>(newDraft());
  const [equipOpen, setEquipOpen] = useState(false);
  // Its equipment decides what it asks for (a weight, a band level, both or neither), once the database keeps it.
  const kitReady = equipmentKnown(model);
  const needs = draftNeeds(d, kitReady);
  const clash = inWorkout(d, list);
  const problem = clash ? '' : draftProblem(d);
  const put = (patch: Partial<NewDraft>) => setD({ ...d, ...patch });
  const p = pickList(addable(model, list), { areas, everything, q });
  const say = (text: string) => text && AccessibilityInfo.announceForAccessibility(text);
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: t.colors.scrim }}>
        <View style={{ maxHeight: '90%', backgroundColor: t.colors.surface, borderTopLeftRadius: t.radius.xl, borderTopRightRadius: t.radius.xl, boxShadow: t.elevation.overlay }}>
          <ScrollView contentContainerStyle={{ padding: t.space[5], paddingBottom: t.space[7] }} keyboardShouldPersistTaps="handled">
            <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>
              Add exercise
            </Text>
            <View style={{ marginTop: t.space[3] }}>
              <SegmentedControl
                label="Add exercise from"
                options={TABS.map((x) => x.label)}
                value={(TABS.find((x) => x.value === mode) ?? TABS[0]).label}
                onChange={(v) => setMode((TABS.find((x) => x.label === v) ?? TABS[0]).value)}
              />
            </View>
            {note ? <Body style={{ marginTop: t.space[3] }}>{note}</Body> : null}
            {mode === 'lib' ? (
              <View>
            <TextInput
              accessibilityLabel="Search exercises"
              value={q}
              onChangeText={(text) => {
                setQ(text);
                say(pickList(addable(model, list), { areas, everything, q: text }).announce);
              }}
              placeholder="Search exercises"
              placeholderTextColor={t.colors.muted}
              style={{ color: t.colors.ink, fontSize: t.text.base, minHeight: 48, backgroundColor: t.colors.surface, borderColor: t.colors.line, borderWidth: 1, borderRadius: t.radius.md, paddingHorizontal: t.space[3], marginTop: t.space[2] }}
            />
            {p.filterNote || p.narrowLabel ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2], marginTop: t.space[2] }}>
                {p.filterNote ? <Body tone="muted">{p.filterNote}</Body> : null}
                <Pressable accessibilityRole="button" onPress={() => setEverything(!everything)} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <Body tone="accent" bold>
                    {p.narrowLabel || 'Show everything'}
                  </Body>
                </Pressable>
              </View>
            ) : null}
            {p.items.map((e) => {
              const row = addRow(list, e);
              return (
                <View key={e.name} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], minHeight: 56, borderBottomWidth: 1, borderBottomColor: t.colors.line }}>
                  <View style={{ flex: 1, paddingVertical: t.space[2] }}>
                    <Body bold>{e.name}</Body>
                    {row.detail ? <Body tone="muted">{row.detail}</Body> : null}
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={row.addAria}
                    onPress={() => {
                      const r = addTo(list, e);
                      if (!r) return;
                      onAdd(r.list);
                      setNote(r.text);
                      say(r.text);
                    }}
                    style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Text style={{ color: t.colors.accentDeep, fontSize: t.text.xl, fontWeight: t.weight.bold }}>+</Text>
                  </Pressable>
                </View>
              );
            })}
            {p.emptyNote ? <Body tone="muted" style={{ marginTop: t.space[3] }}>{p.emptyNote}</Body> : null}
            {/* Searched for one that isn't there: make it, under that name. */}
            {q.trim() && !p.items.length ? (
              <Pressable accessibilityRole="button" onPress={() => { setD(newDraft(q.trim())); setMode('new'); }} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
                <Body tone="accent" bold>{'Create “' + q.trim() + '”'}</Body>
              </Pressable>
            ) : null}
            {p.more ? <Body tone="muted" style={{ marginTop: t.space[3] }}>{p.more}</Body> : null}
            {/* Opens the real Spellbook, which comes back with the exercise added. */}
            <Pressable
              accessibilityRole="button"
              onPress={onBrowse}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 48, marginTop: t.space[2], borderTopWidth: 1, borderTopColor: t.colors.line, backgroundColor: pressed ? t.colors.mist : 'transparent' })}
            >
              <Body bold style={{ flex: 1 }}>
                Browse the full Spellbook
              </Body>
              <Text importantForAccessibility="no" style={{ color: t.colors.muted, fontSize: t.text.xl }}>
                ›
              </Text>
            </Pressable>
              </View>
            ) : mode === 'photo' ? (
              <PhotoAdd
                model={model}
                list={list}
                addable={addable(model, list)}
                workoutName={workoutName}
                online={online}
                idToken={idToken}
                onAdd={(next, text) => {
                  onAdd(next);
                  setNote(text);
                  say(text);
                }}
                onFresh={async (fresh) => {
                  if (!(await onFresh(fresh))) setNote('They’re in this workout, but couldn’t be saved to your Spellbook. Check your connection.');
                }}
              />
            ) : (
              <View>
                <TextInput
                  accessibilityLabel="Exercise name"
                  value={d.name}
                  onChangeText={(name) => put({ name })}
                  placeholder="Name"
                  placeholderTextColor={t.colors.muted}
                  style={{ color: t.colors.ink, fontSize: t.text.base, minHeight: 48, backgroundColor: t.colors.surface, borderColor: clash ? t.colors.danger : t.colors.line, borderWidth: 1, borderRadius: t.radius.md, paddingHorizontal: t.space[3] }}
                />
                {clash ? <Text style={{ color: t.colors.danger, fontSize: t.text.sm, marginTop: t.space[1] }}>{clash}</Text> : null}
                {kitReady ? <EquipmentChoice open={equipOpen} onToggle={() => setEquipOpen(!equipOpen)} picked={d.equipment || []} onChange={(equipment) => put({ equipment })} /> : null}
                {timeReady ? (
                  <View style={{ marginTop: t.space[3] }}>
                    <SegmentedControl label="Counted by" options={['Reps', 'Time']} value={d.time !== undefined ? 'Time' : 'Reps'} onChange={(v) => put({ time: v === 'Time' ? d.time || '30' : undefined })} />
                  </View>
                ) : null}
                <StepperRow label="Sets" value={d.sets} onChange={(x) => put({ sets: x.replace(/[^0-9]/g, '') })} onLess={() => put({ sets: num(d.sets, -1, 1) })} onMore={() => put({ sets: num(d.sets, 1, 1) })} lessAria="One set fewer" moreAria="One set more" />
                {d.time !== undefined ? (
                  <StepperRow label="Time" unit="sec" value={d.time} onChange={(x) => put({ time: x.replace(/[^0-9]/g, '') })} onLess={() => put({ time: num(d.time!, -5, 5) })} onMore={() => put({ time: num(d.time!, 5, 5) })} lessAria="5 seconds less" moreAria="5 seconds more" />
                ) : (
                  <StepperRow label="Reps" value={d.reps} onChange={(x) => put({ reps: x.replace(/[^0-9]/g, '') })} onLess={() => put({ reps: num(d.reps, -1, 1) })} onMore={() => put({ reps: num(d.reps, 1, 1) })} lessAria="One rep fewer" moreAria="One rep more" />
                )}
                {d.time === undefined && needs.weighted ? (
                  <StepperRow label="Weight" unit="lb" decimal value={d.weight} onChange={(x) => put({ weight: x.replace(/[^0-9.]/g, '') })} onLess={() => put({ weight: num(d.weight, -5, 0).replace(/^0$/, '') })} onMore={() => put({ weight: num(d.weight, 5, 0) })} lessAria="5 lb lighter" moreAria="5 lb heavier" />
                ) : null}
                <StepperRow label="Rest" unit="sec" value={d.rest} onChange={(x) => put({ rest: x.replace(/[^0-9]/g, '') })} onLess={() => put({ rest: num(d.rest, -15, 0) })} onMore={() => put({ rest: num(d.rest, 15, 0) })} lessAria="15 seconds less rest" moreAria="15 seconds more rest" />
                {needs.band ? (
                  <View style={{ marginTop: t.space[4] }}>
                    <Body tone="slate" bold>
                      Band
                    </Body>
                    <View accessibilityRole="radiogroup" accessibilityLabel="Band" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2], marginTop: t.space[2] }}>
                      {BAND_LEVELS.map((l) => {
                        const on = bandLevelOf(d.band) === l;
                        return (
                          <Pressable
                            key={l}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: on }}
                            onPress={() => setD(pickBand(d, l))}
                            style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[3], borderRadius: t.radius.full, borderWidth: 1.5, borderColor: on ? t.colors.accent : t.colors.line, backgroundColor: t.colors.surface }}
                          >
                            <Body bold={on}>{l}</Body>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}
                {!needs.weighted && !needs.band ? (
                  <Body tone="muted" style={{ marginTop: t.space[2] }}>
                    Bodyweight, so there’s no weight to set.
                  </Body>
                ) : null}
                <AreaChoice
                  areas={AREAS.map((a) => ({ name: a, on: d.areas.includes(a), toggle: () => setD(toggleArea(d, a)) }))}
                  muscles={musclesKnown(model) ? muscleChoice(d.name, d.areas, d.muscles, (muscles) => put({ muscles })) : null}
                />
                {/* Its icon, as the web's form offers: the grid, the dumbbell picked until another is. */}
                <Body tone="slate" bold style={{ marginTop: t.space[4] }}>
                  Icon
                </Body>
                <View style={{ marginTop: t.space[2] }}>
                  <IconGrid icon={d.icon || 'h'} onPick={(icon) => put({ icon })} />
                </View>
                {/* Done one side at a time: it goes in twice, as Left and Right. Guessed from the name until switched. */}
                <SwitchRow label="Each side" note={sidedOf(d) ? 'Goes in twice, once for the left side and once for the right.' : 'Goes in once.'} value={sidedOf(d)} onChange={(on) => put({ sided: on })} />
                {problem ? <Body tone="muted" style={{ marginTop: t.space[4] }}>{problem}</Body> : null}
              </View>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[5] }}>
              <Button variant="quiet" label="Close" onPress={onClose} />
              {mode === 'new' ? (
                <View style={{ flex: 1 }}>
                  <Button
                    label="Add to workout"
                    disabled={!!problem || !!clash}
                    onPress={() => {
                      const r = addNew(list, d, musclesKnown(model), kitReady);
                      if (!r) return;
                      onAdd(r.list);
                      setNote(r.text);
                      say(r.text);
                      setD(newDraft());
                      setMode('lib');
                    }}
                  />
                </View>
              ) : null}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
