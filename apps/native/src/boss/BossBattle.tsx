import { useEffect } from 'react';
import { AccessibilityInfo, Modal, ScrollView, Text, View } from 'react-native';
import { nativeTheme, ACCENTS } from '@moonshot/design-system/native';
import type { BossAppearWords, BossWonWords } from '@moonshot/core/boss/ceremony';
import { Button } from '../ui/Button';
import { useTheme } from '../ui/theme';
import { FindGlyph } from '../moonwalk/MoonwalkCard';
import { BossGlyph } from './BossGlyph';

/**
 * The boss battle's two ceremonies, full screen like the rank-up (ranks spec, rules 6–10): a boss appearing at its
 * rank (Begin the battle), and a boss beaten, with its loot (Continue). Night and its words stay the same deep ink and
 * white in light and dark, as on the web.
 */
export function BossBattle({ appear, won, onClose }: { appear: BossAppearWords | null; won: BossWonWords | null; onClose: () => void }) {
  const t = useTheme();
  const fixed = nativeTheme('light').colors;
  // The tiles' faint white wash on the night, as dark mode's line color.
  const wash = nativeTheme('dark').colors.line;
  const c = fixed as unknown as Record<string, string>;
  const open = !!(appear || won);
  useEffect(() => {
    if (appear) AccessibilityInfo.announceForAccessibility(appear.eyebrow + '. ' + appear.name + ' ' + appear.line);
    else if (won) AccessibilityInfo.announceForAccessibility(won.title + '. ' + won.line);
  }, [appear, won]);
  const soft = { color: fixed.surface, opacity: 0.85 };
  const tile = { flexBasis: '45%' as const, flexGrow: 1, padding: t.space[3], borderRadius: t.radius.lg, backgroundColor: wash };
  const stat = (label: string, value: string) => (
    <View key={label} style={tile} accessibilityLabel={label + ': ' + value}>
      <Text style={[soft, { fontSize: t.text.sm }]}>{label}</Text>
      <Text style={{ color: fixed.surface, fontSize: t.text.xl, fontWeight: t.weight.bold, marginTop: t.space[1] }}>{value}</Text>
    </View>
  );
  const bright = (color: string) => (color === 'gold' ? fixed.gold : (c[color] ?? fixed.accent));
  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: fixed.ink }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: t.space[5], paddingVertical: t.space[7] * 2, gap: t.space[3] }}>
          {appear ? (
            <>
              <Text style={{ color: fixed.peach, fontSize: t.text.sm, fontWeight: t.weight.bold, letterSpacing: 1.5, textTransform: 'uppercase' }}>{appear.eyebrow}</Text>
              <BossGlyph k={appear.k} fill={bright(appear.color)} size={180} />
              <Text accessibilityRole="header" style={{ color: fixed.surface, fontSize: t.text['3xl'], fontWeight: t.weight.bold, textAlign: 'center' }}>
                {appear.name}
              </Text>
              <Text style={[soft, { fontSize: t.text.lg, textAlign: 'center' }]}>{appear.line}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2], alignSelf: 'stretch', marginTop: t.space[3] }}>
                {stat('HP', appear.hp)}
                {stat('Time to win', appear.days)}
                {stat(appear.rewardLabel, appear.reward)}
                {stat('Each set', appear.eachSet)}
              </View>
              <View style={{ alignSelf: 'stretch', marginTop: t.space[4] }}>
                <Button size="lg" label={appear.action} onPress={onClose} />
              </View>
            </>
          ) : null}
          {!appear && won ? (
            <>
              <Text style={{ color: fixed.peach, fontSize: t.text.sm, fontWeight: t.weight.bold, letterSpacing: 1.5, textTransform: 'uppercase' }}>{won.eyebrow}</Text>
              <BossGlyph k={won.k} fill={fixed.gold} size={180} faded />
              <Text accessibilityRole="header" style={{ color: fixed.surface, fontSize: t.text['3xl'], fontWeight: t.weight.bold, textAlign: 'center' }}>
                {won.title}
              </Text>
              <Text style={[soft, { fontSize: t.text.lg, textAlign: 'center' }]}>{won.line}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2], alignSelf: 'stretch', marginTop: t.space[3] }}>
                {stat('Bonus', won.bonus)}
                {stat('Bosses beaten', won.count)}
              </View>
              {won.loot.length ? (
                <View style={{ alignSelf: 'stretch', marginTop: t.space[3], gap: t.space[2] }}>
                  <Text style={[soft, { fontSize: t.text.sm, fontWeight: t.weight.bold, letterSpacing: 1.5, textTransform: 'uppercase' }]}>Loot</Text>
                  {won.loot.map((l) => (
                    <View key={l.kind} accessibilityLabel={l.title + '. ' + l.note} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], padding: t.space[3], borderRadius: t.radius.lg, backgroundColor: wash }}>
                      {l.kind === 'crest' ? (
                        <View style={{ width: 40, height: 40, borderRadius: t.radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: won.color === 'gold' ? fixed.goldTint : (c[won.color + 'Tint'] ?? fixed.accentTint) }}>
                          <BossGlyph k={won.k} fill={won.color === 'gold' ? fixed.goldDeep : won.color === 'slate' ? fixed.slate : (c[won.color + 'Deep'] ?? fixed.accentDeep)} size={26} solid />
                        </View>
                      ) : l.kind === 'theme' ? (
                        <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                          <View style={{ width: 28, height: 28, borderRadius: t.radius.full, borderWidth: 2, borderColor: fixed.surface, backgroundColor: ACCENTS.find((a) => a.name === l.accent)?.swatch ?? fixed.gold }} />
                        </View>
                      ) : (
                        <FindGlyph rarity="lunar" size={40} />
                      )}
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: fixed.surface, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{l.title}</Text>
                        <Text style={[soft, { fontSize: t.text.sm }]}>{l.note}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : null}
              <Text style={[soft, { fontSize: t.text.lg, textAlign: 'center', marginTop: t.space[2] }]}>{won.next}</Text>
              <View style={{ alignSelf: 'stretch', marginTop: t.space[4] }}>
                <Button size="lg" label={won.action} onPress={onClose} />
              </View>
            </>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}
