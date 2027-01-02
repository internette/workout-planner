import { View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import type { TierColor, unlockedCard } from '@moonshot/core/achievements/page';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { useTheme } from '../ui/theme';
import { Body, Subheading } from '../ui/Type';

type Card = ReturnType<typeof unlockedCard>;

/** An achievement's badge, as on the Achievements page: a soft star in its tier's color on that color's tint. */
function Badge({ color, size }: { color: TierColor; size: number }) {
  const t = useTheme();
  const c = t.colors as unknown as Record<string, string>;
  return (
    <View style={{ width: size, height: size, borderRadius: t.radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: c[color + 'Tint'] ?? t.colors.accentTint }}>
      <Svg width={size * 0.55} height={size * 0.55} viewBox="0 0 24 24">
        <Polygon
          points="12,3.2 14.6,8.9 20.8,9.6 16.2,13.8 17.5,19.9 12,16.8 6.5,19.9 7.8,13.8 3.2,9.6 9.4,8.9"
          fill={c[color] ?? t.colors.accent}
          stroke={color === 'slate' ? t.colors.slate : (c[color + 'Deep'] ?? t.colors.accentDeep)}
          strokeWidth={2}
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}

/** What a session unlocked, as the web's card (ranks spec, rule 21c): the newest up top, up to four more under it,
 * See all (the Achievements page) and Nice. */
export function AchievementUnlock({ card, onClose, onSeeAll }: { card: Card | null; onClose: () => void; onSeeAll: () => void }) {
  const t = useTheme();
  const top = card?.top;
  return (
    <Sheet open={!!top} onClose={onClose} title={card?.title ?? ''}>
      {top ? (
        <View style={{ alignItems: 'center', gap: t.space[2], marginTop: t.space[4] }}>
          <Badge color={top.color} size={84} />
          <Subheading style={{ textAlign: 'center' }}>{top.name}</Subheading>
          <Body tone="muted" style={{ textAlign: 'center' }}>{top.how}</Body>
        </View>
      ) : null}
      {card && card.rest.length ? (
        <View style={{ marginTop: t.space[4], paddingTop: t.space[3], borderTopWidth: 1, borderTopColor: t.colors.line, gap: t.space[2] }}>
          {card.rest.map((r) => (
            <View key={r.key} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
              <Badge color={r.color} size={32} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Body bold>{r.name}</Body>
                <Body tone="muted" style={{ fontSize: t.text.sm }}>{r.how}</Body>
              </View>
            </View>
          ))}
          {card.more ? <Body tone="muted" style={{ fontSize: t.text.sm }}>{card.more}</Body> : null}
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: t.space[2], marginTop: t.space[5] }}>
        <View style={{ flex: 1 }}>
          <Button variant="outline" label="See all" onPress={onSeeAll} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Nice" onPress={onClose} />
        </View>
      </View>
    </Sheet>
  );
}
