import { Redirect, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { starbookPage, STARBOOK_TITLE } from '@moonshot/core/moonwalk/starbook';
import { usePlanContext } from '../src/data/PlanContext';
import { FindGlyph, rarityLook } from '../src/moonwalk/MoonwalkCard';
import { Card, SpellbookPage } from '../src/spellbook/Page';
import { useTheme } from '../src/ui/theme';
import { Body } from '../src/ui/Type';

/**
 * The Starbook, from Profile's Moonwalk rows and the pouch's See in Starbook, as the web app has it (moonwalk spec,
 * rules 7–8): "12 of 324 found", its bar, a chip for each set with how many are found in it, and the set picked with
 * its hint, its 27 Finds (a found one by name with its copies, the rest "Not found yet" in a dashed ring) and how many
 * of each rarity a set has.
 */
export default function Starbook() {
  const t = useTheme();
  const params = useLocalSearchParams<{ set?: string }>();
  const { model, session } = usePlanContext();
  const [set, setSet] = useState(() => Number(params.set) || 0);
  const v = useMemo(() => (model ? starbookPage(model.found || [], set) : null), [model, set]);
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;
  if (!v) {
    return (
      <SpellbookPage eyebrow="" title={STARBOOK_TITLE}>
        <Body tone="muted" style={{ marginTop: t.space[4] }}>
          Loading…
        </Body>
      </SpellbookPage>
    );
  }
  return (
    <SpellbookPage eyebrow="" title={STARBOOK_TITLE}>
      <Body tone="muted" style={{ marginTop: t.space[1] }}>
        {v.intro}
      </Body>
      <View accessibilityRole="progressbar" accessibilityLabel="Starbook filled" accessibilityValue={{ min: 0, max: 100, now: Math.round(v.pct), text: v.label }} style={{ height: 8, borderRadius: 4, backgroundColor: t.colors.mist, marginTop: t.space[3], overflow: 'hidden' }}>
        <View style={{ width: v.pct + '%', height: 8, borderRadius: 4, backgroundColor: t.colors.accent }} />
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Set" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2], marginTop: t.space[4] }}>
        {v.sets.map((s, k) => (
          <Pressable
            key={s.key}
            accessibilityRole="radio"
            accessibilityState={{ checked: s.on }}
            onPress={() => setSet(k)}
            style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[3], borderRadius: t.radius.full, borderWidth: s.on ? 2 : 1, borderColor: s.on ? t.colors.accent : t.colors.line, backgroundColor: t.colors.surface }}
          >
            <Text style={{ color: s.on ? t.colors.accentDeep : t.colors.slate, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{s.label + ' · ' + s.have}</Text>
          </Pressable>
        ))}
      </View>
      <Card title={v.setName} aside={v.setLabel}>
        <Body tone="muted">{v.setHint}</Body>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: t.space[4], rowGap: t.space[3] }}>
          {v.tiles.map((f) => {
            const l = rarityLook(t, f.rarity);
            return (
              <View key={f.key} accessible accessibilityLabel={f.aria} style={{ width: '25%', alignItems: 'center', gap: t.space[1], paddingHorizontal: t.space[1] }}>
                <FindGlyph rarity={f.rarity} found={f.found} />
                <Text numberOfLines={2} style={{ color: f.found ? t.colors.ink : t.colors.muted, fontSize: t.text.sm, textAlign: 'center' }}>
                  {f.found ? f.name : f.rarityLabel}
                </Text>
                {f.copies > 1 ? <Text style={{ color: l.deep, fontSize: t.text.sm }}>{'×' + f.copies}</Text> : null}
              </View>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: t.space[4], rowGap: t.space[2], marginTop: t.space[4] }}>
          {v.rarities.map((r) => {
            const l = rarityLook(t, r.key);
            return (
              <View key={r.key} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: l.fill, borderWidth: 1.5, borderColor: l.deep }} />
                <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{r.per + ' ' + r.label}</Text>
              </View>
            );
          })}
        </View>
      </Card>
    </SpellbookPage>
  );
}
