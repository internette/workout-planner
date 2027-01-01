import { Redirect, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DOW1, MON3 } from '@moonshot/core/constants';
import { isoOf, shortDay } from '@moonshot/core/helpers';
import { datesTitle } from '@moonshot/core/calendar/header';
import { dayView, weekStrip, type DayCard as Card } from '@moonshot/core/calendar/day';
import { DayCard } from '../src/calendar/DayCard';
import { WEB_URL } from '../src/api';
import { usePlanContext } from '../src/data/PlanContext';
import { toggleClock } from '@moonshot/core/session/live';
import { Button } from '../src/ui/Button';
import { StatusDot } from '../src/ui/StatusDot';
import { useTheme } from '../src/ui/theme';
import { SyncPill } from '../src/ui/SyncPill';
import { doItToday } from '../src/workout/doToday';

/**
 * The Calendar's Day view, as the web app has it (calendar spec, Day view; phone-app spec, rules 8–12): the dates row, the
 * week strip, the day's quest, its workouts and Add workout. What the phone can't do yet opens the web app.
 */
export default function Home() {
  const t = useTheme();
  const { model, failed, loading, reload, session, liveOf, setLive, db } = usePlanContext();
  const router = useRouter();
  const today = new Date();
  const todayIso = isoOf(today);
  const [dayIso, setDayIso] = useState(todayIso);
  const [tapped, setTapped] = useState<string | null>(null);

  const view = useMemo(() => (model ? dayView(model, dayIso, todayIso, tapped) : null), [model, dayIso, todayIso, tapped]);
  const week = useMemo(() => (model ? weekStrip(model, dayIso, todayIso) : []), [model, dayIso, todayIso]);

  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;

  const [y, m, d] = dayIso.split('-').map(Number);
  const shown = new Date(y, m - 1, d);
  const step = (n: number) => {
    setTapped(null);
    setDayIso(isoOf(new Date(y, m - 1, d + n)));
  };
  // Until the phone has the screen a button leads to, it opens the web app there.
  const onWeb = () => Linking.openURL(WEB_URL + '/calendar');
  // A lifting workout opens on the phone, on any day (Start workout starts today's clock, Keep going carries it on, as
  // on the web). Write about it opens its writing page; Do it today instead moves it to today and opens it there. The
  // rest still opens the web app.
  const onAction = (card: Card, action: string) => {
    if (card.isRide) return onWeb();
    if (action === 'doToday' && model)
      return doItToday({
        db,
        model,
        id: card.id,
        todayIso,
        moved: () => {
          reload();
          setDayIso(todayIso);
          router.push({ pathname: '/workout/[id]', params: { id: card.id, moved: '1' } });
        },
        failed: () => Alert.alert('Not moved', 'Your signal dropped before this could save. Try again in a moment.'),
      });
    if (action !== 'open' && action !== 'main') return onWeb();
    if (action === 'main' && card.button === 'Write about it') return router.push({ pathname: '/write/[id]', params: { id: card.id, line: '' } });
    if (action === 'main' && card.button === 'View Chronicle entry') return onWeb();
    const live = liveOf(card.id);
    if (live && action === 'main' && (card.button === 'Start workout' ? !live.clock : card.button === 'Keep going' && (!live.clock || !live.clock.runningSince)))
      setLive(card.id, toggleClock(live, Date.now()).s);
    router.push({ pathname: '/workout/[id]', params: { id: card.id } });
  };
  const away = dayIso !== todayIso;
  const title = datesTitle('Day', shown, today.getFullYear());

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView
        contentContainerStyle={{ padding: t.space[5], paddingBottom: t.space[7] }}
        refreshControl={<RefreshControl refreshing={loading && !!model} onRefresh={reload} tintColor={t.colors.accent} />}
      >
        <SyncPill />
        {/* The dates row: the day as the title between arrows that step a day. Away from today, the title goes back. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
          <StepButton label="Previous day" glyph="‹" onPress={() => step(-1)} />
          <Pressable
            disabled={!away}
            accessibilityRole={away ? 'button' : 'header'}
            accessibilityLabel={away ? title + '. Go to today' : title}
            onPress={() => {
              setTapped(null);
              setDayIso(todayIso);
            }}
            style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}
          >
            <Text style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold, textAlign: 'center' }}>{title}</Text>
          </Pressable>
          <StepButton label="Next day" glyph="›" onPress={() => step(1)} />
        </View>

        {/* The week strip: picks a day in the week shown; each day's name says how it stands. */}
        <View style={{ flexDirection: 'row', gap: t.space[1], marginTop: t.space[3] }}>
          {week.map((w) => (
            <Pressable
              key={w.iso}
              accessibilityRole="button"
              accessibilityState={{ selected: w.picked }}
              accessibilityLabel={[w.today ? 'Today' : '', MON3[new Date(w.iso + 'T12:00').getMonth()] + ' ' + w.date, statusName(w.status)].filter(Boolean).join(', ')}
              onPress={() => {
                setTapped(null);
                setDayIso(w.iso);
              }}
              style={{
                flex: 1,
                minHeight: 64,
                alignItems: 'center',
                justifyContent: 'center',
                gap: t.space[1],
                borderRadius: t.radius.md,
                backgroundColor: w.picked ? t.colors.ink : t.colors.surface,
                borderWidth: w.today && !w.picked ? 1.5 : 0,
                borderColor: t.colors.accent,
              }}
            >
              <Text style={{ color: w.picked ? t.colors.surface : t.colors.muted, fontSize: t.text.sm }}>{DOW1[w.weekday]}</Text>
              <Text style={{ color: w.picked ? t.colors.surface : t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{w.date}</Text>
              <StatusDot status={w.status} selected={w.picked} />
            </Pressable>
          ))}
        </View>

        {!model && loading ? <ActivityIndicator style={{ marginTop: t.space[7] }} color={t.colors.accent} accessibilityLabel="Loading" /> : null}
        {!model && failed ? (
          <View style={{ marginTop: t.space[7], gap: t.space[4] }}>
            <Text style={{ color: t.colors.slate, fontSize: t.text.base, textAlign: 'center' }}>Your workouts couldn’t be read just now. Try again in a moment.</Text>
            <Button variant="outline" label="Try again" onPress={reload} />
          </View>
        ) : null}

        {view?.quest ? (
          <View accessibilityLabel="Today’s quest" style={{ marginTop: t.space[4], padding: t.space[4], borderRadius: t.radius.lg, backgroundColor: t.colors.accentTint, gap: t.space[1] }}>
            <Text style={{ color: t.colors.accentDeep, fontSize: t.text.sm, fontWeight: t.weight.semibold, textTransform: 'uppercase', letterSpacing: 0.6 }}>{view.quest.eyebrow}</Text>
            <Text
              style={{
                color: view.quest.cleared ? t.colors.muted : t.colors.ink,
                fontSize: t.text.lg,
                fontWeight: t.weight.bold,
                textDecorationLine: view.quest.cleared ? 'line-through' : 'none',
              }}
            >
              {view.quest.title}
            </Text>
            <Text style={{ color: t.colors.slate, fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base) }}>{view.quest.note}</Text>
          </View>
        ) : null}

        {view && !view.rest ? (
          <View style={{ marginTop: t.space[4], gap: t.space[5] }}>
            {view.groups.map((g) => (
              <View key={g.program || 'own'} style={{ gap: t.space[3] }}>
                {g.program ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={'Open ' + g.program} onPress={onWeb} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
                    <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold, textTransform: 'uppercase', letterSpacing: 0.6, flexShrink: 1 }}>
                      {g.program}
                      {g.place ? ' · ' + g.place : ''}
                    </Text>
                    <Text style={{ color: t.colors.accentDeep, fontSize: t.text.lg }}>›</Text>
                  </Pressable>
                ) : null}
                {g.cards.map((c) => (
                  <DayCard key={c.id} card={g.program ? { ...c, programName: '' } : c} onOpenCard={setTapped} onAction={onAction} />
                ))}
              </View>
            ))}
            <Button label="+ Add workout" onPress={onWeb} />
          </View>
        ) : null}

        {view?.rest ? (
          <View style={{ marginTop: t.space[7] * 2, alignItems: 'center', gap: t.space[3] }}>
            <Text style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>The city is quiet</Text>
            <Text style={{ color: t.colors.slate, fontSize: t.text.base, textAlign: 'center', lineHeight: t.lineHeight(t.text.base) }}>
              No quest {away ? 'on ' + shortDay(shown) + (y !== today.getFullYear() ? ', ' + y : '') : 'today'}. Rest is how the power comes back — or add a workout if you’re
              feeling it.
            </Text>
            <Button label="+ Add workout" onPress={onWeb} />
          </View>
        ) : null}

        {/* Sign out lives in Profile on the web; here until Profile comes to the phone. */}
        <View style={{ marginTop: t.space[7] }}>
          <Button variant="quiet" label="Sign out" onPress={session.signOut} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function StepButton({ label, glyph, onPress }: { label: string; glyph: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.md }}>
      <Text style={{ color: t.colors.accentDeep, fontSize: t.text['3xl'] }}>{glyph}</Text>
    </Pressable>
  );
}

const statusName = (s: string) => (s === 'done' ? 'done' : s === 'partly' ? 'partly done' : s === 'missed' ? 'missed' : s === 'planned' ? 'planned' : 'rest day');
