import { Redirect, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, BackHandler, Image, Pressable, ScrollView, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EQUIPMENT, EQUIPMENT_GROUPS } from '@moonshot/core/equipmentList';
import { isoOf } from '@moonshot/core/helpers';
import { keptNotice } from '@moonshot/core/assistant/programLook';
import { goalChoices, goalFromCheck, goalPlaces } from '@moonshot/core/coach/programGoals';
import { checkRows, readinessFacts } from '@moonshot/core/readiness/card';
import { CHANGE_PICKS, CROSS, DRAFT_LIMITS, EASY_ON, GOALS, MINUTES, WEEKS, changeAsk, crossName, type CrossKind, type CrossTraining, type ProgramAnswers, type Stretching } from '@moonshot/core/programDraft';
import { STORY_MIN, answersFromStory, sessionsFrom, storyLines, trainingStory, type TrainingStory } from '@moonshot/core/trainingStory';
import {
  CAPPED,
  CHANGE_LEAD,
  CROSS_TEXT,
  EXPERIENCE_OPTIONS,
  GOALS_STEP,
  GOAL_TEXT,
  STRETCH_TEXT,
  WIZARD_DAY,
  WIZARD_PROBLEMS,
  WIZARD_TRY_AGAIN,
  canNext as stepCanNext,
  coachLeft,
  freshLine,
  fromTrainingLine,
  fromTrainingRows,
  startingAnswers,
  summaryRows,
  wizardFlow,
} from '@moonshot/core/coach/wizard';
import { ProgramLook } from '../src/calendar/ProgramLook';
import { useChecks } from '../src/data/ChecksContext';
import { fadeCoachProgram, readCoachProgram, writeCoachProgram, type CoachProgramReply, type Waiting } from '../src/data/coachProgram';
import { usePlanContext } from '../src/data/PlanContext';
import { programEdit } from '../src/data/programEdit';
import { askScan, pickPhoto, shrink } from '../src/data/scan';
import { Button } from '../src/ui/Button';
import { ListRow } from '../src/ui/ListRow';
import { Sheet } from '../src/ui/Sheet';
import { StepperRow } from '../src/ui/Stepper';
import { useTheme } from '../src/ui/theme';
import { Body, Micro, Subheading } from '../src/ui/Type';
import { setAfterEdit } from '../src/workout/afterEdit';

/**
 * Build with the coach, as the web's program wizard (coach spec, rules 21–40 and 45–48; phone-app spec, rule 57), with
 * the same words: How should the coach start? (From my training or Start fresh, once there are three workouts), What
 * your training shows, the six steps (seven with goals on Progress) a screen each with Back and its gems, the coach
 * writing it, and the look-over with Start program, Save for later, Change something and Don't keep it. The draft is
 * kept on the server, so a waiting one opens first. Writing and changing need a connection and use a coach request.
 */
export default function ProgramBuild() {
  const t = useTheme();
  const router = useRouter();
  const { model, session, reload } = usePlanContext();
  const { checks, ensure } = useChecks();
  const todayIso = isoOf(new Date());
  const scroll = useRef<ScrollViewInstance>(null);

  const [phase, setPhase] = useState<'loading' | 'start' | 'story' | 'questions' | 'writing' | 'look'>('loading');
  const [fromTraining, setFromTraining] = useState(true);
  const [step, setStep] = useState(1);
  const [a, setA] = useState<ProgramAnswers>(() => startingAnswers(null, model?.profile ?? null));
  const [left, setLeft] = useState<number | null>(null);
  const [waiting, setWaiting] = useState<Waiting | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [ownEasy, setOwnEasy] = useState('');
  const [changing, setChanging] = useState(false);
  const [picks, setPicks] = useState<string[]>([]);
  const [ownChange, setOwnChange] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoNote, setPhotoNote] = useState('');
  const [scanning, setScanning] = useState(false);

  // From my training (rule 36): what every workout done says, once there are a few.
  const story = useMemo<TrainingStory | null>(() => {
    if (!model) return null;
    const s = trainingStory(sessionsFrom(model), todayIso);
    return s.done >= STORY_MIN ? s : null;
  }, [model, todayIso]);
  // Goals from Progress (rule 45): read with the checks, all ticked to start. With none, or unreadable, no step.
  const choices = useMemo(() => {
    if (!model || !checks) return [];
    const facts = readinessFacts(model, todayIso);
    return goalChoices(checkRows(checks, model, facts).map((row, i) => ({ ...row, programGoal: goalFromCheck(checks[i], row) })));
  }, [model, checks, todayIso]);
  const choiceKey = choices.map((c) => c.goal.id).join(',');
  const hasGoals = choices.length > 0;

  useEffect(() => {
    void ensure();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let live = true;
    void readCoachProgram(session.idToken).then((r) => {
      if (!live) return;
      if (typeof r.left === 'number') setLeft(r.left);
      setA(startingAnswers(r.waiting?.answers ?? r.lastAnswers, model?.profile ?? null));
      if (r.state === 'ok' && r.waiting) {
        setWaiting(r.waiting);
        setPhase('look');
      } else {
        if (r.state !== 'ok') setProblem(WIZARD_PROBLEMS[r.state] ?? (r.state === 'error' ? 'This needs a connection. Try again when you have signal.' : ''));
        setPhase(story ? 'start' : 'questions');
      }
    });
    return () => {
      live = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setA((old) => ({ ...old, progressGoals: choices.map((c) => c.goal) }));
  }, [choiceKey, phase === 'loading']); // eslint-disable-line react-hooks/exhaustive-deps

  const training = phase !== 'start' && fromTraining && !!story;
  const flow = wizardFlow(training, hasGoals);
  const at = flow.indexOf(step);
  const close = () => router.back();
  const goBack = () => (at > 0 ? setStep(flow[at - 1]) : at < 0 ? setStep(6) : training ? setPhase('story') : story ? setPhase('start') : close());

  // Each step starts at its top, with its heading read out; Android's back goes back a step.
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [step, phase]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (phase === 'questions') return goBack(), true;
      if (phase === 'story') return setPhase('start'), true;
      return false;
    });
    return () => sub.remove();
  });

  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;

  const set = (patch: Partial<ProgramAnswers>) => setA((old) => ({ ...old, ...patch }));
  const toggle = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  const begin = () => {
    if (fromTraining && story) return setPhase('story');
    setA((old) => ({ ...old, fromTraining: '' }));
    setStep(1);
    setPhase('questions');
  };
  const toEquipment = (s: TrainingStory) => {
    setA((old) => answersFromStory(s, old, model?.profile?.equipment ?? []));
    setStep(hasGoals ? GOALS_STEP : 3);
    setPhase('questions');
  };

  // Writing from the answers, or changing the waiting draft; a change that fails goes back to the look-over.
  const write = async (ask?: string) => {
    const back = ask && waiting ? 'look' : 'questions';
    setPhase('writing');
    setProblem('');
    AccessibilityInfo.announceForAccessibility(waiting && ask ? 'The coach is changing your program' : 'The coach is writing your program');
    const r: CoachProgramReply = await writeCoachProgram(session.idToken, ask && waiting ? { change: { id: waiting.id, ask }, today: todayIso } : { answers: a, today: todayIso });
    if (typeof r.left === 'number') setLeft(r.left);
    if (r.state === 'ok' && r.waiting) {
      setWaiting(r.waiting);
      setPicks([]);
      setOwnChange('');
      return setPhase('look');
    }
    setProblem(WIZARD_PROBLEMS[r.state] ?? WIZARD_TRY_AGAIN);
    setPhase(back);
  };
  const keep = async (start: boolean) => {
    if (!waiting || busy) return;
    setBusy(true);
    setProblem('');
    const r = await programEdit(session.idToken, { do: 'keepDraft', draftId: waiting.id });
    if (r?.id) await reload();
    setBusy(false);
    if (!r?.id) return setProblem(r?.gone ? WIZARD_TRY_AGAIN : 'This needs a connection. Try again when you have signal.');
    setAfterEdit('program:' + r.id, keptNotice(waiting.draft));
    router.replace({ pathname: '/program/[id]', params: start ? { id: r.id, start: '1' } : { id: r.id } });
  };
  const fade = async () => {
    if (waiting) await fadeCoachProgram(session.idToken, waiting.id);
    close();
  };
  const scan = async (from: 'camera' | 'library') => {
    const p = await pickPhoto(from);
    if (p === 'denied') return setPhotoNote('Moonshot can’t use the camera. Choose from photos instead, or allow the camera in your phone’s settings.');
    if (!p) return;
    setPhoto(p.uri);
    setPhotoNote('');
    setScanning(true);
    try {
      const data = await shrink(p).catch(() => null);
      if (!data) return setPhotoNote('Couldn’t open that photo. Try another one.');
      const answer = await askScan(session.idToken, data, null, 'pick it from the list');
      if (!answer.scan) return setPhotoNote(answer.problem);
      const found = answer.scan.equipment.filter((x) => EQUIPMENT.includes(x));
      setA((old) => ({ ...old, equipment: EQUIPMENT.filter((e) => old.equipment.includes(e) || found.includes(e)) }));
      setPhotoNote(found.length ? 'Added ' + found.join(' and ') + '.' : 'Nothing new to add from that photo.');
    } finally {
      setScanning(false);
    }
  };

  // ---- Pieces
  const page = (body: ReactNode, foot?: ReactNode) => (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView ref={scroll} contentContainerStyle={{ flexGrow: 1, padding: t.space[5], paddingBottom: t.space[7] }} keyboardShouldPersistTaps="handled">
        <View style={{ flex: 1 }}>{body}</View>
        {problem ? (
          <Text accessibilityRole="alert" style={{ color: t.colors.danger, fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base), marginTop: t.space[5] }}>
            {problem}
          </Text>
        ) : null}
        {foot}
      </ScrollView>
    </SafeAreaView>
  );
  const heading = (text: string) => (
    <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold, marginTop: t.space[2] }}>
      {text}
    </Text>
  );
  const lead = (text: string) => (
    <Body tone="muted" style={{ marginTop: t.space[2] }}>
      {text}
    </Body>
  );
  const label = (text: string) => <Micro style={{ color: t.colors.slate, marginTop: t.space[6], marginBottom: t.space[3] }}>{text}</Micro>;
  const closeButton = (
    <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -t.space[2] }}>
      <Text style={{ color: t.colors.muted, fontSize: t.text.lg }}>✕</Text>
    </Pressable>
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
  const chips = (children: ReactNode, name: string, radio = false) => (
    <View accessibilityRole={radio ? 'radiogroup' : undefined} accessibilityLabel={name} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
      {children}
    </View>
  );
  // A choice card, as the design system's ChoiceCard: a title and its line, ringed in the accent once picked.
  const card = (key: string, title: ReactNode, line: string | undefined, on: boolean, onPress: () => void, role: 'checkbox' | 'radio', disabled = false) => (
    <Pressable
      key={key}
      accessibilityRole={role}
      accessibilityState={{ checked: on, disabled }}
      onPress={disabled ? undefined : onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 56, padding: t.space[4], borderRadius: t.radius.lg, backgroundColor: t.colors.surface, borderWidth: 2, borderColor: on ? t.colors.accent : t.colors.line, opacity: disabled ? 0.5 : 1 }}
    >
      <View style={{ flex: 1 }}>
        {typeof title === 'string' ? <Subheading>{title}</Subheading> : title}
        {line ? <Body tone="muted" style={{ marginTop: t.space[1] }}>{line}</Body> : null}
      </View>
      <View style={{ width: 24, height: 24, borderRadius: role === 'radio' ? 12 : t.radius.sm, borderWidth: 2, borderColor: on ? t.colors.accent : t.colors.outline, backgroundColor: on ? t.colors.accent : t.colors.surface, alignItems: 'center', justifyContent: 'center' }}>
        {on ? <Text style={{ color: t.colors.surface, fontSize: t.text.sm, fontWeight: t.weight.bold }}>✓</Text> : null}
      </View>
    </Pressable>
  );
  const days = (name: string, list: number[], onToggle: (d: number) => void) => (
    <View accessibilityLabel={name} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {WIZARD_DAY.map((day, i) => {
        const on = list.includes(i);
        return (
          <Pressable
            key={day}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            accessibilityLabel={day}
            onPress={() => onToggle(i)}
            style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.colors.accent : t.colors.surface, borderWidth: 1.5, borderColor: on ? t.colors.accent : t.colors.outline }}
          >
            <Text style={{ color: on ? t.colors.surface : t.colors.ink, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{day.charAt(0)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
  const field = (name: string, value: string, onChange: (s: string) => void, placeholder: string, max: number) => (
    <>
      <Micro style={{ marginTop: t.space[5], marginBottom: t.space[2] }}>{name}</Micro>
      <TextInput
        accessibilityLabel={name}
        value={value}
        onChangeText={onChange}
        maxLength={max}
        placeholder={placeholder}
        placeholderTextColor={t.colors.muted}
        style={{ color: t.colors.ink, fontSize: t.text.base, minHeight: 48, backgroundColor: t.colors.surface, borderColor: t.colors.line, borderWidth: 1, borderRadius: t.radius.md, paddingHorizontal: t.space[3] }}
      />
    </>
  );
  const infoCard = (title: string, rows: { key: string; title?: string; text: string }[]) => (
    <View style={{ marginTop: t.space[3], padding: t.space[4], borderRadius: t.radius.lg, backgroundColor: t.colors.surface, boxShadow: t.elevation.hairline }}>
      <Micro style={{ color: t.colors.slate }}>{title}</Micro>
      <View style={{ gap: t.space[2], marginTop: t.space[2] }}>
        {rows.map((r) => (
          <View key={r.key}>
            {r.title ? <Body bold>{r.title}</Body> : null}
            <Body tone={r.title ? 'muted' : 'ink'}>{(r.title ? '' : '• ') + r.text}</Body>
          </View>
        ))}
      </View>
    </View>
  );

  if (phase === 'loading' || phase === 'writing')
    return page(
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: t.space[2] }}>
        <Text style={{ color: t.colors.accent, fontSize: t.text['2xl'] }}>✦</Text>
        <Subheading>{phase === 'loading' ? 'Opening the coach' : waiting ? 'The coach is changing your program' : 'The coach is writing your program'}</Subheading>
        <Body tone="muted" style={{ textAlign: 'center' }}>
          {phase === 'loading' ? 'One moment.' : 'This can take a minute. Keep this open.'}
        </Body>
      </View>,
    );

  if (phase === 'start')
    return page(
      <>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', minHeight: 44 }}>{closeButton}</View>
        {heading('How should the coach start?')}
        {lead('Pick one. You can change any answer after.')}
        <View accessibilityRole="radiogroup" accessibilityLabel="How should the coach start?" style={{ gap: t.space[2], marginTop: t.space[5] }}>
          {card('training', 'From my training', story ? fromTrainingLine(story) : undefined, fromTraining, () => setFromTraining(true), 'radio')}
          {card('fresh', 'Start fresh', freshLine(hasGoals), !fromTraining, () => setFromTraining(false), 'radio')}
        </View>
      </>,
      <View style={{ marginTop: t.space[6] }}>
        <Button size="lg" label="Next" onPress={begin} />
      </View>,
    );

  if (phase === 'story' && story)
    return page(
      <>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
          <Button variant="quiet" size="sm" label="‹ Back" a11y="Back" onPress={() => setPhase('start')} />
          {closeButton}
        </View>
        {heading('What your training shows')}
        {lead('Counted in the app from every workout you’ve done. No coach request yet.')}
        <View style={{ marginTop: t.space[5], padding: t.space[4], gap: t.space[3], borderRadius: t.radius.lg, backgroundColor: t.colors.surface, boxShadow: t.elevation.hairline }}>
          {storyLines(story).map((l) => (
            <View key={l.label}>
              <Micro style={{ color: t.colors.slate }}>{l.label}</Micro>
              <Body>{l.text}</Body>
            </View>
          ))}
        </View>
      </>,
      <View style={{ marginTop: t.space[6] }}>
        <Button size="lg" label="Next" onPress={() => toEquipment(story)} />
      </View>,
    );

  if (phase === 'look' && waiting) {
    const changeText = changeAsk(picks, ownChange);
    const fromRows = waiting.answers.fromTraining && story ? fromTrainingRows(waiting.draft, story) : [];
    const goalRows = waiting.answers.progressGoals?.length ? goalPlaces(waiting.draft, waiting.answers.progressGoals) : [];
    return (
      <ProgramLook
        program={waiting.draft}
        from="Coach"
        draftLine="Draft · not saved yet"
        busy={busy}
        problem={problem}
        onClose={close}
        onBack={() => {
          setStep(6);
          setProblem('');
          setPhase('questions');
        }}
        onKeep={(start) => void keep(start)}
        onAsk={() => {
          setProblem('');
          setChanging(true);
        }}
        askLabel="Change something"
        onDiscard={() => void fade()}
        extra={
          <>
            {fromRows.length ? infoCard('From your training', fromRows.map((r) => ({ key: r, text: r }))) : null}
            {goalRows.length ? infoCard('Your goals', goalRows.map((r) => ({ key: r.id, title: r.name, text: r.line }))) : null}
          </>
        }
      >
        <Sheet open={changing} onClose={() => setChanging(false)} title="Change something">
          <Body tone="muted" style={{ marginTop: t.space[2] }}>
            {CHANGE_LEAD}
          </Body>
          <View style={{ marginTop: t.space[4] }}>{chips(CHANGE_PICKS.map((c) => chip(c.label, c.label, picks.includes(c.label), () => setPicks(toggle(picks, c.label)))), 'Quick picks')}</View>
          {field('Or in your own words', ownChange, setOwnChange, 'No legs on Fridays', DRAFT_LIMITS.note)}
          <Body tone="muted" style={{ marginTop: t.space[3] }}>
            {coachLeft(left)}
          </Body>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: t.space[2], marginTop: t.space[4] }}>
            <Button variant="quiet" size="sm" label="Cancel" onPress={() => setChanging(false)} />
            <Button
              size="sm"
              label="Ask the coach"
              disabled={!changeText || left === 0}
              onPress={() => {
                setChanging(false);
                void write(changeText);
              }}
            />
          </View>
        </Sheet>
      </ProgramLook>
    );
  }

  // ---- The steps
  const gem = at < 0 ? flow.length : at + 1;
  const head = (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
      {at !== 0 || training || story ? <Button variant="quiet" size="sm" label="‹ Back" a11y="Back" onPress={goBack} /> : <View style={{ width: 64 }} />}
      <View accessible accessibilityLabel={'Step ' + gem + ' of ' + flow.length} style={{ flexDirection: 'row', gap: t.space[1] }}>
        {flow.map((_, i) => (
          <View key={i} style={{ width: 10, height: 10, borderRadius: 2, transform: [{ rotate: '45deg' }], backgroundColor: i < gem ? t.colors.accent : t.colors.outline }} />
        ))}
      </View>
      {closeButton}
    </View>
  );
  const goalOn = (id: string) => a.progressGoals.some((g) => g.id === id);
  const kitHas = (x: string) => a.equipment.includes(x);
  const showHeaviest = a.equipment.some((x) => CAPPED.includes(x));
  const crossOn = (k: CrossKind) => a.cross.find((c) => c.what === k);
  const setCross = (k: CrossKind, patch: Partial<CrossTraining>) => set({ cross: a.cross.map((c) => (c.what === k ? { ...c, ...patch } : c)) });
  const ownList = a.easyOn.filter((x) => !(EASY_ON as readonly string[]).includes(x));

  const steps: Record<number, ReactNode> = {
    1: (
      <>
        {heading('What’s it for?')}
        {lead('Pick up to two.')}
        <View accessibilityLabel="What it’s for" style={{ gap: t.space[2], marginTop: t.space[5] }}>
          {GOALS.map((g) => card(g, GOAL_TEXT[g][0], GOAL_TEXT[g][1], a.goals.includes(g), () => set({ goals: toggle(a.goals, g) }), 'checkbox', !a.goals.includes(g) && a.goals.length >= 2))}
        </View>
        {label('How long have you trained?')}
        {chips(EXPERIENCE_OPTIONS.map((o) => chip(o.value, o.label, a.experience === o.value, () => set({ experience: o.value }), 'radio')), 'How long have you trained?', true)}
      </>
    ),
    [GOALS_STEP]: (
      <>
        {heading('Which goals should it include?')}
        {lead('From your Readiness card on Progress. Untick any to leave out.')}
        <View accessibilityLabel="Goals to include" style={{ gap: t.space[2], marginTop: t.space[5] }}>
          {choices.map((c) =>
            card(
              c.goal.id,
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2] }}>
                <Subheading>{c.title}</Subheading>
                <View style={{ paddingHorizontal: t.space[2], paddingVertical: 2, borderRadius: t.radius.full, backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.line }}>
                  <Text style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{c.pillText}</Text>
                </View>
              </View>,
              c.line,
              goalOn(c.goal.id),
              () => set({ progressGoals: choices.filter((x) => (x.goal.id === c.goal.id ? !goalOn(c.goal.id) : goalOn(x.goal.id))).map((x) => x.goal) }),
              'checkbox',
            ),
          )}
        </View>
      </>
    ),
    2: (
      <>
        {heading('When does training fit?')}
        {lead('Filled in from your profile. Change anything.')}
        {label('Training days')}
        {days('Training days', a.days, (d) => set({ days: toggle(a.days, d).sort((x, y) => x - y) }))}
        {label('About how long')}
        {chips(MINUTES.map((m) => chip(String(m), m + ' min', a.minutes === m, () => set({ minutes: m }), 'radio')), 'About how long', true)}
        {label('How many weeks')}
        {chips(WEEKS.map((w) => chip(String(w), w + ' weeks', a.weeks === w, () => set({ weeks: w }), 'radio')), 'How many weeks', true)}
        {lead('Longer programs come in blocks, with weights climbing week by week.')}
      </>
    ),
    3: (
      <>
        {heading('What do you have on hand?')}
        {lead('The coach only picks exercises you can do with these.')}
        <View style={{ marginTop: t.space[5] }}>
          {chips(
            <>
              {chip('none', 'Just me (bodyweight only)', !a.equipment.length, () => set({ equipment: [], heaviestLb: null }))}
              {chip('all', 'A full gym', a.equipment.length === EQUIPMENT.length, () => set({ equipment: [...EQUIPMENT] }))}
            </>,
            'Quick picks',
          )}
        </View>
        <View style={{ marginTop: t.space[5], padding: t.space[4], borderRadius: t.radius.lg, backgroundColor: t.colors.surface, boxShadow: t.elevation.hairline }}>
          <Subheading>From a photo</Subheading>
          <Body tone="muted" style={{ marginTop: t.space[1] }}>
            Snap a machine, rack or weights and the coach adds it. Uses 1 coach request.
          </Body>
          {photo ? <Image source={{ uri: photo }} accessibilityLabel="Your photo of the equipment" style={{ width: '100%', height: 160, borderRadius: t.radius.md, marginTop: t.space[3] }} resizeMode="cover" /> : null}
          {scanning ? <Body tone="slate" style={{ marginTop: t.space[2] }}>Looking at your photo…</Body> : photoNote ? <Body style={{ marginTop: t.space[2] }}>{photoNote}</Body> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2], marginTop: t.space[3] }}>
            <Button variant="outline" size="sm" label="Take photo" onPress={() => void scan('camera')} disabled={scanning} />
            <Button variant="outline" size="sm" label="Choose from photos" onPress={() => void scan('library')} disabled={scanning} />
          </View>
        </View>
        {EQUIPMENT_GROUPS.map((g) => (
          <View key={g.label}>
            {label(g.label)}
            {chips(g.items.map((x) => chip(x, x, kitHas(x), () => set({ equipment: EQUIPMENT.filter((e) => (e === x ? !kitHas(x) : kitHas(e))) }))), g.label)}
          </View>
        ))}
        {showHeaviest ? (
          <>
            {label('Heaviest dumbbell (optional)')}
            <StepperRow
              label="Heaviest"
              unit="lb"
              value={a.heaviestLb != null ? String(a.heaviestLb) : ''}
              onChange={(s) => set({ heaviestLb: /^\d{1,3}$/.test(s) && Number(s) > 0 ? Math.min(300, Number(s)) : null })}
              onLess={() => set({ heaviestLb: a.heaviestLb != null && a.heaviestLb > 5 ? a.heaviestLb - 5 : null })}
              onMore={() => set({ heaviestLb: Math.min(300, (a.heaviestLb ?? 20) + 5) })}
              lessAria="5 lb lighter"
              moreAria="5 lb heavier"
            />
          </>
        ) : null}
      </>
    ),
    4: (
      <>
        {heading('Do you train anything else?')}
        {lead('The coach plans around it: no grip or back work the day before climbing, no heavy legs before a hard run or ride.')}
        {label('Pick all that fit')}
        {chips(
          CROSS.map((k) =>
            chip(k, CROSS_TEXT[k], !!crossOn(k), () => set({ cross: crossOn(k) ? a.cross.filter((c) => c.what !== k) : [...a.cross, { what: k, days: [], hard: false, onCalendar: false, ...(k === 'sport' ? { sport: '' } : {}) }] })),
          ),
          'What else you train',
        )}
        {!a.cross.length ? lead('Nothing else? Just tap Next.') : null}
        {a.cross.map((c) => (
          <View key={c.what} style={{ marginTop: t.space[4], padding: t.space[4], borderRadius: t.radius.lg, backgroundColor: t.colors.surface, boxShadow: t.elevation.hairline }}>
            <Subheading>{crossName(c)}</Subheading>
            {c.what === 'sport' ? field('Which sport', c.sport ?? '', (s) => setCross('sport', { sport: s }), 'Soccer, tennis…', DRAFT_LIMITS.ownWords) : null}
            {label('Which days')}
            {days('Days for ' + CROSS_TEXT[c.what], c.days, (d) => setCross(c.what, { days: toggle(c.days, d).sort((x, y) => x - y) }))}
            {label('How hard')}
            {chips(
              <>
                {chip('easy', 'Easy', !c.hard, () => setCross(c.what, { hard: false }), 'radio')}
                {chip('hard', 'Hard', c.hard, () => setCross(c.what, { hard: true }), 'radio')}
              </>,
              'How hard is ' + CROSS_TEXT[c.what],
              true,
            )}
            <View style={{ marginTop: t.space[4] }}>{card('cal', 'Put it on the calendar with the program', undefined, c.onCalendar, () => setCross(c.what, { onCalendar: !c.onCalendar }), 'checkbox')}</View>
          </View>
        ))}
      </>
    ),
    5: (
      <>
        {heading('Warm-ups and stretching')}
        {label('A warm-up before each workout?')}
        {chips(
          <>
            {chip('yes', 'Yes, 5–10 min', a.warmup, () => set({ warmup: true }), 'radio')}
            {chip('no', 'No', !a.warmup, () => set({ warmup: false }), 'radio')}
          </>,
          'A warm-up before each workout?',
          true,
        )}
        {label('Stretching')}
        <View accessibilityRole="radiogroup" accessibilityLabel="Stretching" style={{ gap: t.space[2] }}>
          {(['none', 'after', 'own_days'] as Stretching[]).map((s) => card(s, STRETCH_TEXT[s][0], STRETCH_TEXT[s][1] || undefined, a.stretching === s, () => set({ stretching: s }), 'radio'))}
        </View>
        {label('Go easy on (optional)')}
        {chips([...EASY_ON, ...ownList].map((x) => chip(x, x, a.easyOn.includes(x), () => set({ easyOn: toggle(a.easyOn, x) }))), 'Go easy on')}
        {ownList.length < DRAFT_LIMITS.own ? (
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: t.space[2] }}>
            <View style={{ flex: 1 }}>{field('Something else', ownEasy, setOwnEasy, 'Not ready for pull-ups', DRAFT_LIMITS.ownWords)}</View>
            <Button
              variant="outline"
              size="sm"
              label="Add"
              disabled={!ownEasy.trim()}
              onPress={() => {
                const s = ownEasy.trim();
                if (s && !a.easyOn.includes(s)) set({ easyOn: [...a.easyOn, s] });
                setOwnEasy('');
              }}
            />
          </View>
        ) : null}
      </>
    ),
    6: (
      <>
        {heading(training ? 'Ready to recommend one?' : 'Ready to write it?')}
        {lead(training ? 'Filled in from your training. Tap one to change it.' : 'Check your answers. Tap one to change it.')}
        <View style={{ gap: t.space[2], marginTop: t.space[5] }}>
          {summaryRows(a, hasGoals).map(([title, text, to]) => (
            <ListRow key={title} eyebrow={title} title={text} meta="" onPress={() => setStep(to)} />
          ))}
        </View>
        {field('Anything else to tell the coach? (optional)', a.note, (s) => set({ note: s }), 'Keep Leg Extension and dead hangs', DRAFT_LIMITS.note)}
      </>
    ),
  };

  return page(
    <>
      {head}
      <View style={{ marginTop: t.space[5] }}>{steps[step]}</View>
    </>,
    step !== 6 ? (
      <View style={{ marginTop: t.space[6] }}>
        <Button size="lg" label="Next" onPress={() => setStep(at < 0 ? 6 : flow[at + 1] ?? 6)} disabled={!stepCanNext(step, a)} />
      </View>
    ) : (
      <View style={{ marginTop: t.space[6] }}>
        <Button size="lg" label={training ? 'Recommend my program' : 'Write my program'} onPress={() => void write()} disabled={left === 0} />
        <Body tone="muted" style={{ textAlign: 'center', marginTop: t.space[2] }}>
          {coachLeft(left)}
        </Body>
      </View>
    ),
  );
}
