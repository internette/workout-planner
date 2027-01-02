import { Redirect, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, BackHandler, Linking, Pressable, ScrollView, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { ACCENTS, paletteFor, type Accent } from '@moonshot/design-system/native';
import { accentOpen } from '@moonshot/core/boss/loot';
import { DOW3, RANK_LADDER } from '@moonshot/core/constants';
import { isoOf } from '@moonshot/core/helpers';
import { bossesWon, profileSummary } from '@moonshot/core/profile/summary';
import { suggestProgram } from '@moonshot/core/setup/suggest';
import {
  SETUP_MINUTES,
  SETUP_NONE,
  SETUP_PAGES,
  SETUP_STEPS,
  kitChoices,
  minutesText,
  newSetup,
  noSuggestionText,
  rhythmText,
  setupBeginsText,
  setupFinale,
  setupProfile,
  suggestionCard,
  toggleDay,
  toggleKit,
  toggleTrain,
  trainChoices,
  type SetupDraft,
} from '@moonshot/core/setup/steps';
import { WEB_URL } from '../src/api';
import { usePlanContext } from '../src/data/PlanContext';
import { setupStart } from '../src/data/program';
import { setSetting, useSettings } from '../src/data/settings';
import { Button } from '../src/ui/Button';
import { DateField } from '../src/ui/DateField';
import { useTheme } from '../src/ui/theme';
import { Body, Micro } from '../src/ui/Type';
import { useIconColor, WorkoutIcon } from '../src/ui/WorkoutIcon';
import { setAfterEdit } from '../src/workout/afterEdit';

/**
 * Customize your experience, as the web's (getting-in spec, rule 7), from Settings → Getting started: five questions a
 * step at a time, each with Back, the step gems and Use defaults, then a send-off. The color changes on this phone as
 * it's picked, and goes back if they leave with the defaults. The answers are saved as their profile through the
 * phone's own database client (once the database has profiles); Start this program picks the program again on the
 * server from the answers and puts it on the calendar.
 */
export default function Setup() {
  const t = useTheme();
  const router = useRouter();
  const { model, session, db, reload } = usePlanContext();
  const settings = useSettings();
  const todayIso = isoOf(new Date());
  const [d, setD] = useState<SetupDraft<Accent> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const scroll = useRef<ScrollViewInstance>(null);
  const won = useMemo(() => (model ? bossesWon(model, todayIso) : []), [model, todayIso]);
  const rank = useMemo(() => (model ? profileSummary(model, todayIso).rank : null), [model, todayIso]);
  const user = session.user as { name?: string; email?: string } | null;
  useEffect(() => {
    if (model && !d) setD(newSetup(model.profile, user?.name && user.name !== user.email ? user.name.trim() : '', settings.accent, new Date()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model]);
  // Each step starts at its top, with its question read out.
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
    if (d && d.step < SETUP_STEPS) AccessibilityInfo.announceForAccessibility(SETUP_PAGES[Math.min(d.step, 4)].title);
  }, [d?.step]); // eslint-disable-line react-hooks/exhaustive-deps
  // Android's back steps back a question, as Back does.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (d && d.step > 0 && d.step < SETUP_STEPS) {
        setD({ ...d, step: d.step - 1 });
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [d]);
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;
  if (!model || !d || !rank) return <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }} />;

  const set = (patch: Partial<SetupDraft<Accent>>) => setD({ ...d, ...patch });
  const catalog = model.builtinWorkouts || [];
  const profile = setupProfile(d);
  const suggestion = d.step >= 3 ? suggestProgram(profile, model.builtinPrograms || [], catalog) : null;
  const card = suggestion ? suggestionCard(suggestion) : null;
  const nextRank = RANK_LADDER[rank.index + 1]?.name ?? '';

  const pickAccent = (a: Accent) => {
    setSetting('accent', a);
    set({ accent: a });
  };
  const useDefaults = () => {
    setSetting('accent', d.was);
    set({ step: SETUP_STEPS, accent: d.was, started: null });
  };
  // Saves what they said (once the database has profiles), and starts the suggested program when they chose it.
  const saveProfile = async () => {
    if (!model.profileReady) return true;
    const { error: e } = await db
      .from('profiles')
      .upsert({ name: profile.name?.trim().slice(0, 40) || null, trains: profile.trains, equipment: profile.equipment, days: profile.days, minutes: profile.minutes, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    return !e;
  };
  const finish = async (how: 'start' | 'plan' | 'later' | 'coach') => {
    if (busy) return;
    setBusy(true);
    setError('');
    const saved = await saveProfile();
    if (!saved) {
      setBusy(false);
      return setError('This needs a connection. Try again when you have signal.');
    }
    if (how === 'plan') {
      await reload();
      setBusy(false);
      return router.replace({ pathname: '/new-workout', params: { day: todayIso } });
    }
    if (how === 'coach') {
      setBusy(false);
      router.back();
      return void Linking.openURL(WEB_URL + '/spellbook');
    }
    let started: SetupDraft['started'] = null;
    if (how === 'start' && suggestion) {
      const r = await setupStart(session.idToken, { trains: profile.trains, equipment: profile.equipment, days: profile.days, minutes: d.minutes, start: d.start, todayIso });
      if (!r || 'gone' in r) {
        setBusy(false);
        return setError(r ? 'The programs changed. Have another look.' : 'That didn’t save. Check your connection and try again.');
      }
      started = r;
    }
    await reload();
    setBusy(false);
    set({ step: SETUP_STEPS, started });
  };
  const toCalendar = () => {
    const first = d.started?.first ?? null;
    if (d.started?.count && first) setAfterEdit('home', setupBeginsText(d.started, new Date(first + 'T12:00:00')));
    router.dismissTo({ pathname: '/home', params: first ? { day: first, view: 'Week' } : { day: todayIso, view: 'Day' } });
  };

  const heading = (text: string) => (
    <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold, marginTop: t.space[2] }}>
      {text}
    </Text>
  );
  const eyebrow = (text: string) => <Micro style={{ color: t.colors.accentDeep }}>{text}</Micro>;
  const lead = (text: string) => (
    <Body tone="muted" style={{ marginTop: t.space[2] }}>
      {text}
    </Body>
  );
  const label = (text: string) => <Micro style={{ color: t.colors.slate, marginTop: t.space[6], marginBottom: t.space[3] }}>{text}</Micro>;
  const medallion = (size: number) => (
    <View style={{ width: size + 40, height: size + 40, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.full, backgroundColor: t.colors.accentTint }}>
      <View style={{ width: size, height: size, borderRadius: t.radius.full, backgroundColor: t.colors.surface, boxShadow: t.elevation.raised, alignItems: 'center', justifyContent: 'center' }}>
        <Text importantForAccessibility="no" style={{ color: t.colors.accent, fontSize: t.text['2xl'] }}>
          ✦
        </Text>
      </View>
    </View>
  );
  const chip = (key: string, text: string, on: boolean, onPress: () => void, role: 'checkbox' | 'radio' = 'checkbox') => (
    <Pressable
      key={key}
      accessibilityRole={role}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[4], borderRadius: t.radius.full, borderWidth: 1.5, borderColor: on ? t.colors.accent : t.colors.outline, backgroundColor: on ? t.colors.accent : t.colors.surface }}
    >
      <Text style={{ color: on ? t.colors.surface : t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{(on && role === 'checkbox' ? '✓ ' : '') + text}</Text>
    </Pressable>
  );
  const page = (body: ReactNode, foot: ReactNode) => (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView ref={scroll} contentContainerStyle={{ flexGrow: 1, padding: t.space[5], paddingBottom: t.space[7] }} keyboardShouldPersistTaps="handled">
        <View style={{ flex: 1 }}>{body}</View>
        {error ? <Body style={{ color: t.colors.danger, marginTop: t.space[4] }}>{error}</Body> : null}
        {foot}
      </ScrollView>
    </SafeAreaView>
  );
  // A question: Back, where they are (a gem a step), Use defaults, the question, and Next.
  const question = (body: ReactNode, canNext: boolean, foot?: ReactNode) =>
    page(
      <>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
          {d.step > 0 ? <Button variant="quiet" size="sm" label="‹ Back" a11y="Back" onPress={() => set({ step: d.step - 1 })} /> : <View style={{ width: 64 }} />}
          <View accessible accessibilityLabel={'Step ' + (d.step + 1) + ' of ' + SETUP_STEPS} style={{ flexDirection: 'row', gap: t.space[1] }}>
            {Array.from({ length: SETUP_STEPS }, (_, i) => (
              <View key={i} style={{ width: 10, height: 10, borderRadius: 2, transform: [{ rotate: '45deg' }], backgroundColor: i <= d.step ? t.colors.accent : t.colors.outline }} />
            ))}
          </View>
          <Button variant="quiet" size="sm" label="Use defaults" onPress={useDefaults} disabled={busy} />
        </View>
        <View style={{ marginTop: t.space[5] }}>{body}</View>
      </>,
      foot ?? (
        <View style={{ marginTop: t.space[6] }}>
          <Button size="lg" label="Next" onPress={() => set({ step: d.step + 1 })} disabled={!canNext} />
        </View>
      ),
    );

  if (d.step === 0)
    return question(
      <>
        {eyebrow(SETUP_PAGES[0].eyebrow)}
        {heading(SETUP_PAGES[0].title)}
        {lead(SETUP_PAGES[0].lead)}
        <View style={{ marginTop: t.space[6], padding: t.space[5], borderRadius: t.radius.xl, backgroundColor: t.colors.surface, boxShadow: t.elevation.raised, alignItems: 'center' }}>
          {medallion(76)}
          <Text style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold, marginTop: t.space[2] }}>{d.name.trim() || 'You'}</Text>
          <View style={{ marginTop: t.space[2], paddingVertical: t.space[1], paddingHorizontal: t.space[3], borderRadius: t.radius.full, backgroundColor: t.colors.accentTint }}>
            <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{'◆ ' + rank.name}</Text>
          </View>
        </View>
        <Micro style={{ marginTop: t.space[6], marginBottom: t.space[2] }}>Your name</Micro>
        <TextInput
          accessibilityLabel="Your name"
          value={d.name}
          onChangeText={(name) => set({ name })}
          maxLength={40}
          autoComplete="given-name"
          style={{ color: t.colors.ink, fontSize: t.text.base, minHeight: 48, backgroundColor: t.colors.surface, borderColor: t.colors.line, borderWidth: 1, borderRadius: t.radius.md, paddingHorizontal: t.space[3] }}
        />
        {label('Your color')}
        <View accessibilityRole="radiogroup" accessibilityLabel="Your color" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
          {ACCENTS.filter((a) => accentOpen(a.name, won)).map((a) => {
            const on = a.name === d.accent;
            return (
              <Pressable key={a.name} accessibilityRole="radio" accessibilityLabel={a.label} accessibilityState={{ checked: on }} onPress={() => pickAccent(a.name)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 36, height: 36, borderRadius: t.radius.full, backgroundColor: a.swatch, alignItems: 'center', justifyContent: 'center', borderWidth: on ? 2 : 0, borderColor: t.colors.ink }}>
                  {on ? (
                    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={paletteFor('light', a.name).surface} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                      <Path d="M5 12l5 5L20 7" />
                    </Svg>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </>,
      !!d.name.trim(),
    );

  if (d.step === 1)
    return question(
      <>
        {eyebrow(SETUP_PAGES[1].eyebrow)}
        {heading(SETUP_PAGES[1].title)}
        {lead(SETUP_PAGES[1].lead)}
        <View accessibilityLabel="What you train" style={{ gap: t.space[2], marginTop: t.space[5] }}>
          {trainChoices(d, !!model.runReady).map((c) => (
            <TrainRow key={c.value} icon={TRAIN_ICON[c.value]} title={c.title} line={c.line} on={c.on} onPress={() => set({ trains: toggleTrain(d, c.value) })} />
          ))}
        </View>
      </>,
      d.trains.length > 0,
    );

  if (d.step === 2)
    return question(
      <>
        {eyebrow(SETUP_PAGES[2].eyebrow)}
        {heading(SETUP_PAGES[2].title)}
        {lead(SETUP_PAGES[2].lead)}
        <View accessibilityLabel="What you have" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2], marginTop: t.space[5] }}>
          {kitChoices(d).map((k) => chip(k.label, k.label, k.on, () => set({ kit: toggleKit(d, k.label) })))}
        </View>
      </>,
      d.kit != null,
    );

  if (d.step === 3)
    return question(
      <>
        {eyebrow(SETUP_PAGES[3].eyebrow)}
        {heading(SETUP_PAGES[3].title)}
        {lead(SETUP_PAGES[3].lead)}
        {label('Days')}
        <View accessibilityLabel="Training days" style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {DOW3.map((name, i) => {
            const on = d.days.includes(i);
            return (
              <Pressable
                key={name}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={name}
                onPress={() => set({ days: toggleDay(d.days, i) })}
                style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.colors.accent : t.colors.surface, borderWidth: 1.5, borderColor: on ? t.colors.accent : t.colors.outline }}
              >
                <Text style={{ color: on ? t.colors.surface : t.colors.ink, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{name.charAt(0)}</Text>
              </Pressable>
            );
          })}
        </View>
        {label('About how long')}
        <View accessibilityRole="radiogroup" accessibilityLabel="About how long" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
          {SETUP_MINUTES.map((m) => chip(String(m), minutesText(m), d.minutes === m, () => set({ minutes: m }), 'radio'))}
        </View>
        <View style={{ marginTop: t.space[6], padding: t.space[4], borderRadius: t.radius.lg, backgroundColor: t.colors.accentTint }}>
          <Body tone="slate">{rhythmText(d)}</Body>
        </View>
      </>,
      d.days.length > 0,
    );

  if (d.step === 4)
    return question(
      card ? (
        <>
          {eyebrow(SETUP_PAGES[4].eyebrow)}
          {heading(SETUP_PAGES[4].title)}
          {lead(SETUP_PAGES[4].lead)}
          <View style={{ marginTop: t.space[5], padding: t.space[4], borderRadius: t.radius.lg, backgroundColor: t.colors.surface, boxShadow: t.elevation.hairline }}>
            <Micro style={{ color: t.colors.slate }}>Built-in program</Micro>
            <Text style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold, marginTop: t.space[1] }}>{card.name}</Text>
            <Body tone="muted" style={{ marginTop: t.space[1] }}>
              {card.meta}
            </Body>
            {card.kit ? (
              <Body tone="muted" style={{ marginTop: t.space[1] }}>
                {card.kit}
              </Body>
            ) : null}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: t.space[4] }}>
              {card.strip.map((x, i) => (
                <View key={i} accessible accessibilityLabel={x.label} style={{ alignItems: 'center', gap: t.space[1], flex: 1 }}>
                  <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{x.letter}</Text>
                  {x.icon ? <DayIcon icon={x.icon} /> : <View style={{ width: 28, height: 28, borderRadius: t.radius.sm, backgroundColor: t.colors.mist }} />}
                </View>
              ))}
            </View>
            <View style={{ marginTop: t.space[4] }}>
              <DateField label="Starting" value={d.start} min={todayIso} onChange={(start) => set({ start: start || todayIso })} />
            </View>
          </View>
        </>
      ) : (
        <>
          {eyebrow(SETUP_NONE.eyebrow)}
          {heading(SETUP_NONE.title)}
          {lead(noSuggestionText(d))}
        </>
      ),
      true,
      <View style={{ marginTop: t.space[6], gap: t.space[2] }}>
        <Button size="lg" label={card ? 'Start this program' : 'Plan your first workout'} onPress={() => void finish(card ? 'start' : 'plan')} busy={busy} disabled={busy} />
        {card ? <Button variant="outline" label="Plan one workout instead" onPress={() => void finish('plan')} disabled={busy} /> : <Button variant="outline" label="Build with the coach" onPress={() => void finish('coach')} disabled={busy} />}
        <Button variant="quiet" label="I’ll look around first" onPress={() => void finish('later')} disabled={busy} />
      </View>,
    );

  // The send-off.
  const f = setupFinale(d, rank.name, nextRank, model);
  return page(
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      {medallion(104)}
      <View style={{ marginTop: t.space[2] }}>{eyebrow('Transformation begins')}</View>
      <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold, marginTop: t.space[2], textAlign: 'center' }}>
        {f.name}
      </Text>
      <Body tone="muted" style={{ marginTop: t.space[2], textAlign: 'center', maxWidth: 320 }}>
        {f.line}
      </Body>
      {f.firstQuest ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space[3], marginTop: t.space[6], padding: t.space[4], borderRadius: t.radius.lg, backgroundColor: t.colors.accentTint, alignSelf: 'stretch' }}>
          <View style={{ width: 32, height: 32, borderRadius: t.radius.sm, backgroundColor: t.colors.surface, alignItems: 'center', justifyContent: 'center' }}>
            <Text importantForAccessibility="no" style={{ color: t.colors.accent, fontSize: t.text.lg }}>
              ✦
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Micro style={{ color: t.colors.accentDeep }}>{f.firstQuest.when}</Micro>
            <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold, marginTop: t.space[1] }}>{f.firstQuest.title}</Text>
            <Body tone="slate" style={{ marginTop: t.space[1] }}>
              {f.firstQuest.line}
            </Body>
          </View>
        </View>
      ) : null}
    </View>,
    <View style={{ marginTop: t.space[6], gap: t.space[2] }}>
      <Button size="lg" label="Take the tour" onPress={() => router.dismissTo({ pathname: '/home', params: { tour: String(Date.now()) } })} />
      <Button variant="quiet" label="Go to my calendar" onPress={toCalendar} />
    </View>,
  );
}

const TRAIN_ICON: Record<string, string> = { lift: 'h', ride: 'bike', run: 'run', stretch: 'lunge', yoga: 'flower' };

/** One thing they might train: its icon on its tile, its name and line, ticked when picked. */
function TrainRow({ icon, title, line, on, onPress }: { icon: string; title: string; line: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={title + ', ' + line}
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.space[3], padding: t.space[3], minHeight: 64, borderRadius: t.radius.lg, borderWidth: 1.5, borderColor: on ? t.colors.accent : t.colors.line, backgroundColor: pressed ? t.colors.mist : t.colors.surface })}
    >
      <View style={{ width: 44, height: 44, borderRadius: t.radius.md, backgroundColor: t.colors.accentTint, alignItems: 'center', justifyContent: 'center' }}>
        <WorkoutIcon name={icon} color={t.colors.accentDeep} size={22} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{title}</Text>
        <Body tone="muted">{line}</Body>
      </View>
      <View style={{ width: 24, height: 24, borderRadius: t.radius.sm, borderWidth: 2, borderColor: on ? t.colors.accent : t.colors.outline, backgroundColor: on ? t.colors.accent : t.colors.surface, alignItems: 'center', justifyContent: 'center' }}>
        {on ? <Text style={{ color: t.colors.surface, fontSize: t.text.sm, fontWeight: t.weight.bold }}>✓</Text> : null}
      </View>
    </Pressable>
  );
}

/** A day's workout icon in the suggested program's week. */
function DayIcon({ icon }: { icon: string }) {
  const t = useTheme();
  const draw = useIconColor(null);
  return (
    <View style={{ width: 28, height: 28, borderRadius: t.radius.sm, backgroundColor: t.colors.accentTint, alignItems: 'center', justifyContent: 'center' }}>
      <WorkoutIcon name={icon} color={draw} size={16} />
    </View>
  );
}
