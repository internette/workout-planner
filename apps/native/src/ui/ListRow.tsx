import { Pressable, Text, View } from 'react-native';
import { useTheme } from './theme';
import { Body, Micro, Subheading } from './Type';

/**
 * A list row with a chevron, as the design system's ListRow: an optional eyebrow, a title and a line under it, and it
 * opens something. `card` stands on its own; `plain` sits inside another card, such as the foot of today's quest.
 */
export function ListRow({ eyebrow, title, meta, onPress, variant = 'card', icon }: { eyebrow?: string; title: string; meta: string; onPress: () => void; variant?: 'card' | 'plain'; icon?: React.ReactNode }) {
  const t = useTheme();
  const card = variant === 'card';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[eyebrow, title, meta].filter(Boolean).join('. ')}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: t.space[3],
        minHeight: 56,
        padding: card ? t.space[4] : 0,
        paddingVertical: t.space[3],
        borderRadius: t.radius.lg,
        backgroundColor: pressed ? t.colors.mist : card ? t.colors.surface : 'transparent',
        boxShadow: card ? t.elevation.hairline : undefined,
      })}
    >
      {icon}
      <View style={{ flex: 1 }}>
        {eyebrow ? <Micro>{eyebrow}</Micro> : null}
        <Subheading style={eyebrow ? { marginTop: t.space[1] } : undefined}>{title}</Subheading>
        <Body tone="muted" style={{ marginTop: t.space[1] }}>{meta}</Body>
      </View>
      <Text style={{ color: t.colors.accentDeep, fontSize: t.text.xl }}>›</Text>
    </Pressable>
  );
}
