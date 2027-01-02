import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SyncPill } from '../ui/SyncPill';
import { useTheme } from '../ui/theme';

// What the Spellbook's own pages share: Back to the Spellbook with the page's action beside it, the eyebrow and title,
// small chips, a stat row, a card, and a red Delete at the foot.

export function SpellbookPage({ action, eyebrow, title, count, children }: { action?: ReactNode; eyebrow: string; title: string; count?: string; children: ReactNode }) {
  const t = useTheme();
  const router = useRouter();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView contentContainerStyle={{ padding: t.space[5], paddingBottom: t.space[7] }}>
        <SyncPill />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={{ minHeight: 48, justifyContent: 'center', paddingRight: t.space[3] }}>
            <Text style={{ color: t.colors.accentDeep, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>‹ Back</Text>
          </Pressable>
          {action}
        </View>
        <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold, marginTop: t.space[4] }}>{eyebrow}</Text>
        {/* One page top: the title, with a count beside it when the page has one ("2 of 40 beaten"). */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: t.space[2] }}>
          <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold }}>
            {title}
          </Text>
          {count ? <Text style={{ color: t.colors.muted, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{count}</Text> : null}
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Chips({ items, onPress }: { items: string[]; onPress?: (i: number) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2], marginTop: t.space[3] }}>
      {items.map((x, i) =>
        onPress ? (
          <Pressable key={i} accessibilityRole="button" onPress={() => onPress(i)} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[3], borderRadius: t.radius.full, backgroundColor: t.colors.mist }}>
            <Text style={{ color: t.colors.slate, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{x + '  ›'}</Text>
          </Pressable>
        ) : (
          <View key={i} style={{ paddingVertical: t.space[1], paddingHorizontal: t.space[3], borderRadius: t.radius.full, backgroundColor: t.colors.mist }}>
            <Text style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{x}</Text>
          </View>
        ),
      )}
    </View>
  );
}

export function Stats({ stats }: { stats: { label: string; value: string }[] }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[4] }}>
      {stats.map((s) => (
        <View key={s.label} style={{ minWidth: 72 }}>
          <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6 }}>{s.label.toUpperCase()}</Text>
          <Text style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold, marginTop: t.space[1] }}>{s.value}</Text>
        </View>
      ))}
    </View>
  );
}

export function Card({ children, title, aside }: { children: ReactNode; title?: string; aside?: string }) {
  const t = useTheme();
  return (
    <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[4], marginTop: t.space[4] }}>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: t.space[2], marginBottom: t.space[2] }}>
          <Text accessibilityRole="header" style={{ flex: 1, color: t.colors.ink, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6 }}>
            {title.toUpperCase()}
          </Text>
          {aside ? <Text style={{ color: t.colors.accentDeep, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{aside}</Text> : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function DeleteLink({ label, onPress }: { label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start', marginTop: t.space[6] }}>
      <Text style={{ color: t.colors.danger, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{label}</Text>
    </Pressable>
  );
}

/** A notice said once a change is saved: "“Face Pull” saved." It stays until the page is left. */
export function Notice({ text }: { text: string }) {
  const t = useTheme();
  if (!text) return null;
  return (
    <View accessibilityLiveRegion="polite" style={{ marginTop: t.space[3], padding: t.space[3], borderRadius: t.radius.lg, borderWidth: 1, borderColor: t.colors.accent, backgroundColor: t.colors.surface }}>
      <Text style={{ color: t.colors.ink, fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base) }}>{'✓ ' + text}</Text>
    </View>
  );
}
