import { Pressable, Text, View } from 'react-native';
import { useTheme } from './theme';
import { Body } from './Type';

// Picking an exercise's target areas, as the web's (workout editor spec, rules 7 and 19): the label, then a chip per
// area to turn on or off. Under each area that's on and has more than one muscle, its muscles ("Arms: which
// muscles?"), once the database can keep them; a muscle guessed from the name is outlined in the deep accent, not
// filled, with "Looks like Biceps. Tap to keep, or pick others." under them.

export type AreaToggle = { name: string; on: boolean; toggle: () => void };
export type MuscleChoice = { groups: { area: string; chips: { name: string; on: boolean; guess: boolean; toggle: () => void }[] }[]; hint: string };

export function AreaChoice({ areas, muscles }: { areas: AreaToggle[]; muscles: MuscleChoice | null }) {
  const t = useTheme();
  const chip = (key: string, label: string, on: boolean, guess: boolean, toggle: () => void, a11y?: string) => (
    <Pressable
      key={key}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={a11y}
      onPress={toggle}
      style={{
        minHeight: 44,
        justifyContent: 'center',
        paddingHorizontal: t.space[3],
        borderRadius: t.radius.full,
        borderWidth: 1.5,
        borderColor: on ? t.colors.accent : guess ? t.colors.accentDeep : t.colors.line,
        backgroundColor: t.colors.surface,
      }}
    >
      <Text style={{ color: guess && !on ? t.colors.accentDeep : t.colors.ink, fontSize: t.text.base, fontWeight: on ? t.weight.bold : t.weight.regular }}>{label}</Text>
    </Pressable>
  );
  return (
    <View>
      <Body tone="slate" bold style={{ marginTop: t.space[4] }}>
        Target areas
      </Body>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2], marginTop: t.space[2] }}>
        {areas.map((a) => chip(a.name, a.name, a.on, false, a.toggle))}
      </View>
      {muscles && muscles.groups.length ? (
        <View style={{ gap: t.space[3], marginTop: t.space[3] }}>
          {muscles.groups.map((g) => (
            <View key={g.area} accessibilityLabel={g.area + ' muscles'} style={{ paddingLeft: t.space[3], borderLeftWidth: 2, borderLeftColor: t.colors.line }}>
              <Body tone="muted" style={{ marginBottom: t.space[2] }}>
                {g.area}: which muscles?
              </Body>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
                {g.chips.map((c) => chip(c.name, c.name, c.on, c.guess, c.toggle, c.guess ? c.name + ', guessed from the name' : undefined))}
              </View>
            </View>
          ))}
          {muscles.hint ? <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.medium }}>{muscles.hint}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}
