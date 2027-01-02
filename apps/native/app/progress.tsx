import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isoOf } from '@moonshot/core/helpers';
import { numbersMeta } from '@moonshot/core/progress/progressParts';
import { yourWeek, type YourWeek } from '@moonshot/core/progress/yourWeek';
import { liftBests } from '@moonshot/core/progress/numbers';
import { COACH_OFFLINE } from '@moonshot/core/readiness/add';
import { answerPatch, checkRows, checksFull, plannedNow, prepLook, quickCheck, readinessFacts, readyPatch } from '@moonshot/core/readiness/card';
import { api } from '../src/api';
import { usePlanContext } from '../src/data/PlanContext';
import { addCheck, moveTrialSession, patchCheck, removeCheck, removeTrialSession } from '../src/data/readiness';
import { trialMoved, trialTakenOff } from '@moonshot/core/readiness/trials';
import { useChecks } from '../src/data/ChecksContext';
import { AddCheckSheet, readAsk } from '../src/progress/AddCheck';
import { CheckInCard } from '../src/progress/CheckIn';
import { QuickCheckIn, ReadinessCard } from '../src/progress/Readiness';
import { GemCard, GemIcon } from '../src/ui/GemCard';
import { StatusDot } from '../src/ui/StatusDot';
import { SyncPill } from '../src/ui/SyncPill';
import { TabBar } from '../src/ui/TabBar';
import { useTheme } from '../src/ui/theme';

type Theme = ReturnType<typeof useTheme>;

/**
 * Progress, as the web app has it (progress spec, How it works): three named parts. Your week: the week in review
 * (Saturday and Sunday) and This week, with the streak at the top of the first, or in a card of its own when nothing is
 * planned this week. Up next: the weekly check-in and Readiness. Look back: The numbers, the
 * Chronicle and Profile.
 */
export default function Progress() {
  const t = useTheme();
  const router = useRouter();
  const { model, session, loading, reload, db } = usePlanContext();
  const todayIso = isoOf(new Date());
  // Readiness's checks, kept for every screen: read on each visit, so a check added in the web app shows up.
  const { checks, refresh, setChecks, patchLocal } = useChecks();
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );
  const v = useMemo(() => (model ? yourWeek(model, todayIso, checks ?? []) : null), [model, todayIso, checks]);
  const facts = useMemo(() => (model ? readinessFacts(model, todayIso) : null), [model, todayIso]);
  const rows = useMemo(() => (model && facts && checks ? checkRows(checks, model, facts) : []), [model, facts, checks]);
  const quick = useMemo(() => (facts && checks?.length ? quickCheck(checks, facts) : null), [facts, checks]);
  const [adding, setAdding] = useState(false);
  const addCtx = useMemo(() => (model && facts ? { today: todayIso, bests: liftBests(model, todayIso), facts } : null), [model, facts, todayIso]);
  // A check seen Ready (or its last step reached) for the first time keeps today as that day (rule 23).
  const fresh = rows.filter((c) => c.newlyReady).map((c) => c.id).join(',');
  useEffect(() => {
    if (!fresh || !facts || !checks) return;
    fresh.split(',').forEach((id) => {
      const c = checks.find((x) => x.id === id);
      if (!c) return;
      const patch = readyPatch(c, facts);
      patchLocal(id, patch);
      void patchCheck(db, id, () => patch).catch(() => false);
    });
  }, [fresh]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;
  const remove = async (id: string) => {
    const ok = await removeCheck(db, id).catch(() => false);
    if (ok) setChecks((list) => (list ? list.filter((c) => c.id !== id) : list));
    return ok;
  };
  // A waiting Trial moved to another day or taken off (rule 27), as the web's: the session first, then the check.
  const trials = {
    move: async (id: string, iso: string) => {
      const c = checks?.find((x) => x.id === id);
      if (!c?.trial) return false;
      const patch = trialMoved(c, iso);
      if (!(await moveTrialSession(db, c.trial.entryId, iso).catch(() => false))) return false;
      if (!(await patchCheck(db, id, () => patch).catch(() => false))) return false;
      patchLocal(id, patch);
      await reload();
      return true;
    },
    takeOff: async (id: string) => {
      const c = checks?.find((x) => x.id === id);
      if (!c?.trial) return false;
      const patch = trialTakenOff(todayIso);
      if (!(await removeTrialSession(db, c.trial.entryId).catch(() => false))) return false;
      if (!(await patchCheck(db, id, () => patch).catch(() => false))) return false;
      patchLocal(id, patch);
      await reload();
      return true;
    },
  };
  const add = async (check: Parameters<typeof addCheck>[1]) => {
    const saved = await addCheck(db, check, todayIso).catch(() => null);
    if (saved) setChecks((list) => [...(list ?? []), saved]);
    return !!saved;
  };
  // Suggest signs (coach spec, rule 41), from the server as the person signed in.
  const askSigns = async (name: string, date: string) => {
    const res = await api(session.idToken, '/api/coach/readiness', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ask: 'signs', name, date, today: todayIso }) }).catch(() => null);
    return res ? readAsk(res) : { left: null, problem: COACH_OFFLINE };
  };
  // Build my prep (coach spec, rules 42 and 43): the coach's block, then Add to my plan through the server, which saves
  // it with the web app's own code, and the plan read again.
  const readiness = async (body: object) => {
    const res = await api(session.idToken, '/api/readiness', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    if (!res?.ok) return false;
    await reload();
    return true;
  };
  const prep = {
    ask: async (c: { title: string; date: string; left: string[]; prepDays: number[] }) => {
      const res = await api(session.idToken, '/api/coach/readiness', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ask: 'prep', name: c.title, date: c.date, today: todayIso, left: c.left, days: c.prepDays }),
      }).catch(() => null);
      return res ? readAsk(res) : { left: null, problem: COACH_OFFLINE };
    },
    look: (items: Parameters<typeof prepLook>[0], date: string) => prepLook(items, model ? plannedNow(model, checks ?? [], todayIso) : [], todayIso, date),
    add: (items: { exercise: string; sets: string; entryIds: string[] }[]) => readiness({ do: 'addPrep', items, todayIso }),
    undo: (items: { exercise: string; entryIds: string[] }[]) => readiness({ do: 'removePrep', items, todayIso }),
  };
  const answer = async (value: number | null) => {
    const c = quick && checks?.find((x) => x.id === quick.checkId);
    const p = c && quick ? answerPatch(c, quick.signId, value, quick.lastOfCheck, todayIso) : null;
    if (!c || !p) return false;
    const ok = await patchCheck(db, c.id, () => p).catch(() => false);
    if (ok) patchLocal(c.id, p);
    return ok;
  };

  const streak = v ? <Streak v={v} t={t} /> : null;
  const line = <View style={{ height: 1, backgroundColor: t.colors.line, marginVertical: t.space[4] }} />;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView contentContainerStyle={{ padding: t.space[5], paddingBottom: t.space[7] }} refreshControl={<RefreshControl refreshing={loading && !!model} onRefresh={reload} tintColor={t.colors.accent} />}>
        <SyncPill />
        {/* One page top: the title, and today's date beside it. */}
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: t.space[2] }}>
          <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold }}>
            Progress
          </Text>
          {v ? <Text style={{ color: t.colors.muted, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{v.dateLine}</Text> : null}
        </View>

        {v ? (
          <>
            <Part title="Your week" t={t}>
              {/* Saturday: this week in review, in This week's place. Sunday: last week in review, then This week. The
                  streak sits at the top of the first of them. */}
              {v.review ? (
                <GemCard label={v.review.eyebrow}>
                  {v.streakIn === 'review' ? (
                    <>
                      {streak}
                      {line}
                    </>
                  ) : null}
                  <Text style={{ color: t.colors.accentDeep, fontSize: t.text.sm, fontWeight: t.weight.semibold, textTransform: 'uppercase', letterSpacing: 0.6 }}>{v.review.eyebrow}</Text>
                  <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold, marginTop: t.space[2] }}>
                    {v.review.title}
                  </Text>
                  {v.review.note ? <Text style={{ color: t.colors.slate, fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base), marginTop: t.space[2] }}>{v.review.note}</Text> : null}
                  {v.review.wins.length ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[3], marginTop: t.space[4] }}>
                      {v.review.wins.map((w) => (
                        <View key={w.label} style={{ flexGrow: 1, flexBasis: 140, backgroundColor: t.colors.surface, borderRadius: t.radius.md, boxShadow: t.elevation.hairline, padding: t.space[3] }}>
                          <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold, textTransform: 'uppercase', letterSpacing: 0.6 }}>{w.label}</Text>
                          <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.bold, marginTop: t.space[1] }}>{w.value}</Text>
                          {w.note ? <Text style={{ color: t.colors.slate, fontSize: t.text.sm, marginTop: t.space[1] }}>{w.note}</Text> : null}
                        </View>
                      ))}
                    </View>
                  ) : null}
                  {/* Readiness quick checks: one at a time, once a weekend each, with Skip. */}
                  {quick ? <QuickCheckIn q={quick} onAnswer={answer} /> : null}
                </GemCard>
              ) : null}
              {v.thisWeek ? (
                <GemCard>
                  {v.streakIn === 'week' ? (
                    <>
                      {streak}
                      {line}
                    </>
                  ) : null}
                  <ThisWeek w={v.thisWeek} t={t} onPress={() => router.navigate({ pathname: '/home', params: { day: todayIso, view: 'Week' } })} />
                </GemCard>
              ) : null}
              {v.streakIn === 'alone' ? <GemCard>{streak}</GemCard> : null}
            </Part>

            <Part title="Up next" t={t}>
              {/* The weekly check-in: hidden when the coach is off or not turned on for this person. */}
              {model ? <CheckInCard model={model} idToken={session.idToken} db={db} todayIso={todayIso} reload={reload} /> : null}
              {/* Readiness: hidden until it's read, and when the checks can't be read. */}
              {checks ? <ReadinessCard rows={rows} full={checksFull(checks)} onRemove={remove} onAdd={() => setAdding(true)} prep={prep} trials={trials} /> : null}
              {adding && addCtx ? <AddCheckSheet open ctx={addCtx} onClose={() => setAdding(false)} onSave={add} askCoach={askSigns} /> : null}
            </Part>

            <Part title="Look back" t={t}>
              <Rows
                t={t}
                list={[
                  { title: 'The numbers', meta: numbersMeta(true), onPress: () => router.push('/numbers') },
                  { title: 'Chronicle', meta: v.chronicle, onPress: () => router.navigate('/chronicle') },
                  // The game (quests, bosses, achievements) lives on Profile.
                  { title: 'Quests, bosses and achievements', meta: 'On your Profile', onPress: () => router.navigate('/profile') },
                ]}
              />
            </Part>
          </>
        ) : null}
      </ScrollView>
      <TabBar current="progress" />
    </SafeAreaView>
  );
}

/** One of the page's three parts: its name in small capitals, then its cards. */
function Part({ title, t, children }: { title: string; t: Theme; children: ReactNode }) {
  return (
    <View accessibilityLabel={title} style={{ marginTop: t.space[6] }}>
      <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6 }}>
        {title.toUpperCase()}
      </Text>
      <View style={{ gap: t.space[4], marginTop: t.space[3] }}>{children}</View>
    </View>
  );
}

/** The streak (rules 2, 3 and 5): the gem, "18 day streak" and its line, then a dot for each recent training day. */
function Streak({ v, t }: { v: YourWeek; t: Theme }) {
  const s = v.streak;
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
        <GemIcon size={22} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>
            {s.title}
          </Text>
          <Text style={{ color: t.colors.slate, fontSize: t.text.sm, lineHeight: t.lineHeight(t.text.sm), marginTop: t.space[1] }}>{s.note}</Text>
        </View>
      </View>
      {s.empty ? <Text style={{ color: t.colors.slate, fontSize: t.text.sm, marginTop: t.space[3] }}>Finish a day and it lights up here.</Text> : null}
      {s.ticks.length ? (
        <View accessibilityLabel={s.ticksLabel} style={{ flexDirection: 'row', gap: t.space[1], marginTop: t.space[3] }}>
          {s.ticks.map((x, i) => (
            <View key={i} accessible accessibilityLabel={x.aria} style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: t.space[1] }}>
              <Text style={{ color: x.today ? t.colors.accentDeep : t.colors.ink, fontSize: t.text.sm, fontWeight: t.weight.bold }}>{x.day}</Text>
              <Text style={{ color: x.today ? t.colors.accentDeep : t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{x.num}</Text>
              <View style={{ height: 10, justifyContent: 'center' }}>
                <StatusDot status={x.dot} />
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** This week: done, partly, not done and to go, and a bar of the same. Pressing it opens the week on the Calendar. */
function ThisWeek({ w, t, onPress }: { w: NonNullable<YourWeek['thisWeek']>; t: Theme; onPress: () => void }) {
  const color = { done: t.colors.accent, partly: t.colors.accentHover, missed: t.colors.line };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={w.eyebrow + '. ' + w.parts.map((p) => p.n + ' ' + p.label).join(', ') + '. Opens the week'}
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 44, paddingRight: 32, borderRadius: t.radius.sm, opacity: pressed ? 0.7 : 1 })}
    >
      <Text importantForAccessibility="no" style={{ position: 'absolute', top: -4, right: 0, color: t.colors.muted, fontSize: t.text.xl }}>
        ›
      </Text>
      <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold, textTransform: 'uppercase', letterSpacing: 0.6 }}>{w.eyebrow}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: t.space[3], rowGap: t.space[1], marginTop: t.space[2] }}>
        {w.parts.map((p) => (
          <View key={p.label} style={{ flexDirection: 'row', alignItems: 'baseline', gap: t.space[1] }}>
            <Text style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>{p.n}</Text>
            <Text style={{ color: t.colors.muted, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{p.label}</Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', height: 7, borderRadius: t.radius.full, backgroundColor: t.colors.accentTint, marginTop: t.space[4], overflow: 'hidden' }}>
        {w.segments.map((g) => (
          <View key={g.kind} style={{ width: (g.pct + '%') as `${number}%`, backgroundColor: color[g.kind] }} />
        ))}
      </View>
    </Pressable>
  );
}

/** A card of rows, each a title, a line and a chevron, as Profile's. */
function Rows({ t, list }: { t: Theme; list: { title: string; meta: string; onPress: () => void }[] }) {
  return (
    <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, overflow: 'hidden' }}>
      {list.map((r, i) => (
        <Pressable
          key={r.title}
          accessibilityRole="button"
          accessibilityLabel={r.title + ', ' + r.meta}
          onPress={r.onPress}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 60, paddingVertical: t.space[3], paddingHorizontal: t.space[4], borderTopWidth: i ? 1 : 0, borderTopColor: t.colors.line, backgroundColor: pressed ? t.colors.mist : 'transparent' })}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{r.title}</Text>
            <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[1] }}>{r.meta}</Text>
          </View>
          <Text importantForAccessibility="no" style={{ color: t.colors.muted, fontSize: t.text.xl }}>
            ›
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
