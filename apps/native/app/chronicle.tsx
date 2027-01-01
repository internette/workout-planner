import { Redirect, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { AccessibilityInfo, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isoOf } from '@moonshot/core/helpers';
import { CHRONICLE_SCOPES, chronicleList, scopeDates, type ChronicleScope } from '@moonshot/core/chronicle/list';
import { usePlanContext } from '../src/data/PlanContext';
import { Button } from '../src/ui/Button';
import { DateField } from '../src/ui/DateField';
import { Face } from '../src/ui/Mood';
import { SyncPill } from '../src/ui/SyncPill';
import { TabBar } from '../src/ui/TabBar';
import { useTheme } from '../src/ui/theme';

/**
 * The Chronicle, as the web app has it (chronicle spec, rules 10–11): the title with how many entries, + New, Show
 * entries from (All, Week, 30 days, Range), and the entries newest first under their months. An entry opens to read.
 * + New picks the workout to write about.
 */
export default function Chronicle() {
  const t = useTheme();
  const router = useRouter();
  const { model, loading, reload, session } = usePlanContext();
  const todayIso = isoOf(new Date());
  const [scope, setScope] = useState<ChronicleScope>('all');
  const [range, setRange] = useState({ from: '', to: '' });
  const dates = scope === 'range' ? scopeDates('range', todayIso, range.from, range.to) : scopeDates(scope, todayIso);
  const v = useMemo(() => (model ? chronicleList(model, scope, dates.from, dates.to, todayIso) : null), [model, scope, dates.from, dates.to, todayIso]);
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;

  const colors = { Happy: t.colors.accent, Neutral: t.colors.slate, Sad: t.colors.periwinkle, Mad: t.colors.danger } as const;
  const newEntry = () => router.push('/new-entry');
  const pick = (s: ChronicleScope) => {
    setScope(s);
    if (s === 'range' && !range.from) setRange(scopeDates('range', todayIso));
    if (model) {
      const d = s === 'range' ? scopeDates('range', todayIso, range.from, range.to) : scopeDates(s, todayIso);
      AccessibilityInfo.announceForAccessibility(chronicleList(model, s, d.from, d.to, todayIso).results);
    }
  };
  // The To date never comes before the From date.
  const setFrom = (x: string) => setRange((r) => ({ from: x, to: r.to && r.to < x ? x : r.to }));
  const setTo = (x: string) => setRange((r) => ({ from: r.from, to: r.from && x < r.from ? r.from : x }));

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView contentContainerStyle={{ padding: t.space[5], paddingBottom: t.space[7] }} refreshControl={<RefreshControl refreshing={loading && !!model} onRefresh={reload} tintColor={t.colors.accent} />}>
        <SyncPill />
        {/* One page top: the title, how many beside it, and + New at the right. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
          <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold }}>
            Chronicle
          </Text>
          {v ? <Text style={{ flex: 1, color: t.colors.muted, fontSize: t.text.base }}>{v.count}</Text> : <View style={{ flex: 1 }} />}
          <Button size="sm" label="+ New" a11y="New entry" onPress={newEntry} />
        </View>

        {v && v.blank ? (
          <View style={{ marginTop: t.space[7], alignItems: 'center', gap: t.space[3] }}>
            <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold, textAlign: 'center' }}>
              Your story starts here
            </Text>
            <Text style={{ color: t.colors.slate, fontSize: t.text.base, textAlign: 'center', lineHeight: t.lineHeight(t.text.base) }}>
              After a session, write how it went: how it felt, how hard it was, what to remember. Your moods gather on your Profile.
            </Text>
          </View>
        ) : null}

        {v && !v.blank ? (
          <View style={{ marginTop: t.space[5], gap: t.space[3] }}>
            {/* Show entries from: small chips on the page, so all four fit on a phone. */}
            <View accessibilityRole="radiogroup" accessibilityLabel="Show entries from" style={{ flexDirection: 'row', gap: t.space[2] }}>
              {CHRONICLE_SCOPES.map((o) => {
                const on = o.value === scope;
                return (
                  <Pressable
                    key={o.value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    onPress={() => pick(o.value)}
                    style={{ minHeight: 44, paddingHorizontal: t.space[3], justifyContent: 'center', borderRadius: t.radius.full, borderWidth: 1.5, borderColor: on ? t.colors.accent : t.colors.outline, backgroundColor: on ? t.colors.accent : t.colors.surface }}
                  >
                    <Text style={{ color: on ? t.colors.surface : t.colors.slate, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{o.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            {scope === 'range' ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], borderBottomWidth: 1.5, borderStyle: 'dashed', borderBottomColor: t.colors.outline }}>
                <DateField label="From date" value={range.from || dates.from} onChange={setFrom} />
                <Text importantForAccessibility="no" style={{ color: t.colors.muted, fontSize: t.text.base, fontWeight: t.weight.semibold }}>
                  →
                </Text>
                <DateField label="To date" value={range.to || dates.to} onChange={setTo} min={range.from || dates.from} />
              </View>
            ) : null}
          </View>
        ) : null}

        {v
          ? v.months.map((g) => (
              <View key={g.label}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: t.space[2], marginTop: t.space[5], marginBottom: t.space[2] }}>
                  <Text accessibilityRole="header" style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6 }}>
                    {g.label.toUpperCase()}
                  </Text>
                  <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{g.note}</Text>
                </View>
                <View style={{ gap: t.space[2] }}>
                  {g.rows.map((r) => (
                    <Pressable
                      key={r.id}
                      accessibilityRole="button"
                      accessibilityLabel={r.aria}
                      onPress={() => router.push({ pathname: '/entry/[id]', params: { id: r.id } })}
                      style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, flexDirection: 'row', alignItems: 'flex-start', gap: t.space[3], padding: t.space[4], minHeight: 48 }}
                    >
                      {/* The mood's face; an effort-only entry, a plain circle. */}
                      <View style={{ width: 40, height: 40, borderRadius: t.radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: r.mood ? colors[r.mood] : t.colors.mist }}>
                        {r.mood ? <Face mood={r.mood} size={24} color={t.colors.canvas} /> : null}
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{r.eyebrow}</Text>
                        <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{r.name}</Text>
                        {r.note ? (
                          <Text numberOfLines={1} style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[1] }}>
                            {r.note}
                          </Text>
                        ) : null}
                      </View>
                    </Pressable>
                  ))}
                </View>
              </View>
            ))
          : null}
        {v && v.empty && !v.blank ? <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[6] }}>{v.empty}</Text> : null}
      </ScrollView>
      <TabBar current="chronicle" />
    </SafeAreaView>
  );
}
