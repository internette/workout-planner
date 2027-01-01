import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { workoutPage } from '@moonshot/core/spellbook/pages';
import { WEB_URL } from '../../src/api';
import { usePlanContext } from '../../src/data/PlanContext';
import { Button } from '../../src/ui/Button';
import { Card, Chips, DeleteLink, SpellbookPage, Stats } from '../../src/spellbook/Page';
import { ScheduleSheet } from '../../src/spellbook/ScheduleSheet';
import { useTheme } from '../../src/ui/theme';
import { takeAfterEdit } from '../../src/workout/afterEdit';

/**
 * A saved or built-in workout's page, as the web app has it (spellbook spec, rules 14 and 17): read-only, with no
 * date. Its time and target areas, what it needs, its notes, and its exercises (each opening its page) or ride plan.
 * Add to calendar opens its sheet here; Edit (Copy for a built-in one) and Delete workout still open the web app.
 */
export default function TemplatePage() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { model, session, reload } = usePlanContext();
  const v = useMemo(() => (model && id ? workoutPage(model, id) : null), [model, id]);
  const [scheduling, setScheduling] = useState(false);
  const [added, setAdded] = useState<{ text: string; day: string } | null>(null);
  // Just made with New workout and saved only: "“Pull day” is written into your Spellbook.", said once.
  useFocusEffect(
    useCallback(() => {
      const text = id ? takeAfterEdit('template:' + id) : null;
      if (text) setAdded({ text, day: '' });
    }, [id]),
  );
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;
  const web = (path: string) => () => Linking.openURL(WEB_URL + path);
  if (!v) {
    return (
      <SpellbookPage eyebrow="" title={model ? 'This workout isn’t in your Spellbook any more.' : 'Loading…'}>
        <View />
      </SpellbookPage>
    );
  }
  const page = '/spellbook/workouts/' + encodeURIComponent(v.id);
  const action = v.builtin ? (
    <Button variant="outline" size="sm" label={v.mine ? 'Open yours' : 'Copy'} onPress={v.mine ? () => router.push({ pathname: '/template/[id]', params: { id: v.mine!.id } }) : web(page)} />
  ) : (
    <Button variant="outline" size="sm" label="✎ Edit" a11y="Edit" onPress={web(page)} />
  );
  return (
    <SpellbookPage action={action} eyebrow={v.eyebrow} title={v.name}>
      <Chips items={[v.time, ...v.areas]} />
      {v.needs ? <Text style={{ color: t.colors.slate, fontSize: t.text.base, marginTop: t.space[3] }}>{'Needs: ' + v.needs}</Text> : null}
      {v.notes ? (
        <Card>
          <Text style={{ color: t.colors.ink, fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base) }}>{v.notes}</Text>
        </Card>
      ) : null}
      <View style={{ marginTop: t.space[4] }}>
        <Button label="Add to calendar" onPress={() => setScheduling(true)} />
      </View>
      {added ? (
        <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], marginTop: t.space[3], padding: t.space[3], borderRadius: t.radius.lg, borderWidth: 1, borderColor: t.colors.accent, backgroundColor: t.colors.surface }}>
          <Text style={{ flex: 1, color: t.colors.ink, fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base) }}>{'✓ ' + added.text}</Text>
          {added.day ? <Button variant="quiet" size="sm" label="View day" onPress={() => router.navigate({ pathname: '/home', params: { day: added.day } })} /> : null}
        </View>
      ) : null}
      {model ? (
        <ScheduleSheet
          model={model}
          id={v.id}
          open={scheduling}
          onClose={() => setScheduling(false)}
          idToken={session.idToken}
          onAdded={(text, day) => {
            setAdded({ text, day });
            void reload();
          }}
        />
      ) : null}
      {v.ride ? (
        <Card>
          <Stats stats={v.ride.stats} />
        </Card>
      ) : (
        <View style={{ marginTop: t.space[4], gap: t.space[2] }}>
          {v.exercises.map((e, i) => (
            <Pressable
              key={e.id + i}
              accessibilityRole="button"
              accessibilityLabel={e.name + ', ' + e.detail}
              onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })}
              style={({ pressed }) => ({ backgroundColor: pressed ? t.colors.mist : t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[4], minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: t.space[3] })}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{e.name}</Text>
                <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[1] }}>{e.detail}</Text>
              </View>
              <Text importantForAccessibility="no" style={{ color: t.colors.muted, fontSize: t.text.xl }}>
                ›
              </Text>
            </Pressable>
          ))}
          {!v.exercises.length ? <Text style={{ color: t.colors.muted, fontSize: t.text.base }}>No exercises in this workout yet.</Text> : null}
        </View>
      )}
      {v.builtin ? <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[4], lineHeight: t.lineHeight(t.text.base) }}>{v.builtinNote}</Text> : <DeleteLink label="Delete workout" onPress={web(page)} />}
    </SpellbookPage>
  );
}
