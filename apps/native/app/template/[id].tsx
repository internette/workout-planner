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
import { setAfterEdit, takeAfterEdit } from '../../src/workout/afterEdit';
import { isoOf } from '@moonshot/core/helpers';
import { copiedWorkoutText, deletedWorkoutText, deleteWorkoutAsk } from '@moonshot/core/spellbook/workoutDelete';
import { copyBuiltinWorkout, deleteWorkout, workoutAhead } from '../../src/data/edit';
import { Sheet, SwitchRow } from '../../src/ui/Sheet';
import { Body } from '../../src/ui/Type';

const OFFLINE = 'This needs a connection. Try again when you have signal.';

/**
 * A saved or built-in workout's page, as the web app has it (spellbook spec, rules 14 and 17): read-only, with no
 * date. Its time and target areas, what it needs, its notes, and its exercises (each opening its page) or ride plan.
 * Add to calendar opens its sheet here. A built-in one's Copy makes your own copy and opens it; Delete workout asks
 * first (rule 18). Edit still opens the web app.
 */
export default function TemplatePage() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { model, session, reload } = usePlanContext();
  const v = useMemo(() => (model && id ? workoutPage(model, id) : null), [model, id]);
  const [scheduling, setScheduling] = useState(false);
  const [added, setAdded] = useState<{ text: string; day: string } | null>(null);
  const [copying, setCopying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [deleting, setDeleting] = useState<{ q: ReturnType<typeof deleteWorkoutAsk>; removeUpcoming: boolean } | null>(null);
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
  const todayIso = isoOf(new Date());
  // A built-in one's Copy: your own copy, opened in its place with "… copied to your workouts."
  const copy = async () => {
    if (copying) return;
    setCopying(true);
    setProblem('');
    const r = await copyBuiltinWorkout(session.idToken, v.id, todayIso);
    if (r && 'workoutId' in r) await reload();
    setCopying(false);
    if (!r || !('workoutId' in r)) return setProblem(r ? 'This workout changed. Have another look.' : OFFLINE);
    setAfterEdit('template:' + r.workoutId, copiedWorkoutText(v.name));
    router.replace({ pathname: '/template/[id]', params: { id: r.workoutId } });
  };
  // Delete workout: how many sessions are still ahead comes from the server, then it asks.
  const askDelete = async () => {
    if (!model || busy) return;
    setBusy(true);
    setProblem('');
    const r = await workoutAhead(session.idToken, v.id, todayIso);
    setBusy(false);
    if (!r) return setProblem(OFFLINE);
    setDeleting({ q: deleteWorkoutAsk(model, { id: v.id, name: v.name }, r.ahead), removeUpcoming: true });
  };
  const remove = async () => {
    if (!deleting || busy) return;
    setBusy(true);
    const r = await deleteWorkout(session.idToken, v.id, !deleting.q.option || deleting.removeUpcoming, todayIso);
    if (r) await reload();
    setBusy(false);
    if (!r) return setProblem(OFFLINE);
    const text = deletedWorkoutText(v.name, deleting.q.ahead, !!deleting.q.option && !deleting.removeUpcoming);
    setDeleting(null);
    setAfterEdit('spellbook', text);
    router.back();
  };
  const action = v.builtin ? (
    <Button variant="outline" size="sm" label={v.mine ? 'Open yours' : 'Copy'} busy={copying} onPress={v.mine ? () => router.push({ pathname: '/template/[id]', params: { id: v.mine!.id } }) : () => void copy()} />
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
      {problem ? (
        <Text accessibilityRole="alert" style={{ color: t.colors.danger, fontSize: t.text.base, marginTop: t.space[3] }}>
          {problem}
        </Text>
      ) : null}
      {v.builtin ? <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[4], lineHeight: t.lineHeight(t.text.base) }}>{v.builtinNote}</Text> : <DeleteLink label="Delete workout" onPress={() => void askDelete()} />}
      {/* Delete workout: "are you sure?", with the switch for its upcoming sessions and the red final yes. */}
      <Sheet open={!!deleting} onClose={() => setDeleting(null)} title={deleting?.q.title ?? ''}>
        <Body tone="slate">{deleting?.q.body ?? ''}</Body>
        {deleting?.q.option ? <SwitchRow label={deleting.q.option.label} note="" value={deleting.removeUpcoming} onChange={(removeUpcoming) => setDeleting({ ...deleting, removeUpcoming })} /> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[5] }}>
          <Button variant="quiet" label="Cancel" onPress={() => setDeleting(null)} />
          <View style={{ flex: 1 }}>
            <Button tone="danger" label={deleting?.q.label ?? ''} busy={busy} onPress={() => void remove()} />
          </View>
        </View>
      </Sheet>
    </SpellbookPage>
  );
}
