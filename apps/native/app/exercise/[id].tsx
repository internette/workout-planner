import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { isoOf } from '@moonshot/core/helpers';
import { exercisePage } from '@moonshot/core/spellbook/pages';
import { WEB_URL } from '../../src/api';
import { usePlanContext } from '../../src/data/PlanContext';
import { Button } from '../../src/ui/Button';
import { Card, Chips, DeleteLink, SpellbookPage, Stats } from '../../src/spellbook/Page';
import { useTheme } from '../../src/ui/theme';

/**
 * An exercise's page, as the web app has it (spellbook spec, rules 7–8 and 10–11): its History (a small line of the
 * heaviest set each session, then the latest five, Show all N), its numbers, target areas and equipment, and Used in.
 * Edit (Copy for a built-in one), Add and Delete exercise still open the web app.
 */
export default function ExercisePage() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { model, session } = usePlanContext();
  const [all, setAll] = useState(false);
  const v = useMemo(() => (model && id ? exercisePage(model, id, isoOf(new Date()), all) : null), [model, id, all]);
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;
  const web = (path: string) => () => Linking.openURL(WEB_URL + path);
  if (!v) {
    return (
      <SpellbookPage eyebrow="" title={model ? 'This exercise isn’t in your Spellbook any more.' : 'Loading…'}>
        <View />
      </SpellbookPage>
    );
  }
  const page = '/spellbook/exercises/' + encodeURIComponent(v.id);
  const action = (
    <View style={{ flexDirection: 'row', gap: t.space[2] }}>
      <Button variant="outline" size="sm" label={v.builtin ? 'Copy' : '✎ Edit'} a11y={v.builtin ? 'Copy' : 'Edit'} onPress={web(page)} />
      <Button variant="outline" size="sm" label="+ Add" a11y="Add to workout" onPress={web(page)} />
    </View>
  );
  const h = v.history;
  return (
    <SpellbookPage action={action} eyebrow={v.builtin ? 'Built-in exercise' : 'Exercise'} title={v.name}>
      {h ? (
        <Card title="History" aside={h.best}>
          {h.points.length > 1 ? <Line points={h.points} /> : null}
          {h.rows.map((r, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: t.space[2], paddingVertical: t.space[2], borderTopWidth: i ? 1 : 0, borderTopColor: t.colors.line }}>
              <Text style={{ width: 72, color: t.colors.slate, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{r.when}</Text>
              <Text style={{ flex: 1, color: t.colors.ink, fontSize: t.text.base, fontVariant: ['tabular-nums'] }}>
                {r.line}
                {r.best ? <Text style={{ color: t.colors.accentDeep, fontWeight: t.weight.semibold }}>{' · best'}</Text> : null}
              </Text>
            </View>
          ))}
          {h.total > 5 ? (
            <Pressable accessibilityRole="button" onPress={() => setAll(!all)} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{all ? 'Show fewer' : 'Show all ' + h.total}</Text>
            </Pressable>
          ) : null}
        </Card>
      ) : null}
      <Card>
        <Stats stats={v.stats} />
        {v.areas.length ? <Chips items={v.areas} /> : null}
        {v.equipment ? (
          <>
            <Text style={{ color: t.colors.ink, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6, marginTop: t.space[4] }}>EQUIPMENT</Text>
            <Chips items={v.equipment} />
          </>
        ) : null}
      </Card>
      {v.builtin ? (
        <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[4], lineHeight: t.lineHeight(t.text.base) }}>Built-in exercises can&apos;t be changed. Add it to any workout as it is, or copy it to make your own version to edit.</Text>
      ) : (
        <>
          <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6, marginTop: t.space[6] }}>
            USED IN
          </Text>
          {v.usedIn.length ? (
            <Chips items={v.usedIn.map((w) => w.name)} onPress={(i) => router.push({ pathname: '/template/[id]', params: { id: v.usedIn[i].id } })} />
          ) : (
            <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[2] }}>Not part of a saved workout yet.</Text>
          )}
          {v.usedInNote ? <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[2] }}>{v.usedInNote}</Text> : null}
        </>
      )}
      {v.canDelete ? <DeleteLink label="Delete exercise" onPress={web(page)} /> : null}
    </SpellbookPage>
  );
}

/** The heaviest set each session, as a small line with its highest and lowest weight beside it. */
function Line({ points }: { points: number[] }) {
  const t = useTheme();
  const lo = Math.min(...points);
  const hi = Math.max(...points);
  const y = (p: number) => (hi === lo ? 28 : 50 - ((p - lo) / (hi - lo)) * 44);
  const x = (i: number) => 2 + (i / (points.length - 1)) * 96;
  return (
    <View accessible accessibilityLabel={'Heaviest set each session, from ' + points[0] + ' to ' + points[points.length - 1] + ' lb'} style={{ flexDirection: 'row', gap: t.space[2], marginVertical: t.space[2] }}>
      <View style={{ height: 56, justifyContent: 'space-between' }}>
        <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{hi} lb</Text>
        {hi !== lo ? <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{lo} lb</Text> : null}
      </View>
      <Svg viewBox="0 0 100 56" preserveAspectRatio="none" style={{ flex: 1, height: 56 }}>
        <Polyline points={points.map((p, i) => x(i) + ',' + y(p)).join(' ')} fill="none" stroke={t.colors.accent} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </Svg>
    </View>
  );
}
