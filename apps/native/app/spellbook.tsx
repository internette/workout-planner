import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { AccessibilityInfo, Linking, Modal, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EQUIPMENT, EQUIPMENT_GROUPS, TARGET_AREAS } from '@moonshot/core/constants';
import { isoOf } from '@moonshot/core/helpers';
import { spellbookLists, type SpellbookView } from '@moonshot/core/spellbook/lists';
import { WEB_URL } from '../src/api';
import { Notice } from '../src/spellbook/Page';
import { programEdit } from '../src/data/programEdit';
import { ListRow } from '../src/ui/ListRow';
import { Sheet } from '../src/ui/Sheet';
import { takeAfterEdit } from '../src/workout/afterEdit';
import { usePlanContext } from '../src/data/PlanContext';
import { setSetting, useSettings } from '../src/data/settings';
import { Button } from '../src/ui/Button';
import { SegmentedControl } from '../src/ui/SegmentedControl';
import { getPick, setPick } from '../src/workout/pick';
import { allIn } from '@moonshot/core/editor/add';
import { SyncPill } from '../src/ui/SyncPill';
import { TabBar } from '../src/ui/TabBar';
import { useTheme } from '../src/ui/theme';
import { Body } from '../src/ui/Type';

/**
 * The Spellbook, as the web app has it (spellbook spec, rules 1–6): the title with how many, + New, the Workouts /
 * Exercises / Programs switch, Search the Spellbook and Filter (kind, target areas, equipment), the filters on as chips,
 * and the groups. A workout, exercise or program opens its page; + New makes a new workout, exercise or program (a
 * program asks how to build it first).
 */
export default function Spellbook() {
  const t = useTheme();
  const router = useRouter();
  const { model, loading, reload, session } = usePlanContext();
  // Back from New exercise or a delete: "“Face Pull” added to your Spellbook, under “Your own exercises”.", said once.
  const [notice, setNotice] = useState('');
  useFocusEffect(
    useCallback(() => {
      const text = takeAfterEdit('spellbook');
      if (text) {
        setNotice(text);
        AccessibilityInfo.announceForAccessibility(text);
      }
    }, []),
  );
  const { equipment } = useSettings();
  // Opened from Edit's "Browse the full Spellbook": picking an exercise for that workout, on the Exercises view and
  // narrowed to its target areas, as the web's.
  const { pick: picking } = useLocalSearchParams<{ pick?: string }>();
  const [pick] = useState(() => (picking ? getPick() : null));
  const [view, setView] = useState<SpellbookView>(pick ? 'exercises' : 'workouts');
  const [typed, setTyped] = useState('');
  const [areas, setAreas] = useState<string[]>(pick ? pick.areas : []);
  const [kind, setKind] = useState('all');
  const [filterOpen, setFilterOpen] = useState(false);
  // + New on Programs: "How do you want to build it?", and Build it yourself making an empty program to edit.
  const [building, setBuilding] = useState(false);
  const [buildProblem, setBuildProblem] = useState('');
  const [buildBusy, setBuildBusy] = useState(false);
  const buildYourself = async () => {
    if (buildBusy) return;
    setBuildBusy(true);
    setBuildProblem('');
    const r = await programEdit(session.idToken, { do: 'new' });
    if (r?.id) await reload();
    setBuildBusy(false);
    if (!r?.id) return setBuildProblem('This needs a connection. Try again when you have signal.');
    setBuilding(false);
    router.push({ pathname: '/program-edit', params: { id: r.id } });
  };
  const [groupsOpen, setGroupsOpen] = useState<Record<string, boolean>>({});
  const todayIso = isoOf(new Date());
  const filter = { q: typed.trim().toLowerCase(), areas, equipment, kind };
  const v = useMemo(() => (model ? spellbookLists(model, view, filter, typed, todayIso) : null), [model, view, typed, areas, equipment, kind, todayIso]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;

  const web = (path: string) => () => Linking.openURL(WEB_URL + path);
  const announce = (next: typeof filter, nextView = view) => {
    if (model) {
      const r = spellbookLists(model, nextView, next, typed, todayIso).results;
      if (r) AccessibilityInfo.announceForAccessibility(r);
    }
  };
  const setEquipment = (list: string[]) => setSetting('equipment', list);
  const viewLabel = (v?.views || []).find((x) => x.value === view)?.label || 'Workouts';

  const section = (label: string, count: string) =>
    label ? (
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: t.space[2], marginTop: t.space[5], marginBottom: t.space[2] }}>
        <Text accessibilityRole="header" style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6 }}>
          {label.toUpperCase()}
        </Text>
        {count ? <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{count}</Text> : null}
      </View>
    ) : (
      <View style={{ height: t.space[4] }} />
    );
  const inWorkout = pick ? pick.names() : [];
  const exerciseOf = (id: string) => (model ? model.library.find((e) => e.id === id) || model.builtins.find((e) => e.id === id) || Object.values(model.EX).flat().find((e) => e.id === id) || null : null);
  const addIt = (id: string) => {
    const e = exerciseOf(id);
    if (!pick || !e) return;
    pick.onPick(e);
    setPick(null);
    router.back();
  };
  const backToWorkout = () => {
    setPick(null);
    router.back();
  };
  const rowCard = (rows: { key: string; eyebrow?: string; title: string; meta: string; onPress: () => void; right?: string; add?: { id: string; inWorkout: boolean } }[]) => (
    <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, overflow: 'hidden' }}>
      {rows.map((r, i) => (
        <Pressable
          key={r.key}
          accessibilityRole="button"
          accessibilityLabel={[r.eyebrow, r.title, r.meta, r.right].filter(Boolean).join(', ')}
          onPress={r.onPress}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 60, paddingVertical: t.space[3], paddingHorizontal: t.space[4], borderTopWidth: i ? 1 : 0, borderTopColor: t.colors.line, backgroundColor: pressed ? t.colors.mist : 'transparent' })}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            {r.eyebrow ? <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{r.eyebrow}</Text> : null}
            <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{r.title}</Text>
            {r.meta ? <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[1] }}>{r.meta}</Text> : null}
          </View>
          {r.right ? <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{r.right}</Text> : null}
          {r.add ? (
            r.add.inWorkout ? (
              <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>In workout</Text>
            ) : (
              <Button variant="outline" size="sm" label="+ Add" a11y={'Add ' + r.title + ' to ' + (pick?.title || 'workout')} onPress={() => addIt(r.add!.id)} />
            )
          ) : null}
          <Text importantForAccessibility="no" style={{ color: t.colors.muted, fontSize: t.text.xl }}>
            ›
          </Text>
        </Pressable>
      ))}
    </View>
  );
  const chip = (label: string, on: boolean, onPress: () => void, key?: string) => (
    <Pressable
      key={key || label}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={{ minHeight: 44, paddingHorizontal: t.space[3], justifyContent: 'center', borderRadius: t.radius.full, borderWidth: 1.5, borderColor: on ? t.colors.accent : t.colors.outline, backgroundColor: on ? t.colors.accent : t.colors.surface }}
    >
      <Text style={{ color: on ? t.colors.surface : t.colors.slate, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{label}</Text>
    </Pressable>
  );

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: t.space[5], paddingBottom: t.space[7] }} refreshControl={<RefreshControl refreshing={loading && !!model} onRefresh={reload} tintColor={t.colors.accent} />}>
        <SyncPill />
        {/* One page top: the title, how many beside it, and + New at the right. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
          <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold }}>
            Spellbook
          </Text>
          <Text style={{ flex: 1, color: t.colors.muted, fontSize: t.text.base }}>{v?.count ?? ''}</Text>
          <Button size="sm" label="+ New" a11y={view === 'workouts' ? 'New workout' : view === 'programs' ? 'New program' : 'New exercise'} onPress={view === 'workouts' ? () => router.push({ pathname: '/new-workout', params: { from: 'spellbook' } }) : view === 'exercises' ? () => router.push({ pathname: '/exercise-edit', params: { mode: 'new' } }) : () => setBuilding(true)} />
        </View>
        <Notice text={notice} />

        {/* Stays in view at the top, so it's clear the Spellbook is picking for a workout. */}
        {pick ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2], marginTop: t.space[3], padding: t.space[3], borderRadius: t.radius.lg, backgroundColor: t.colors.surface, boxShadow: t.elevation.overlay }}>
            <Body style={{ flex: 1, minWidth: 160 }}>
              {'Adding to '}
              <Body bold>{pick.title.trim() || 'your workout'}</Body>
            </Body>
            <Button variant="outline" size="sm" label="‹ Back to workout" a11y="Back to workout" onPress={backToWorkout} />
          </View>
        ) : null}
        {v ? (
          <>
            <View style={{ marginTop: t.space[4] }}>
              <SegmentedControl
                label="Show"
                options={v.views.map((x) => x.label)}
                value={viewLabel}
                onChange={(label) => {
                  const next = v.views.find((x) => x.label === label)?.value || 'workouts';
                  setView(next);
                }}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: t.space[2], marginTop: t.space[3] }}>
              <TextInput
                accessibilityLabel="Search the Spellbook"
                placeholder={view === 'workouts' ? 'Search workouts' : view === 'programs' ? 'Search programs' : 'Search exercises'}
                placeholderTextColor={t.colors.muted}
                value={typed}
                onChangeText={(x) => {
                  setTyped(x);
                  announce({ ...filter, q: x.trim().toLowerCase() });
                }}
                returnKeyType="search"
                style={{ flex: 1, minHeight: 48, paddingHorizontal: t.space[3], borderRadius: t.radius.md, borderWidth: 1.5, borderColor: t.colors.outline, backgroundColor: t.colors.surface, color: t.colors.ink, fontSize: t.text.base }}
              />
              {view !== 'programs' ? (
                <View style={{ width: 110 }}>
                  <Button variant="outline" size="sm" label={'Filter' + (v.active.length ? ' · ' + v.active.length : '')} a11y="Filter" onPress={() => setFilterOpen(true)} />
                </View>
              ) : null}
            </View>
            {v.active.length && view !== 'programs' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2], marginTop: t.space[3] }}>
                {v.active.map((a) => (
                  <Pressable
                    key={a.label}
                    accessibilityRole="button"
                    accessibilityLabel={'Remove ' + a.label}
                    onPress={() => {
                      if (a.remove.kind) setKind('all');
                      if (a.remove.area) setAreas(areas.filter((x) => x !== a.remove.area));
                      if (a.remove.equipment) setEquipment([]);
                    }}
                    style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: t.space[2], paddingHorizontal: t.space[3], borderRadius: t.radius.full, backgroundColor: t.colors.accentTint }}
                  >
                    <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{a.label}</Text>
                    <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base }}>✕</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}

            {view === 'workouts'
              ? v.workouts.map((g) => (
                  <View key={g.label || 'mine'}>
                    {section(g.label, g.count)}
                    {rowCard(g.items.map((w) => ({ key: w.id, eyebrow: w.typeLabel, title: w.name, meta: w.meta, onPress: () => router.push({ pathname: '/template/[id]', params: { id: w.id } }) })))}
                  </View>
                ))
              : null}
            {view === 'exercises'
              ? v.exercises.map((g) => (
                  <View key={g.label}>
                    {section(g.label, g.count)}
                    {rowCard(g.items.map((e, i) => ({ key: e.id + i, title: e.name, meta: e.detail, onPress: () => router.push({ pathname: '/exercise/[id]', params: { id: e.id } }), add: pick ? { id: e.id, inWorkout: allIn(inWorkout, e.name) } : undefined })))}
                  </View>
                ))
              : null}
            {view === 'programs' ? (
              <>
                {v.programs.running.length ? (
                  <>
                    {section('Running', '')}
                    {rowCard(v.programs.running.map((p) => ({ key: 'r' + p.id + p.place, title: p.name, meta: p.place || '', right: p.figure, onPress: () => router.push({ pathname: '/program/[id]', params: { id: p.id } }) })))}
                  </>
                ) : null}
                {v.programs.mine.length ? (
                  <>
                    {section('Your programs', '')}
                    {rowCard(v.programs.mine.map((p) => ({ key: p.id, title: p.name, meta: p.meta, onPress: () => router.push({ pathname: '/program/[id]', params: { id: p.id } }) })))}
                  </>
                ) : null}
                {v.programs.builtin.length ? (
                  <>
                    {section('Built-in', '')}
                    {rowCard(v.programs.builtin.map((p) => ({ key: p.id, title: p.name, meta: p.meta, onPress: () => router.push({ pathname: '/program/[id]', params: { id: p.id } }) })))}
                  </>
                ) : null}
              </>
            ) : null}
            {v.noMatch ? <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[5] }}>{v.noMatch}</Text> : null}
          </>
        ) : null}
      </ScrollView>
      <TabBar current="spellbook" />

      {/* Filter: each change applies at once; the button says how many that leaves, and closes it. */}
      <Modal visible={filterOpen && !!v} transparent animationType="slide" onRequestClose={() => setFilterOpen(false)}>
        <Pressable accessibilityLabel="Close" onPress={() => setFilterOpen(false)} style={{ flex: 1, backgroundColor: t.colors.scrim }} />
        <View style={{ maxHeight: '85%', backgroundColor: t.colors.surface, borderTopLeftRadius: t.radius.xl, borderTopRightRadius: t.radius.xl, padding: t.space[5], paddingBottom: t.space[6] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text accessibilityRole="header" style={{ flex: 1, color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>
              {view === 'workouts' ? 'Filter workouts' : 'Filter exercises'}
            </Text>
            {v && v.active.length ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setKind('all');
                  setAreas([]);
                  setEquipment([]);
                }}
                style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[2] }}
              >
                <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.semibold }}>Clear all</Text>
              </Pressable>
            ) : null}
          </View>
          <ScrollView style={{ marginTop: t.space[3] }}>
            {view === 'workouts' && v && v.kindOptions.length > 2 ? (
              <>
                <Text style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold, marginTop: t.space[2] }}>Kind</Text>
                <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2], marginTop: t.space[2] }}>
                  {v.kindOptions.map((o) => chip(o.label, v.kind === o.value, () => setKind(o.value), o.value))}
                </View>
              </>
            ) : null}
            <Text style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold, marginTop: t.space[4] }}>Target areas</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2], marginTop: t.space[2] }}>
              {TARGET_AREAS.map((a) => chip(a, areas.includes(a), () => setAreas(areas.includes(a) ? areas.filter((x) => x !== a) : areas.concat([a]))))}
            </View>
            {model && model.builtins.some((e) => e.equipment !== undefined) ? (
              <>
                <Text style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold, marginTop: t.space[4] }}>Equipment</Text>
                {EQUIPMENT_GROUPS.map((g) => {
                  const open = groupsOpen[g.label] ?? g.items.some((x) => equipment.includes(x));
                  const picked = g.items.filter((x) => equipment.includes(x)).join(', ');
                  return (
                    <View key={g.label} style={{ borderTopWidth: 1, borderTopColor: t.colors.line, marginTop: t.space[2] }}>
                      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setGroupsOpen({ ...groupsOpen, [g.label]: !open })} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
                        <Text style={{ flex: 1, color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{g.label}</Text>
                        {picked && !open ? <Text numberOfLines={1} style={{ flexShrink: 1, color: t.colors.muted, fontSize: t.text.sm }}>{picked}</Text> : null}
                        <Text style={{ color: t.colors.muted, fontSize: t.text.base }}>{open ? '⌃' : '⌄'}</Text>
                      </Pressable>
                      {open ? (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2], paddingBottom: t.space[2] }}>
                          {g.items.map((name) => chip(name, equipment.includes(name), () => setEquipment(EQUIPMENT.filter((x) => (x === name ? !equipment.includes(name) : equipment.includes(x))))))}
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </>
            ) : null}
          </ScrollView>
          <View style={{ marginTop: t.space[4] }}>
            <Button label={v?.showLabel || 'Show'} onPress={() => setFilterOpen(false)} />
          </View>
        </View>
      </Modal>
      {/* New program (coach spec, Where you find it): how to build it. The coach's wizard is still the web app's. */}
      <Sheet open={building} onClose={() => setBuilding(false)} title="How do you want to build it?">
        <View style={{ gap: t.space[2] }}>
          <ListRow variant="plain" title="Build with the coach" meta="Answer a few questions. The coach writes it, you look it over." onPress={() => { setBuilding(false); void Linking.openURL(WEB_URL + '/spellbook'); }} />
          <ListRow variant="plain" title="Build it yourself" meta="Start empty and pick the workouts for each day." onPress={() => void buildYourself()} />
        </View>
        {buildProblem ? <Text accessibilityRole="alert" style={{ color: t.colors.danger, fontSize: t.text.base, marginTop: t.space[3] }}>{buildProblem}</Text> : null}
        <View style={{ marginTop: t.space[4] }}>
          <Button variant="quiet" label="Cancel" onPress={() => setBuilding(false)} />
        </View>
      </Sheet>
    </SafeAreaView>
  );
}
