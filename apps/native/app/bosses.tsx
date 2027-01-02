import { Redirect } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { isoOf } from '@moonshot/core/helpers';
import { bossesPage, crestLine, type BossTrophy } from '@moonshot/core/boss/trophies';
import { usePlanContext } from '../src/data/PlanContext';
import { BossGlyph } from '../src/boss/BossGlyph';
import { useWornCrest, wearCrest } from '../src/boss/crest';
import { Card, SpellbookPage } from '../src/spellbook/Page';
import { useTheme } from '../src/ui/theme';
import { Body } from '../src/ui/Type';

/**
 * Bosses, from Profile's Bosses row, as the web app has it (profile spec, rule 4): "2 of 40 beaten", the trophies (the
 * bosses beaten, drawn in their rank's deep shade on its tint; the one being fought ringed; the next few still ahead,
 * eyeless), a beaten boss tapped to wear its crest on the profile picture (tapped again to take it off), and the next
 * boss or the one being fought.
 */
export default function Bosses() {
  const t = useTheme();
  const { model, session } = usePlanContext();
  const v = useMemo(() => (model ? bossesPage(model, isoOf(new Date())) : null), [model]);
  const worn = useWornCrest(v?.won);
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;
  if (!v) {
    return (
      <SpellbookPage eyebrow="" title="Bosses">
        <Body tone="muted" style={{ marginTop: t.space[4] }}>
          Loading…
        </Body>
      </SpellbookPage>
    );
  }
  const c = t.colors as unknown as Record<string, string>;
  const look = (b: BossTrophy) => ({
    tint: c[b.color + 'Tint'] ?? t.colors.accentTint,
    deep: b.color === 'slate' ? t.colors.slate : (c[b.color + 'Deep'] ?? t.colors.accentDeep),
  });
  // A beaten boss on its rank's tint; the one being fought gets the accent ring, and the crest worn the same ring
  // with a gap, as a chosen swatch has.
  const tile = (b: BossTrophy, wearing: boolean) => (
    <View
      style={{
        width: 60,
        height: 60,
        borderRadius: t.radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: b.won ? look(b).tint : t.colors.mist,
        borderWidth: b.fighting && !wearing ? 2 : 0,
        borderColor: t.colors.accent,
        ...(wearing ? { outlineWidth: 2, outlineOffset: 2, outlineColor: t.colors.accent, outlineStyle: 'solid' as const } : {}),
      }}
    >
      <BossGlyph k={b.k} fill={b.won || b.fighting ? look(b).deep : t.colors.outline} size={36} faded={!b.won && !b.fighting} solid />
    </View>
  );
  return (
    <SpellbookPage eyebrow="" title="Bosses" count={v.count}>
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: t.space[3] }}>
          {v.trophies.map((b) => (
            <View key={b.k} style={{ width: '25%', alignItems: 'center' }}>
              {b.won ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: worn === b.k }}
                  accessibilityLabel={'Wear the ' + b.label + ' crest'}
                  onPress={() => wearCrest(worn === b.k ? null : b.k)}
                  style={{ alignItems: 'center', gap: t.space[1], paddingVertical: t.space[1], borderRadius: t.radius.md }}
                >
                  {tile(b, worn === b.k)}
                  <Text style={{ color: t.colors.ink, fontSize: t.text.sm, textAlign: 'center' }}>{b.label}</Text>
                </Pressable>
              ) : (
                <View style={{ alignItems: 'center', gap: t.space[1], paddingVertical: t.space[1] }}>
                  {tile(b, false)}
                  <Text style={{ color: t.colors.muted, fontSize: t.text.sm, textAlign: 'center' }}>{b.label}</Text>
                </View>
              )}
            </View>
          ))}
        </View>
        {v.won.length ? (
          <Body tone="muted" style={{ marginTop: t.space[3] }}>
            {crestLine(worn)}
          </Body>
        ) : null}
        {v.next ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: t.space[3], marginTop: t.space[4] }}>
            <View>
              <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{v.next.label}</Text>
              <Body bold>{v.next.value}</Body>
            </View>
            <Body tone="slate">{v.next.aside}</Body>
          </View>
        ) : null}
      </Card>
    </SpellbookPage>
  );
}
