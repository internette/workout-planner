import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { BAND_LEVELS } from '@moonshot/core/bands';
import { countBy, partnerOf, putChanged, removeWords, sheetNumbers, sidesSame, stepNumber, typeNumber, withBand, type NumberKey } from '@moonshot/core/editor/list';
import type { Exercise } from '@moonshot/core/types';
import { AREAS } from '@moonshot/core/editor/create';
import { muscleChoice } from '@moonshot/core/muscles';
import { AreaChoice } from '../ui/AreaChoice';
import { IconPicker } from '../ui/WorkoutIcon';
import { Button } from '../ui/Button';
import { SegmentedControl } from '../ui/SegmentedControl';
import { SwitchRow } from '../ui/Sheet';
import { StepperRow } from '../ui/Stepper';
import { useTheme } from '../ui/theme';
import { Body } from '../ui/Type';

// An exercise's sheet in Edit, as the web's (workout editor spec, rule 7): Counted by Reps or Time, Weight (or the band
// level), Reps or Time, Sets and Rest, each with − and + and a box to type in; Last time; Same for both sides; the
// target areas and their muscles (once the database keeps muscles); and Remove. Save keeps the changes in the edit (saved with Save at the bottom of Edit); Cancel puts it back as it was.

export function EditExerciseSheet({
  list,
  name,
  timeReady,
  lastTime,
  split,
  onCancel,
  onSave,
  onRemove,
}: {
  list: Exercise[];
  name: string;
  /** A time per set can be saved (the timed-holds migration has run). */
  timeReady: boolean;
  lastTime: string;
  /** "Same for both sides" as switched by hand (true for off), if it was. */
  split: boolean | undefined;
  onCancel: () => void;
  onSave: (list: Exercise[], split: boolean | undefined) => void;
  onRemove: (names: string[], notice: string) => void;
}) {
  const t = useTheme();
  const start = list.find((x) => x.name === name);
  const [e, setE] = useState<Exercise | undefined>(start);
  const [splitNow, setSplit] = useState(split);
  const [iconsOpen, setIconsOpen] = useState(false);
  if (!e || !start) return null;
  const n = sheetNumbers(e);
  const partner = partnerOf(list, name);
  const same = !!partner && sidesSame(list, name, splitNow);
  const words = removeWords(list, name);
  const step = (key: NumberKey, dir: 1 | -1) => setE(stepNumber(e, key, dir));
  const type = (key: NumberKey) => (text: string) => setE(typeNumber(e, key, text));
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onCancel}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: t.colors.scrim }}>
        <View style={{ maxHeight: '90%', backgroundColor: t.colors.surface, borderTopLeftRadius: t.radius.xl, borderTopRightRadius: t.radius.xl, boxShadow: t.elevation.overlay }}>
          <ScrollView contentContainerStyle={{ padding: t.space[6], paddingBottom: t.space[7] }} keyboardShouldPersistTaps="handled">
            <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>
              {e.name}
            </Text>
            {timeReady ? (
              <View style={{ marginTop: t.space[4] }}>
                <SegmentedControl label="Counted by" options={['Reps', 'Time']} value={n.timed ? 'Time' : 'Reps'} onChange={(v) => setE(countBy(e, v === 'Time' ? 'time' : 'reps'))} />
              </View>
            ) : null}
            <View style={{ marginTop: t.space[3] }}>
              {n.weighted ? (
                <StepperRow label="Weight" unit="lb" decimal value={n.weight} onChange={type('weight')} onLess={() => step('weight', -1)} onMore={() => step('weight', 1)} lessAria={n.step + ' lb lighter'} moreAria={n.step + ' lb heavier'} />
              ) : null}
              {n.timed ? (
                <StepperRow label="Time" unit="sec" value={n.time} onChange={type('time')} onLess={() => step('time', -1)} onMore={() => step('time', 1)} lessAria="5 seconds less" moreAria="5 seconds more" />
              ) : (
                <StepperRow label="Reps" value={n.reps} onChange={type('reps')} onLess={() => step('reps', -1)} onMore={() => step('reps', 1)} lessAria="One rep fewer" moreAria="One rep more" />
              )}
              <StepperRow label="Sets" value={n.sets} onChange={type('sets')} onLess={() => step('sets', -1)} onMore={() => step('sets', 1)} lessAria="One set fewer" moreAria="One set more" />
              <StepperRow label="Rest" unit="sec" value={n.rest} onChange={type('rest')} onLess={() => step('rest', -1)} onMore={() => step('rest', 1)} lessAria="15 seconds less rest" moreAria="15 seconds more rest" />
            </View>
            {n.band !== undefined ? (
              <View style={{ marginTop: t.space[4] }}>
                <Body tone="slate" bold>
                  Band
                </Body>
                <View accessibilityRole="radiogroup" accessibilityLabel="Band" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2], marginTop: t.space[2] }}>
                  {BAND_LEVELS.map((l) => {
                    const on = n.band === l;
                    return (
                      <Pressable
                        key={l}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: on }}
                        onPress={() => setE(withBand(e, on ? null : l))}
                        style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[3], borderRadius: t.radius.full, borderWidth: 1.5, borderColor: on ? t.colors.accent : t.colors.line, backgroundColor: t.colors.surface }}
                      >
                        <Body bold={on}>{l}</Body>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
            {lastTime ? <Body tone="muted" style={{ marginTop: t.space[4], fontVariant: ['tabular-nums'] }}>{lastTime}</Body> : null}
            {/* Both sides keep the same sets, weight and rest unless switched off here. */}
            {partner ? (
              <SwitchRow
                label="Same for both sides"
                note="The other side takes these numbers too."
                value={same}
                onChange={(on) => setSplit(!on)}
              />
            ) : null}
            <AreaChoice
              areas={AREAS.map((a) => {
                const on = (e.areas || []).includes(a);
                return { name: a, on, toggle: () => setE({ ...e, areas: on ? (e.areas || []).filter((x) => x !== a) : (e.areas || []).concat(a) }) };
              })}
              muscles={e.muscles === undefined ? null : muscleChoice(e.name, e.areas || [], e.muscles, (muscles) => setE({ ...e, muscles }))}
            />
            {/* Its icon and removing it, with the rest of its settings. Removing closes the sheet; Undo is under the list. */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: t.space[2], marginTop: t.space[4], paddingTop: t.space[3], borderTopWidth: 1, borderTopColor: t.colors.line }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space[3], flexGrow: 1 }}>
                <IconPicker
                  size="sm"
                  icon={e.i || 'h'}
                  open={iconsOpen}
                  onToggle={() => setIconsOpen(!iconsOpen)}
                  onPick={(i) => {
                    setE({ ...e, i });
                    setIconsOpen(false);
                  }}
                  label={'Choose icon for ' + e.name}
                />
                {iconsOpen ? null : (
                  <Body tone="muted" style={{ lineHeight: 44 }}>
                    Icon
                  </Body>
                )}
              </View>
              {words.sideLabel ? <Button variant="quiet" size="sm" label={words.sideLabel} onPress={() => onRemove([name], words.sideNotice)} /> : null}
              <Button variant="quiet" tone="danger" size="sm" label={'✕ ' + words.label} a11y={words.aria} onPress={() => onRemove(partner ? [name, partner.name] : [name], words.notice)} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[5] }}>
              <Button variant="quiet" label="Cancel" onPress={onCancel} />
              <View style={{ flex: 1 }}>
                <Button label="Save" onPress={() => onSave(putChanged(list, name, e, same), splitNow)} />
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
