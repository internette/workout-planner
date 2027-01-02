import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { AREAS, draftNeeds, equipmentKnown, pickBand, toggleArea, type NewDraft } from '@moonshot/core/editor/create';
import { BAND_LEVELS, bandLevelOf } from '@moonshot/core/bands';
import type { Model } from '@moonshot/core/types';
import { musclesKnown, muscleChoice } from '@moonshot/core/muscles';
import { AreaChoice } from '../ui/AreaChoice';
import { IconGrid } from '../ui/WorkoutIcon';
import { EquipmentChoice } from '../ui/EquipmentChoice';
import { SegmentedControl } from '../ui/SegmentedControl';
import { StepperRow } from '../ui/Stepper';
import { useTheme } from '../ui/theme';
import { Body } from '../ui/Type';

const num = (text: string, n: number, min: number) => String(Math.max(min, (parseInt(text, 10) || 0) + n));

/**
 * A new or edited exercise's fields, as the web's form has them (workout editor spec, rule 19; spellbook spec, rule 9):
 * its name (with a clash said under it), equipment, Reps or Time, sets, reps or time, weight, rest, the band's level,
 * target areas and muscles, and its icon. Shared by Add exercise's Create new and the Spellbook's exercise editor.
 */
export function ExerciseFields({ model, d, setD, clash, timeReady }: { model: Model; d: NewDraft; setD: (d: NewDraft) => void; clash: string; timeReady: boolean }) {
  const t = useTheme();
  const [equipOpen, setEquipOpen] = useState(false);
  const kitReady = equipmentKnown(model);
  const needs = draftNeeds(d, kitReady);
  const put = (patch: Partial<NewDraft>) => setD({ ...d, ...patch });
  return (
    <>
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
    </>
  );
}
