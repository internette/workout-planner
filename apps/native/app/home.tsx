import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Alert, Linking, Pressable, RefreshControl, ScrollView, Text, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DOW1, DOW3, DOWFULL, MON3 } from '@moonshot/core/constants';
import { isoOf, shortDay } from '@moonshot/core/helpers';
import { datesTitle, stepUnit, type CalendarView } from '@moonshot/core/calendar/header';
import { monthView, weekView } from '@moonshot/core/calendar/week';
import { dayView, weekStrip, type DayCard as Card } from '@moonshot/core/calendar/day';
import { DayCard } from '../src/calendar/DayCard';
import { dayOffers } from '@moonshot/core/readiness/card';
import { useChecks } from '../src/data/ChecksContext';
import { showsMoveUp } from '@moonshot/core/readiness/moveUp';
import { MoveUpInline, useMoveUpPlace } from '../src/progress/MoveUp';
import { MonthGrid } from '../src/calendar/MonthGrid';
import { WeekList } from '../src/calendar/WeekList';
import { SegmentedControl } from '../src/ui/SegmentedControl';
import { api, WEB_URL } from '../src/api';
import { WeekPushSheet } from '../src/calendar/WeekPushSheet';
import { ListRow } from '../src/ui/ListRow';
import { BossCard } from '../src/boss/BossCard';
import { bossCardOf } from '@moonshot/core/boss/card';
import { CharmPickerSheet, StreakWardCard, TodayCharmRow, useTodayCharm } from '../src/moonwalk/TodayCharm';
import { calendarRowOf } from '@moonshot/core/progress/yourWeek';
import { usePlanContext } from '../src/data/PlanContext';
import { toggleClock } from '@moonshot/core/session/live';
import { Button } from '../src/ui/Button';
import { StatusDot } from '../src/ui/StatusDot';
import { useTheme } from '../src/ui/theme';
import { SyncPill } from '../src/ui/SyncPill';
import { PlanCard } from '../src/calendar/PlanCard';
import { AssistantNotice } from '../src/calendar/AssistantNotice';
import { TabBar } from '../src/ui/TabBar';
import { doItToday } from '../src/workout/doToday';
import { useDraftBack } from '../src/workout/editDraft';
import { setAfterEdit, takeAfterEdit } from '../src/workout/afterEdit';
import { FIRST_RUN, isFirstRun, tourStep } from '@moonshot/core/tour/stops';
import { nameToShow } from '@moonshot/core/spellbook/share';
import { Tour } from '../src/tour/Tour';
import { hasSpot, spotRef } from '../src/tour/spots';
import { keep, readKept } from '../src/data/store';

/**
 * The Calendar's Day view, as the web app has it (calendar spec, Day view; phone-app spec, rules 8–12): the dates row, the
 * week strip, the day's quest, its workouts and Add workout. What the phone can't do yet opens the web app.
 */
export default function Home() {
  const t = useTheme();
  const { model, failed, loading, reload, session, liveOf, setLive, db } = usePlanContext();
  // Edit's draft kept from before the app was closed (workout editor spec, rule 40) opens Edit again.
  useDraftBack(session.user?.sub || '', model);
  // Back from New workout: what it added, said once ("“Pull day” is on Tue, Jan 5. That day has a quest now.").
  const [notice, setNotice] = useState('');
  // A notice's Undo (Push this week back's), while it shows.
  const [undo, setUndo] = useState<(() => void) | null>(null);
  const [pushing, setPushing] = useState(false);
  const [savingWeek, setSavingWeek] = useState(false);
  useFocusEffect(
    useCallback(() => {
      const text = takeAfterEdit('home');
      if (!text) return;
      setNotice(text);
      AccessibilityInfo.announceForAccessibility(text);
    }, []),
  );
  const router = useRouter();
  const today = new Date();
  const todayIso = isoOf(today);
  // "View day" from elsewhere (a workout just added to the calendar) opens on that day; Progress's This week opens
  // the Week view, and The numbers' month row the Month view.
  const { day, view: openView, tour: tourAsk } = useLocalSearchParams<{ day?: string; view?: string; tour?: string }>();
  const [dayIso, setDayIso] = useState(day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : todayIso);
  useEffect(() => {
    if (day && /^\d{4}-\d{2}-\d{2}$/.test(day)) setDayIso(day);
  }, [day]);
  const [tapped, setTapped] = useState<string | null>(null);
  // Day, Week or Month (calendar spec, Where you find it). It always opens on today's Day view.
  const [cal, setCal] = useState<CalendarView>(openView === 'Week' || openView === 'Month' ? openView : 'Day');
  useEffect(() => {
    if (openView === 'Week' || openView === 'Month') setCal(openView);
  }, [openView]);

  const view = useMemo(() => (model ? dayView(model, dayIso, todayIso, tapped) : null), [model, dayIso, todayIso, tapped]);
  const week = useMemo(() => (model ? weekStrip(model, dayIso, todayIso) : []), [model, dayIso, todayIso]);
  const weekV = useMemo(() => (model && cal === 'Week' ? weekView(model, dayIso, todayIso) : null), [model, cal, dayIso, todayIso]);
  const monthV = useMemo(() => (model && cal === 'Month' ? monthView(model, dayIso, todayIso) : null), [model, cal, dayIso, todayIso]);
  // Readiness's Move up (progress spec, rule 24), inside the next workout that holds a ready step. Its Undo lasts until
  // you leave the day, so the day's key is its workouts.
  const { checks, movedUp } = useChecks();
  const offers = useMemo(() => (model && checks ? dayOffers(checks, model, todayIso) : []), [model, checks, todayIso]);
  const moveUpDay = 'day:' + (view ? view.groups.flatMap((g) => g.cards.map((c) => c.id)).join('|') : '');
  useMoveUpPlace(moveUpDay);

  // Today only: the streak row, or Your week in review on Saturday and Sunday (progress spec, rules 8–12). It opens Progress.
  const firstRun = !!model && isFirstRun(model);
  const weekRow = useMemo(() => (model && !firstRun && cal === 'Day' && dayIso === todayIso ? calendarRowOf(model, todayIso) : null), [model, firstRun, cal, dayIso, todayIso]);
  // Today only: the boss being fought takes the quest card's place (calendar spec, rule 1).
  const boss = useMemo(() => (model && cal === 'Day' && dayIso === todayIso ? bossCardOf(model, todayIso) : null), [model, cal, dayIso, todayIso]);
  // Today's charm: a row at the foot of the day's card, the Streak Ward question's card, and the picker.
  const charm = useTodayCharm(todayIso, cal === 'Day' && dayIso === todayIso, (text) => say(text));

  // The welcome, once, for a brand-new account, and the tour (phone-app spec, rule 56). Step 0 is the welcome, 1–7 the
  // stops, 8 the send-off; null when neither shows. Seen is kept on the phone, as the web keeps it in the browser.
  const [tour, setTour] = useState<number | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const scrollY = useRef(0);
  useEffect(() => {
    if (!firstRun) return;
    let gone = false;
    void readKept('tour.seen').then((seen) => {
      if (!gone && !seen) setTour((s) => (s == null ? 0 : s));
    });
    return () => {
      gone = true;
    };
  }, [firstRun]);
  // Take the tour from Settings or Customize your experience: today's Day view, then the first stop once it's drawn.
  useEffect(() => {
    if (!tourAsk) return;
    setCal('Day');
    setDayIso(todayIso);
    setTapped(null);
    const wait = setTimeout(() => setTour(tourStep(0, 1, hasSpot)), 400);
    return () => clearTimeout(wait);
  }, [tourAsk]); // eslint-disable-line react-hooks/exhaustive-deps
  const endTour = useCallback(() => {
    setTour(null);
    void keep('tour.seen', true);
  }, []);
  // Using what's lit up ends the tour: leaving the Calendar, or switching its view.
  useFocusEffect(useCallback(() => () => setTour((s) => (s != null && s > 0 ? null : s)), []));
  const touring = tour != null && tour > 0 && tour < 8;
  useEffect(() => {
    if (touring) setTour(null);
  }, [cal]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;

  const [y, m, d] = dayIso.split('-').map(Number);
  const shown = new Date(y, m - 1, d);
  // The arrows step a day, a week or a month; a month lands on its 1st.
  const step = (n: number) => {
    setTapped(null);
    if (cal === 'Month') setDayIso(isoOf(new Date(y, m - 1 + n, 1)));
    else setDayIso(isoOf(new Date(y, m - 1, d + n * (cal === 'Week' ? 7 : 1))));
  };
  const unit = stepUnit(cal);
  const unitName = unit === 'day' ? 'day' : unit === 'week' ? 'week' : 'month';
  // Until the phone has the screen a button leads to, it opens the web app there.
  const onWeb = () => Linking.openURL(WEB_URL + '/calendar');
  // The Week view's Push this week back and Save as program go through the server, which runs the web's own saves.
  const weekStartIso = (() => {
    const [y, m, d] = dayIso.split('-').map(Number);
    const x = new Date(y, m - 1, d);
    return isoOf(new Date(x.getFullYear(), x.getMonth(), x.getDate() - x.getDay()));
  })();
  const sendWeek = async (body: object): Promise<any> => {
    const res = await api(session.idToken, '/api/week', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    return res?.ok ? res.json().catch(() => null) : null;
  };
  const say = (text: string, back: (() => void) | null = null) => {
    setNotice(text);
    setUndo(() => back);
    AccessibilityInfo.announceForAccessibility(text);
  };
  const pushWeek = async (weeks: number): Promise<string | null> => {
    const out = await sendWeek({ do: 'push', week: weekStartIso, weeks, todayIso });
    if (!out) return 'This needs a connection. Try again when you have signal.';
    setPushing(false);
    if (out.nothing) return say(out.nothing), null;
    await reload();
    const pushed = out.pushed;
    say(out.text, pushed && (pushed.count || pushed.skipped?.length)
      ? () => {
          setUndo(null);
          void sendWeek({ do: 'undoPush', pushed, weeks }).then(async (back) => {
            if (!back) return say('This needs a connection. Try again when you have signal.');
            await reload();
            say(back.text);
          });
        }
      : null);
    return null;
  };
  const saveWeek = async () => {
    if (savingWeek) return;
    setSavingWeek(true);
    const out = await sendWeek({ do: 'saveWeek', week: weekStartIso, todayIso });
    setSavingWeek(false);
    if (!out?.programId) return say('This needs a connection. Try again when you have signal.');
    await reload();
    say('Saved as a program. Name it, set its weeks, and start it from its page.');
    router.push({ pathname: '/program/[id]', params: { id: out.programId } });
  };
  // A workout opens on the phone, on any day: a lift on its workout page, a ride or run on its own (Start workout, Start
  // ride or Start run starts today's clock, Keep going carries it on, as on the web). Write about it opens its writing
  // page; Do it today instead moves it to today and opens it there. The rest still opens the web app.
  const pageOf = (isRide: boolean) => (isRide ? ('/ride/[id]' as const) : ('/workout/[id]' as const));
  const onAction = (card: Card, action: string) => {
    if (action === 'doToday' && model)
      return doItToday({
        db,
        model,
        id: card.id,
        todayIso,
        moved: () => {
          reload();
          setDayIso(todayIso);
          router.push({ pathname: pageOf(card.isRide), params: { id: card.id, moved: '1' } });
        },
        failed: () => Alert.alert('Not moved', 'Your signal dropped before this could save. Try again in a moment.'),
      });
    if (action !== 'open' && action !== 'main') return onWeb();
    if (action === 'main' && card.button === 'Write about it') return router.push({ pathname: '/write/[id]', params: { id: card.id, mode: 'new' } });
    if (action === 'main' && card.button === 'View Chronicle entry') return router.push({ pathname: '/entry/[id]', params: { id: card.id } });
    const live = liveOf(card.id);
    const starts = card.button === 'Start workout' || card.button === 'Start ride' || card.button === 'Start run';
    if (live && action === 'main' && (starts ? !live.clock : card.button === 'Keep going' && (!live.clock || !live.clock.runningSince)))
      setLive(card.id, toggleClock(live, Date.now()).s);
    router.push({ pathname: pageOf(card.isRide), params: { id: card.id } });
  };
  // Add workout: New workout on that day (workout editor spec, rules 1–6 and 21–22).
  const addOn = (iso: string) => router.push({ pathname: '/new-workout', params: { day: iso } });
  const title = datesTitle(cal, shown, today.getFullYear());
  // Away from today: the title comes back to it. On the Week and Month views, away means another week or month.
  const away = cal === 'Day' ? dayIso !== todayIso : title !== datesTitle(cal, today, today.getFullYear());
  // The foot of the day's card: today's charm, then the streak row, each under a line.
  const dayFoot = (
    <>
      <TodayCharmRow c={charm} inline />
      {weekRow ? (
        <View style={{ marginTop: t.space[2], borderTopWidth: 1, borderTopColor: t.colors.line }}>
          <ListRow variant="plain" eyebrow={weekRow.eyebrow} title={weekRow.title} meta={weekRow.meta} onPress={() => router.push('/progress')} />
        </View>
      ) : null}
    </>
  );
  // A Week view row opens its workout's page.
  const openRow = (r: { id: string; isRide: boolean }) => router.push({ pathname: pageOf(r.isRide), params: { id: r.id } });
  const dayWords = (iso: string) => {
    const [yy, mm, dd] = iso.split('-').map(Number);
    const x = new Date(yy, mm - 1, dd);
    return DOWFULL[x.getDay()] + ', ' + MON3[mm - 1] + ' ' + dd + (yy !== today.getFullYear() ? ', ' + yy : '');
  };
  const addLabel = 'Add workout on ' + DOW3[shown.getDay()].charAt(0) + DOW3[shown.getDay()].slice(1).toLowerCase() + ' ' + d;
  const todayCards = model && cal === 'Month' && m - 1 === today.getMonth() && y === today.getFullYear() ? dayView(model, todayIso, todayIso).groups.flatMap((g) => g.cards) : [];

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView
        ref={scroll}
        onScroll={(e) => {
          scrollY.current = e.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={64}
        contentContainerStyle={{ padding: t.space[5], paddingBottom: t.space[7] }}
        refreshControl={<RefreshControl refreshing={loading && !!model} onRefresh={reload} tintColor={t.colors.accent} />}
      >
        <SyncPill />
        {notice ? (
          <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginBottom: t.space[3], paddingLeft: t.space[3], borderRadius: t.radius.md, borderWidth: 1, borderColor: t.colors.accent, backgroundColor: t.colors.surface }}>
            <Text style={{ flex: 1, color: t.colors.ink, fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base), paddingVertical: t.space[3] }}>{notice}</Text>
            {undo ? (
              <Pressable accessibilityRole="button" onPress={undo} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[1] }}>
                <Text style={{ color: t.colors.accent, fontSize: t.text.base, fontWeight: t.weight.semibold }}>Undo</Text>
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={() => { setNotice(''); setUndo(null); }} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: t.colors.muted, fontSize: t.text.base }}>✕</Text>
            </Pressable>
          </View>
        ) : null}
        {/* The dates row: the day as the title between arrows that step a day. Away from today, the title goes back. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
          <StepButton label={"Previous " + unitName} glyph="‹" onPress={() => step(-1)} />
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
          <StepButton label={"Next " + unitName} glyph="›" onPress={() => step(1)} />
        </View>

        {/* Day, Week or Month: nothing else sits above the view. */}
        <View ref={spotRef('views')} collapsable={false} style={{ marginTop: t.space[3] }}>
          <SegmentedControl label="Calendar view" tabs options={['Day', 'Week', 'Month'] as CalendarView[]} value={cal} onChange={(c) => { setTapped(null); setCal(c); }} />
        </View>

        {/* What Claude or ChatGPT changed straight away, with Undo (assistant-plans spec, rules 41–44). */}
        <AssistantNotice idToken={session.idToken} todayIso={todayIso} onUndone={reload} />
        {/* A plan from Claude or ChatGPT, to look over (assistant-plans spec, rules 3–9). Added, the calendar opens on
            its first day with the notice. */}
        {model ? (
        <PlanCard
          idToken={session.idToken}
          onAdded={async (text, firstIso) => {
            await reload();
            setTapped(null);
            setCal('Day');
            setDayIso(firstIso);
            setNotice(text);
            AccessibilityInfo.announceForAccessibility(text);
          }}
          model={model}
          todayIso={todayIso}
          onChanged={async (text) => {
            await reload();
            setNotice(text);
            AccessibilityInfo.announceForAccessibility(text);
          }}
          onKept={async (text, programId) => {
            await reload();
            setAfterEdit('program:' + programId, text);
            router.push({ pathname: '/program/[id]', params: { id: programId } });
          }}
        />
        ) : null}

        {cal === 'Day' ? (
        <>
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

        {boss ? (
          <BossCard b={boss}>{dayFoot}</BossCard>
        ) : view?.quest ? (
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
            {dayFoot}
          </View>
        ) : (
          <>
            {/* With neither card, the streak row and the charm stand on their own, in that order. */}
            {weekRow ? (
              <View style={{ marginTop: t.space[4] }}>
                <ListRow eyebrow={weekRow.eyebrow} title={weekRow.title} meta={weekRow.meta} onPress={() => router.push('/progress')} />
              </View>
            ) : null}
            <TodayCharmRow c={charm} />
          </>
        )}
        {/* The Streak Ward question keeps a card of its own under the day's card. */}
        <StreakWardCard c={charm} />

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
                  <DayCard
                    key={c.id}
                    card={g.program ? { ...c, programName: '' } : c}
                    onOpenCard={setTapped}
                    onAction={onAction}
                    extra={showsMoveUp(offers, movedUp?.where, moveUpDay, c.id) ? <MoveUpInline offers={offers} day={moveUpDay} entryId={c.id} /> : null}
                  />
                ))}
              </View>
            ))}
            <View ref={spotRef('add')} collapsable={false}>
              <Button label="+ Add workout" onPress={() => addOn(dayIso)} />
            </View>
          </View>
        ) : null}

        {view?.rest && firstRun ? (
          // A brand-new account: its first workout or a program, in place of a rest day (calendar spec, rule 11).
          <View style={{ marginTop: t.space[7] * 2, alignItems: 'center', gap: t.space[3] }}>
            <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>{FIRST_RUN.title}</Text>
            <Text style={{ color: t.colors.slate, fontSize: t.text.base, textAlign: 'center', lineHeight: t.lineHeight(t.text.base) }}>{FIRST_RUN.body}</Text>
            <View style={{ alignSelf: 'stretch', gap: t.space[2] }}>
              <View ref={spotRef('add')} collapsable={false}>
                <Button label={FIRST_RUN.plan} onPress={() => addOn(dayIso)} />
              </View>
              <View ref={spotRef('programs')} collapsable={false}>
                <Button variant="outline" label={FIRST_RUN.programs} onPress={() => router.push({ pathname: '/spellbook', params: { view: 'programs' } })} />
              </View>
            </View>
          </View>
        ) : view?.rest ? (
          <View style={{ marginTop: t.space[7] * 2, alignItems: 'center', gap: t.space[3] }}>
            <Text style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>The city is quiet</Text>
            <Text style={{ color: t.colors.slate, fontSize: t.text.base, textAlign: 'center', lineHeight: t.lineHeight(t.text.base) }}>
              No quest {away ? 'on ' + shortDay(shown) + (y !== today.getFullYear() ? ', ' + y : '') : 'today'}. Rest is how the power comes back — or add a workout if you’re
              feeling it.
            </Text>
            <View ref={spotRef('add')} collapsable={false}>
              <Button label="+ Add workout" onPress={() => addOn(dayIso)} />
            </View>
          </View>
        ) : null}

        </>
        ) : null}

        {cal === 'Week' && weekV ? (
          <WeekList
            v={weekV}
            onOpen={openRow}
            onAdd={addOn}
            onPush={() => setPushing(true)}
            onSave={saveWeek}
            onSeeWeek={() => Linking.openURL(WEB_URL + '/progress')}
            addLabel={addLabel}
          />
        ) : null}

        {cal === 'Month' && monthV ? (
          <>
            <MonthGrid
              v={monthV}
              label={dayWords}
              onPick={(iso) => {
                setTapped(null);
                setDayIso(iso);
                setCal('Day');
              }}
            />
            {monthV.empty ? (
              <View style={{ marginTop: t.space[7], padding: t.space[6], borderRadius: t.radius.lg, backgroundColor: t.colors.surface, boxShadow: t.elevation.hairline, alignItems: 'center', gap: t.space[3] }}>
                <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold, textAlign: 'center' }}>
                  {'Nothing on the calendar in ' + monthV.monthName}
                </Text>
                <Text style={{ color: t.colors.slate, fontSize: t.text.base, textAlign: 'center', lineHeight: t.lineHeight(t.text.base) }}>
                  Put a workout on a day and that day gets a quest. The editor lets you pick any day.
                </Text>
                <Button variant="outline" size="sm" label={'+ ' + addLabel} onPress={() => addOn(isoOf(shown))} />
              </View>
            ) : null}
            {/* Today's workouts under this month's grid. */}
            {todayCards.length ? (
              <View style={{ marginTop: t.space[7], gap: t.space[3] }}>
                <Text accessibilityRole="header" style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6 }}>
                  {'TODAY · ' + DOW3[today.getDay()] + ' ' + today.getDate()}
                </Text>
                {todayCards.map((c) => (
                  <Pressable
                    key={c.id}
                    accessibilityRole="button"
                    accessibilityLabel={[c.name, c.typeLabel, c.meta].filter(Boolean).join(', ')}
                    onPress={() => openRow(c)}
                    style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, paddingVertical: t.space[3], paddingHorizontal: t.space[4], minHeight: 48 }}
                  >
                    <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6 }}>{c.typeLabel.toUpperCase()}</Text>
                    <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{c.name}</Text>
                    <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[1] }}>{c.meta}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </>
        ) : null}

      </ScrollView>
      <CharmPickerSheet c={charm} />
      {model && pushing ? <WeekPushSheet open={pushing} model={model} startIso={weekStartIso} onClose={() => setPushing(false)} onSave={pushWeek} /> : null}
      <TabBar current="calendar" />
      <Tour
        step={tour}
        name={(() => {
          const n = nameToShow(session.user, model?.profile?.name);
          return n === 'You' ? '' : n.split(/\s+/)[0];
        })()}
        fresh={firstRun}
        onStep={setTour}
        onEnd={endTour}
        onCustomize={() => {
          endTour();
          router.push('/setup');
        }}
        onPlan={() => {
          endTour();
          addOn(todayIso);
        }}
        scrollBy={(dy) => scroll.current?.scrollTo({ y: Math.max(0, scrollY.current + dy), animated: true })}
      />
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
