'use client';
// New program (docs/specs/coach.md, "Where you find it" and "The program wizard"): "How do you want to build it?",
// then, with the coach, the six steps, the coach writing it, and the look-over. The wizard keeps its own answers;
// the draft is kept on the server (/api/coach/program) until it's kept or let fade, so closing the app doesn't lose it.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@moonshot/design-system/buttons';
import { Callout } from '@moonshot/design-system/callout';
import { Card } from '@moonshot/design-system/card';
import { Checkbox } from '@moonshot/design-system/checkbox';
import { Chip, ChipGroup, ChoiceChips } from '@moonshot/design-system/chip';
import { ChoiceCard, ChoiceGroup } from '@moonshot/design-system/choice-card';
import { Dialog } from '@moonshot/design-system/dialog';
import { DisclosureRow } from '@moonshot/design-system/disclosure';
import { Bike, Check, ChevronLeft, Close, Dumbbell, LotusFlower, Lunge, Pencil, Runner, Sparkle } from '@moonshot/design-system/icons';
import { IconTile } from '@moonshot/design-system/icon-tile';
import { ListRow } from '@moonshot/design-system/list-row';
import { PhotoPicker } from '@moonshot/design-system/photo-picker';
import { StatusScreen } from '@moonshot/design-system/status-screen';
import { StepGems } from '@moonshot/design-system/status-dot';
import { Stepper } from '@moonshot/design-system/stepper';
import { TextField } from '@moonshot/design-system/text-field';
import { Text } from '@moonshot/design-system/typography';
import { WeekStrip } from '@moonshot/design-system/week-strip';
import { WeekdayToggles } from '@moonshot/design-system/weekday-toggles';
import { EQUIPMENT, EQUIPMENT_GROUPS } from '@moonshot/core/equipmentList';
import {
  CHANGE_PICKS,
  CROSS,
  DRAFT_LIMITS,
  EASY_ON,
  GOALS,
  MINUTES,
  WEEKS,
  changeAsk,
  cleanAnswers,
  crossName,
  type CrossKind,
  type CrossTraining,
  type DraftWorkout,
  type Experience,
  type Goal,
  type ProgramAnswers,
  type ProgramDraft,
  type Stretching,
} from '@moonshot/core/programDraft';
import { draftExercises, draftShape } from '@/frontend/shared/programFromDraft';
import { isoOf } from '@moonshot/core/helpers';
import { usePhotoScan } from '@/frontend/shared/usePhotoScan';
import { answersFromStory, fromYourTraining, storyLines, type TrainingStory } from '@moonshot/core/trainingStory';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { goalChoices, goalPlaces } from '@/frontend/features/programs/programGoals';

type B = PlannerVals['programBuild'];
export type Waiting = { id: string; answers: ProgramAnswers; draft: ProgramDraft; createdAt: string };
type Reply = { state: string; left?: number; waiting?: Waiting | null; lastAnswers?: ProgramAnswers | null };

/** The goals step's id (rule 45), between step 1 and step 2 when there are goals on Progress. */
const GOALS_STEP = 10;
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const GOAL_TEXT: Record<Goal, [string, string]> = {
  strength: ['Get stronger', 'Heavier weights, fewer reps'],
  muscle: ['Build muscle', 'More sets, moderate weight'],
  mobility: ['Splits and mobility', 'Flexibility work most days'],
  fitness: ['Feel fitter overall', 'A bit of everything'],
};
const EXPERIENCE_OPTIONS: { value: Experience; label: string }[] = [
  { value: 'new', label: 'New to it' },
  { value: 'months', label: 'A few months' },
  { value: 'years', label: 'Over a year' },
];
const CROSS_TEXT: Record<CrossKind, string> = { climbing: 'Climbing', running: 'Running', cycling: 'Cycling', swimming: 'Swimming', yoga: 'Yoga', sport: 'A sport' };
const STRETCH_TEXT: Record<Stretching, [string, string]> = {
  none: ['None', ''],
  after: ['A cool-down after each workout', 'About 10 minutes, on the muscles you just worked'],
  own_days: ['Days of their own', 'Longer sessions, like a splits workout'],
};
// Free weights the heaviest dumbbell applies to.
const CAPPED = ['Dumbbells', 'Kettlebell'];

const PROBLEMS: Record<string, string> = {
  limit: 'No coach requests left today. Try again tomorrow, or build it yourself.',
  off: 'The coach is off for your account, so it can’t write programs. You can build one yourself.',
  not_configured: 'The coach isn’t set up, so it can’t write programs. You can build one yourself.',
  not_ready: 'The coach isn’t set up yet, so it can’t write programs. You can build one yourself.',
  refused: 'The coach couldn’t help with this one. Try changing an answer.',
  busy: 'The coach is busy right now. Try again in a minute.',
  signed_out: 'You’ve been signed out. Sign in again to build a program.',
};
const TRY_AGAIN = 'That didn’t go through. Try again in a moment.';

const left1 = (n: number | null) =>
  n == null ? '' : n === 0 ? 'No coach requests left today' : 'Uses 1 coach request · ' + n + ' left today';

/** Where the wizard starts: the last answers given, else what Customize your experience knows. */
function startingAnswers(last: ProgramAnswers | null | undefined, profile: B['profile']): ProgramAnswers {
  if (last) return cleanAnswers(last);
  return cleanAnswers({
    days: profile?.days,
    minutes: profile?.minutes,
    equipment: profile?.equipment ?? EQUIPMENT,
    goals: profile?.trains?.includes('stretch') ? ['strength', 'mobility'] : ['strength'],
    warmup: true,
    stretching: 'after',
  });
}

export function ProgramBuild({ v }: { v: PlannerVals }) {
  const b = v.programBuild;
  return (
    <>
      <Dialog
        open={b.choosing}
        onClose={b.close}
        title="How do you want to build it?"
        variant="sheet"
        actions={
          <Button tone="neutral" variant="ghost" size="md" onClick={b.close}>
            Cancel
          </Button>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
          <ListRow
            icon={<IconTile as="span" size="md"><Sparkle size={20} color="var(--color-accent-deep)" /></IconTile>}
            title="Build with the coach"
            meta="Answer a few questions. The coach writes it, you look it over."
            onClick={b.withCoach}
          />
          <ListRow
            icon={<IconTile as="span" size="md"><Pencil size={18} color="var(--color-slate)" /></IconTile>}
            title="Build it yourself"
            meta="Start empty and pick the workouts for each day."
            onClick={b.yourself}
            disabled={b.busy}
          />
        </div>
      </Dialog>
      {b.wizard ? <Wizard b={b} v={v} /> : null}
    </>
  );
}

function Wizard({ b, v }: { b: B; v: PlannerVals }) {
  const top = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<'loading' | 'start' | 'story' | 'questions' | 'writing' | 'look'>('loading');
  // From my training (rules 36 to 40): the start choice, then the training, equipment and the summary only.
  const [fromTraining, setFromTraining] = useState(true);
  const [step, setStep] = useState(1);
  const [a, setA] = useState<ProgramAnswers>(() => startingAnswers(null, b.profile));
  const [left, setLeft] = useState<number | null>(null);
  const [waiting, setWaiting] = useState<Waiting | null>(null);
  const [problem, setProblem] = useState('');
  const [ownEasy, setOwnEasy] = useState('');
  // Change something (rule 33): the sheet, its quick picks and own words.
  const [changing, setChanging] = useState(false);
  const [picks, setPicks] = useState<string[]>([]);
  const [ownChange, setOwnChange] = useState('');
  // From a photo on the equipment step (rule 24): what the last photo added.
  const [photoAdded, setPhotoAdded] = useState('');
  const scanner = usePhotoScan((scan) => {
    const found = scan.equipment.filter((x) => EQUIPMENT.includes(x));
    setA((old) => ({ ...old, equipment: EQUIPMENT.filter((e) => old.equipment.includes(e) || found.includes(e)) }));
    setPhotoAdded(found.length ? 'Added ' + found.join(' and ') + '.' : 'Nothing new to add from that photo.');
  }, 'pick it from the list');

  const hasTraining = !!b.training;
  // Goals from Progress (rule 45): read with the checks, all ticked to start. With none, or unreadable, no step.
  const choices = goalChoices(v.checks ?? []);
  const choiceKey = choices.map((c) => c.goal.id).join(',');
  const hasGoals = choices.length > 0;
  useEffect(() => {
    if (!v.checksLoaded) void v.loadChecks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    let live = true;
    fetch('/api/coach/program', { cache: 'no-store' })
      .then((r) => r.json() as Promise<Reply>)
      .then((r) => {
        if (!live) return;
        if (typeof r.left === 'number') setLeft(r.left);
        setA(startingAnswers(r.waiting?.answers ?? r.lastAnswers, b.profile));
        if (r.state === 'ok' && r.waiting) {
          setWaiting(r.waiting);
          setPhase('look');
        } else {
          if (r.state !== 'ok') setProblem(PROBLEMS[r.state] ?? '');
          setPhase(hasTraining ? 'start' : 'questions');
        }
      })
      .catch(() => live && setPhase(hasTraining ? 'start' : 'questions'));
    return () => {
      live = false;
    };
  }, [b.profile, hasTraining]);

  useEffect(() => {
    setA((old) => ({ ...old, progressGoals: choices.map((c) => c.goal) }));
    // Ticked again whenever the list changes or the last answers are put back; the goals themselves come from Progress.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choiceKey, phase === 'loading']);

  // Each step and screen starts at its top, with its heading read out.
  useEffect(() => {
    top.current?.parentElement?.scrollTo(0, 0);
    document.getElementById('build-title')?.focus();
  }, [step, phase]);

  const set = (patch: Partial<ProgramAnswers>) => setA((old) => ({ ...old, ...patch }));
  const training = phase !== 'start' && fromTraining && !!b.training;
  const begin = () => {
    if (fromTraining && b.training) return setPhase('story');
    setA((old) => ({ ...old, fromTraining: '' }));
    setStep(1);
    setPhase('questions');
  };
  // After the training: always ask what's there now (rule 38), starting from what they've used.
  const toEquipment = (story: TrainingStory) => {
    setA((old) => answersFromStory(story, old, b.profile?.equipment ?? []));
    setStep(hasGoals ? GOALS_STEP : 3);
    setPhase('questions');
  };
  const toggle = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

  // Writing from the answers, or changing the waiting draft; a change that fails goes back to the look-over.
  const write = useCallback(async (ask?: string) => {
    const back = ask && waiting ? 'look' : 'questions';
    setPhase('writing');
    setProblem('');
    try {
      const res = await fetch('/api/coach/program', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ask && waiting ? { change: { id: waiting.id, ask }, today: isoOf(new Date()) } : { answers: a, today: isoOf(new Date()) }),
      });
      const r = (await res.json()) as Reply;
      if (typeof r.left === 'number') setLeft(r.left);
      if (r.state === 'ok' && r.waiting) {
        setWaiting(r.waiting);
        setPicks([]);
        setOwnChange('');
        return setPhase('look');
      }
      setProblem(PROBLEMS[r.state] ?? TRY_AGAIN);
    } catch {
      setProblem(TRY_AGAIN);
    }
    setPhase(back);
  }, [a, waiting]);
  const changeText = changeAsk(picks, ownChange);
  const askChange = () => {
    setChanging(false);
    write(changeText);
  };

  const close = (id: string, status: 'saved' | 'faded') =>
    fetch('/api/coach/program', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, status }) }).catch(() => undefined);

  const keep = async (start: boolean) => {
    if (!waiting) return;
    const saved = await b.keep(waiting.draft, start);
    if (saved) await close(waiting.id, 'saved');
  };
  const fade = async () => {
    if (waiting) await close(waiting.id, 'faded');
    b.close();
  };

  const page = (body: ReactNode, foot?: ReactNode) => (
    <Dialog open variant="fullscreen" closeButton={false} labelledBy="build-title" onClose={b.close}>
      <div ref={top} style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', padding: 'var(--space-5) var(--space-5) var(--space-7)', maxWidth: 'var(--layout-form-max)', margin: '0 auto' }}>
        <div style={{ flex: 1 }}>{body}</div>
        {foot}
      </div>
    </Dialog>
  );
  const heading = (text: string) => (
    <Text variant="title" as="h1" id="build-title" tabIndex={-1} style={{ margin: 'var(--space-2) 0 0', outline: 'none' }}>
      {text}
    </Text>
  );
  const lead = (text: string) => (
    <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-2) 0 0' }}>
      {text}
    </Text>
  );
  const label = (text: string) => (
    <Text variant="micro" tone="slate" as="div" style={{ marginTop: 'var(--space-6)', marginBottom: 'var(--space-3)' }}>
      {text}
    </Text>
  );
  const closeButton = (
    <Button tone="neutral" variant="ghost" size="sm" onClick={b.close} aria-label="Close" style={{ marginRight: -10 }}>
      <Close color="var(--color-muted)" size={18} />
    </Button>
  );

  if (phase === 'loading') return page(<StatusScreen inline kind="loading" title="Opening the coach" note="One moment." />);
  if (phase === 'writing')
    return page(
      <StatusScreen inline kind="loading" title={waiting ? 'The coach is changing your program' : 'The coach is writing your program'} note="This can take a minute. Keep this open." />,
    );
  if (phase === 'start')
    return page(
      <>
        <div style={{ display: 'flex', justifyContent: 'flex-end', minHeight: 44 }}>{closeButton}</div>
        {heading('How should the coach start?')}
        {lead('Pick one. You can change any answer after.')}
        <ChoiceGroup label="How should the coach start?">
          <ChoiceCard
            name="start"
            value="training"
            surface="page"
            checked={fromTraining}
            onChange={() => setFromTraining(true)}
            title="From my training"
            description={b.training ? 'The coach looks at all ' + b.training.done + ' workouts you’ve done' + (b.training.since ? ' since ' + MONTH[+b.training.since.slice(5, 7) - 1] : '') + ' and recommends a program.' : undefined}
          />
          <ChoiceCard name="start" value="fresh" surface="page" checked={!fromTraining} onChange={() => setFromTraining(false)} title="Start fresh" description={hasGoals ? 'Answer seven questions.' : 'Answer six questions.'} />
        </ChoiceGroup>
        {problem ? (
          <Callout tone="warning" role="alert" style={{ marginTop: 'var(--space-5)' }}>
            {problem}
          </Callout>
        ) : null}
      </>,
      <Button tone="primary" size="lg" fullWidth glow onClick={begin} style={{ marginTop: 'var(--space-6)' }}>
        Next
      </Button>,
    );
  if (phase === 'story' && b.training) {
    const story = b.training;
    return page(
      <>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
          <Button tone="neutral" variant="ghost" size="sm" onClick={() => setPhase('start')} style={{ marginLeft: -10 }}>
            <ChevronLeft color="var(--color-muted)" size={16} />
            Back
          </Button>
          {closeButton}
        </div>
        {heading('What your training shows')}
        {lead('Counted in the app from every workout you’ve done. No coach request yet.')}
        <Card style={{ marginTop: 'var(--space-5)' }}>
          <dl style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            {storyLines(story).map((l) => (
              <div key={l.label}>
                <Text variant="micro" tone="slate" as="dt">
                  {l.label}
                </Text>
                <Text variant="body" as="dd" style={{ margin: 0 }}>
                  {l.text}
                </Text>
              </div>
            ))}
          </dl>
        </Card>
      </>,
      <Button tone="primary" size="lg" fullWidth glow onClick={() => toEquipment(story)} style={{ marginTop: 'var(--space-6)' }}>
        Next
      </Button>,
    );
  }
  if (phase === 'look' && waiting) return page(
    <>
      <LookOver w={waiting} training={waiting.answers.fromTraining ? b.training : null} onBack={() => (setStep(6), setProblem(''), setPhase('questions'))} />
      {problem ? (
        <Callout tone="warning" role="alert" style={{ marginTop: 'var(--space-5)' }}>
          {problem}
        </Callout>
      ) : null}
      <Dialog
        open={changing}
        onClose={() => setChanging(false)}
        title="Change something"
        variant="sheet"
        actions={
          <>
            <Button tone="neutral" variant="ghost" size="md" onClick={() => setChanging(false)}>
              Cancel
            </Button>
            <Button tone="primary" size="md" onClick={askChange} disabled={!changeText || left === 0}>
              Ask the coach
            </Button>
          </>
        }
      >
        <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-2) 0 0' }}>
          The coach changes only what you ask and keeps the rest. Small changes, like a weight or one exercise, you can make in Edit after saving.
        </Text>
        <ChipGroup label="Quick picks" style={{ marginTop: 'var(--space-4)' }}>
          {CHANGE_PICKS.map((c) => (
            <Chip key={c.label} tone="choice" size="md" selected={picks.includes(c.label)} aria-pressed={picks.includes(c.label)} onClick={() => setPicks(toggle(picks, c.label))} icon={picks.includes(c.label) ? <Check strokeWidth={3} size={13} /> : undefined}>
              {c.label}
            </Chip>
          ))}
        </ChipGroup>
        <div style={{ marginTop: 'var(--space-4)' }}>
          <TextField label="Or in your own words" value={ownChange} maxLength={DRAFT_LIMITS.note} placeholder="No legs on Fridays" onChange={(e) => setOwnChange(e.target.value)} />
        </div>
        <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-3) 0 0' }}>
          {left1(left)}
        </Text>
      </Dialog>
    </>, (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', marginTop: 'var(--space-6)' }}>
      <Button tone="primary" size="lg" fullWidth onClick={() => keep(true)} disabled={b.busy}>
        Start program
      </Button>
      <Button tone="secondary" size="md" fullWidth onClick={() => keep(false)} disabled={b.busy}>
        Save for later
      </Button>
      <Button tone="secondary" size="md" fullWidth onClick={() => (setProblem(''), setChanging(true))} disabled={b.busy}>
        Change something
      </Button>
      <Button tone="neutral" variant="ghost" size="md" fullWidth onClick={fade} disabled={b.busy}>
        Don’t keep it
      </Button>
    </div>
  ));

  // ---- The six steps, with the goals step after step 1 when there are goals (rule 45). From my training asks only the
  // goals, equipment and the summary; a step opened from the summary that isn't in that flow goes back to the summary.
  const flow = training ? [...(hasGoals ? [GOALS_STEP] : []), 3, 6] : [1, ...(hasGoals ? [GOALS_STEP] : []), 2, 3, 4, 5, 6];
  const at = flow.indexOf(step);
  const goNext = () => setStep(at < 0 ? 6 : flow[at + 1] ?? 6);
  const goBack = () => (at > 0 ? setStep(flow[at - 1]) : at < 0 ? setStep(6) : training ? setPhase('story') : setPhase('start'));
  const canNext = step === 1 ? a.goals.length > 0 : step === 2 ? a.days.length > 0 : step === 4 ? a.cross.every((c) => c.days.length > 0) : true;
  const gem = at < 0 ? flow.length : at + 1;
  const head = (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
      {at !== 0 || training || b.training ? (
        <Button tone="neutral" variant="ghost" size="sm" onClick={goBack} style={{ marginLeft: -10 }}>
          <ChevronLeft color="var(--color-muted)" size={16} />
          Back
        </Button>
      ) : (
        <span style={{ width: 64 }} />
      )}
      <StepGems step={gem} steps={flow.length} label={'Step ' + gem + ' of ' + flow.length} />
      {closeButton}
    </div>
  );
  const next = (
    <Button tone="primary" size="lg" fullWidth glow onClick={goNext} disabled={!canNext} style={{ marginTop: 'var(--space-6)' }}>
      Next
    </Button>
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
        <ChoiceGroup multiple label="What it’s for">
          {GOALS.map((g) => (
            <ChoiceCard
              multiple
              key={g}
              surface="page"
              checked={a.goals.includes(g)}
              disabled={!a.goals.includes(g) && a.goals.length >= 2}
              onChange={() => set({ goals: toggle(a.goals, g) })}
              title={GOAL_TEXT[g][0]}
              description={GOAL_TEXT[g][1]}
            />
          ))}
        </ChoiceGroup>
        {label('How long have you trained?')}
        <ChoiceChips label="How long have you trained?" surface="page" options={EXPERIENCE_OPTIONS} value={a.experience} onChange={(x) => set({ experience: x })} />
      </>
    ),
    [GOALS_STEP]: (
      <>
        {heading('Which goals should it include?')}
        {lead('From your Readiness card on Progress. Untick any to leave out.')}
        <ChoiceGroup multiple label="Goals to include">
          {choices.map((c) => (
            <ChoiceCard
              multiple
              key={c.goal.id}
              surface="page"
              checked={goalOn(c.goal.id)}
              onChange={(on) => set({ progressGoals: choices.filter((x) => (x.goal.id === c.goal.id ? on : goalOn(x.goal.id))).map((x) => x.goal) })}
              title={
                <>
                  {c.title}{' '}
                  {/* White, so it reads on the ticked card's tint as well as on white. */}
                  <Chip tone="info" size="xs" style={{ marginLeft: 'var(--space-1)', verticalAlign: 'middle' }}>
                    {c.pillText}
                  </Chip>
                </>
              }
              description={c.line}
            />
          ))}
        </ChoiceGroup>
      </>
    ),
    2: (
      <>
        {heading('When does training fit?')}
        {lead('Filled in from your profile. Change anything.')}
        {label('Training days')}
        <WeekdayToggles label="Training days" days={a.days} onToggle={(d) => set({ days: toggle(a.days, d).sort((x, y) => x - y) })} />
        {label('About how long')}
        <ChoiceChips
          label="About how long"
          surface="page"
          options={MINUTES.map((m) => ({ value: String(m), label: m + ' min' }))}
          value={String(a.minutes)}
          onChange={(x) => set({ minutes: Number(x) })}
        />
        {label('How many weeks')}
        <ChoiceChips
          label="How many weeks"
          surface="page"
          options={WEEKS.map((w) => ({ value: String(w), label: w + ' weeks' }))}
          value={String(a.weeks)}
          onChange={(x) => set({ weeks: Number(x) })}
        />
        {lead('Longer programs come in blocks, with weights climbing week by week.')}
      </>
    ),
    3: (
      <>
        {heading('What do you have on hand?')}
        {lead('The coach only picks exercises you can do with these.')}
        <ChipGroup label="Quick picks" style={{ marginTop: 'var(--space-5)' }}>
          <Chip tone="choice" size="md" surface="page" selected={!a.equipment.length} aria-pressed={!a.equipment.length} onClick={() => set({ equipment: [], heaviestLb: null })}>
            Just me (bodyweight only)
          </Chip>
          <Chip tone="choice" size="md" surface="page" selected={a.equipment.length === EQUIPMENT.length} aria-pressed={a.equipment.length === EQUIPMENT.length} onClick={() => set({ equipment: [...EQUIPMENT] })}>
            A full gym
          </Chip>
        </ChipGroup>
        <div style={{ marginTop: 'var(--space-5)' }}>
          <PhotoPicker
            title="From a photo"
            description="Snap a machine, rack or weights and the coach adds it. Uses 1 coach request."
            photo={scanner.photo ?? undefined}
            photoAlt="Your photo of the equipment"
            onPick={(file) => (setPhotoAdded(''), scanner.read(file, null))}
            onRemove={scanner.photo ? () => (scanner.reset(), setPhotoAdded('')) : undefined}
            disabled={scanner.busy || !scanner.online}
            note={scanner.online ? null : 'Needs a connection. You can still pick from the list below.'}
          >
            {scanner.busy ? (
              <Text variant="body" tone="slate" as="p" style={{ margin: 0 }} role="status">
                Looking at your photo…
              </Text>
            ) : photoAdded ? (
              <Text variant="body" as="p" style={{ margin: 0 }} role="status">
                {photoAdded}
              </Text>
            ) : null}
          </PhotoPicker>
          {scanner.problem ? (
            <Callout tone="warning" role="status" style={{ marginTop: 'var(--space-3)' }}>
              {scanner.problem}
            </Callout>
          ) : null}
        </div>
        {EQUIPMENT_GROUPS.map((g) => (
          <div key={g.label}>
            {label(g.label)}
            <ChipGroup label={g.label}>
              {g.items.map((x) => (
                <Chip key={x} tone="choice" size="md" surface="page" selected={kitHas(x)} aria-pressed={kitHas(x)} onClick={() => set({ equipment: EQUIPMENT.filter((e) => (e === x ? !kitHas(x) : kitHas(e))) })} icon={kitHas(x) ? <Check strokeWidth={3} size={13} /> : undefined}>
                  {x}
                </Chip>
              ))}
            </ChipGroup>
          </div>
        ))}
        {showHeaviest ? (
          <>
            {label('Heaviest dumbbell (optional)')}
            <Stepper
              value={a.heaviestLb != null ? String(a.heaviestLb) : ''}
              onChange={(t) => set({ heaviestLb: /^\d{1,3}$/.test(t) && Number(t) > 0 ? Math.min(300, Number(t)) : null })}
              onLess={() => set({ heaviestLb: a.heaviestLb != null && a.heaviestLb > 5 ? a.heaviestLb - 5 : null })}
              onMore={() => set({ heaviestLb: Math.min(300, (a.heaviestLb ?? 20) + 5) })}
              label="Heaviest dumbbell in pounds"
              lessLabel="5 lb lighter"
              moreLabel="5 lb heavier"
              unit="lb"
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
        <ChipGroup label="What else you train">
          {CROSS.map((k) => (
            <Chip
              key={k}
              tone="choice"
              size="md"
              surface="page"
              selected={!!crossOn(k)}
              aria-pressed={!!crossOn(k)}
              icon={crossOn(k) ? <Check strokeWidth={3} size={13} /> : undefined}
              onClick={() => set({ cross: crossOn(k) ? a.cross.filter((c) => c.what !== k) : [...a.cross, { what: k, days: [], hard: false, onCalendar: false, ...(k === 'sport' ? { sport: '' } : {}) }] })}
            >
              {CROSS_TEXT[k]}
            </Chip>
          ))}
        </ChipGroup>
        {!a.cross.length ? lead('Nothing else? Just tap Next.') : null}
        {a.cross.map((c) => (
          <Card key={c.what} style={{ marginTop: 'var(--space-4)' }}>
            <Text variant="subheading" as="h2" style={{ margin: 0 }}>
              {crossName(c)}
            </Text>
            {c.what === 'sport' ? (
              <div style={{ marginTop: 'var(--space-3)' }}>
                <TextField label="Which sport" value={c.sport ?? ''} maxLength={DRAFT_LIMITS.ownWords} placeholder="Soccer, tennis…" onChange={(e) => setCross('sport', { sport: e.target.value })} />
              </div>
            ) : null}
            {label('Which days')}
            <WeekdayToggles label={'Days for ' + CROSS_TEXT[c.what]} days={c.days} onToggle={(d) => setCross(c.what, { days: toggle(c.days, d).sort((x, y) => x - y) })} />
            {label('How hard')}
            <ChoiceChips label={'How hard is ' + CROSS_TEXT[c.what]} options={[{ value: 'easy', label: 'Easy' }, { value: 'hard', label: 'Hard' }]} value={c.hard ? 'hard' : 'easy'} onChange={(x) => setCross(c.what, { hard: x === 'hard' })} />
            <div style={{ marginTop: 'var(--space-4)' }}>
              <Checkbox checked={c.onCalendar} onChange={(on) => setCross(c.what, { onCalendar: on })}>
                Put it on the calendar with the program
              </Checkbox>
            </div>
          </Card>
        ))}
      </>
    ),
    5: (
      <>
        {heading('Warm-ups and stretching')}
        {label('A warm-up before each workout?')}
        <ChoiceChips label="A warm-up before each workout?" surface="page" options={[{ value: 'yes', label: 'Yes, 5–10 min' }, { value: 'no', label: 'No' }]} value={a.warmup ? 'yes' : 'no'} onChange={(x) => set({ warmup: x === 'yes' })} />
        {label('Stretching')}
        <ChoiceGroup label="Stretching">
          {(['none', 'after', 'own_days'] as Stretching[]).map((s) => (
            <ChoiceCard key={s} name="stretching" value={s} surface="page" checked={a.stretching === s} onChange={() => set({ stretching: s })} title={STRETCH_TEXT[s][0]} description={STRETCH_TEXT[s][1] || undefined} />
          ))}
        </ChoiceGroup>
        {label('Go easy on (optional)')}
        <ChipGroup label="Go easy on">
          {[...EASY_ON, ...ownList].map((x) => (
            <Chip key={x} tone="choice" size="md" surface="page" selected={a.easyOn.includes(x)} aria-pressed={a.easyOn.includes(x)} onClick={() => set({ easyOn: toggle(a.easyOn, x) })} icon={a.easyOn.includes(x) ? <Check strokeWidth={3} size={13} /> : undefined}>
              {x}
            </Chip>
          ))}
        </ChipGroup>
        {ownList.length < DRAFT_LIMITS.own ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const t = ownEasy.trim();
              if (t && !a.easyOn.includes(t)) set({ easyOn: [...a.easyOn, t] });
              setOwnEasy('');
            }}
            style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'flex-end', marginTop: 'var(--space-4)' }}
          >
            <div style={{ flex: 1 }}>
              <TextField label="Something else" value={ownEasy} maxLength={DRAFT_LIMITS.ownWords} placeholder="Not ready for pull-ups" onChange={(e) => setOwnEasy(e.target.value)} />
            </div>
            <Button tone="secondary" size="md" type="submit" disabled={!ownEasy.trim()}>
              Add
            </Button>
          </form>
        ) : null}
      </>
    ),
    6: (
      <>
        {heading(training ? 'Ready to recommend one?' : 'Ready to write it?')}
        {lead(training ? 'Filled in from your training. Tap one to change it.' : 'Check your answers. Tap one to change it.')}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', marginTop: 'var(--space-5)' }}>
          {summaryRows(a, hasGoals).map(([title, text, to]) => (
            <ListRow key={title} eyebrow={title} title={text} onClick={() => setStep(to)} />
          ))}
        </div>
        <div style={{ marginTop: 'var(--space-5)' }}>
          <TextField label="Anything else to tell the coach? (optional)" value={a.note} maxLength={DRAFT_LIMITS.note} placeholder="Keep Leg Extension and dead hangs" onChange={(e) => set({ note: e.target.value })} />
        </div>
      </>
    ),
  };

  return page(
    <>
      {head}
      <div style={{ marginTop: 'var(--space-5)' }}>{steps[step]}</div>
      {problem ? (
        <Callout tone="warning" role="alert" style={{ marginTop: 'var(--space-5)' }}>
          {problem}
        </Callout>
      ) : null}
    </>,
    step !== 6 ? (
      next
    ) : (
      <div style={{ marginTop: 'var(--space-6)' }}>
        <Button tone="primary" size="lg" fullWidth glow onClick={() => write()} disabled={left === 0}>
          {training ? 'Recommend my program' : 'Write my program'}
        </Button>
        <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-2) 0 0', textAlign: 'center' }}>
          {left1(left)}
        </Text>
      </div>
    ),
  );
}

/** Step 6's rows: what each step said, and the step to go back to. */
function summaryRows(a: ProgramAnswers, hasGoals: boolean): [string, string, number][] {
  const days = a.days.map((d) => DAY[d].slice(0, 3)).join(', ');
  const kit = !a.equipment.length
    ? 'Just me (bodyweight only)'
    : a.equipment.length === EQUIPMENT.length
      ? 'A full gym'
      : a.equipment.join(', ') + (a.heaviestLb != null ? ' · dumbbells to ' + a.heaviestLb + ' lb' : '');
  const exp = EXPERIENCE_OPTIONS.find((o) => o.value === a.experience)?.label ?? '';
  return [
    ['For', a.goals.map((g) => GOAL_TEXT[g][0]).join(', ') + ' · ' + exp.toLowerCase(), 1],
    ...(hasGoals ? [['Goals', a.progressGoals.map((g) => g.name).join(', ') || 'None', GOALS_STEP] as [string, string, number]] : []),
    ['When', days + ' · ' + a.minutes + ' min · ' + a.weeks + ' weeks', 2],
    ['Equipment', kit, 3],
    ['Also training', a.cross.length ? a.cross.map((c) => crossName(c) + ' ' + c.days.map((d) => DAY[d].slice(0, 3)).join(', ') + (c.hard ? ', hard' : '')).join('; ') : 'Nothing else', 4],
    ['Extras', (a.warmup ? 'Warm-up first' : 'No warm-up') + ' · ' + STRETCH_TEXT[a.stretching][0].toLowerCase() + (a.easyOn.length ? ' · go easy on ' + a.easyOn.join(', ').toLowerCase() : ''), 5],
  ];
}

/** The icon for a day on the week strip: what kind of day it is. */
function dayIcon(ws: DraftWorkout[]) {
  const main = ws.filter((w) => !w.warmup);
  if (!main.length) return undefined;
  if (main.some((w) => w.kind === 'run')) return <Runner size={16} color="var(--color-accent-deep)" />;
  if (main.some((w) => w.kind === 'ride')) return <Bike size={16} color="var(--color-accent-deep)" />;
  if (main.some((w) => w.yoga)) return <LotusFlower size={16} color="var(--color-accent-deep)" />;
  if (main.every((w) => w.stretch)) return <Lunge size={16} color="var(--color-accent-deep)" />;
  return <Dumbbell size={16} color="var(--color-accent-deep)" />;
}

/** The look-over (rule 31): the draft, by block, each workout opening to its exercises. */
/**
 * The look-over (rule 31). A program an assistant sent (assistant-plans spec, rule 47) passes `from`, its name, and
 * `closeButton` in place of going back to the answers.
 */
export function LookOver({ w, training, onBack, from, closeButton }: {
  w: Waiting;
  training: TrainingStory | null;
  onBack?: () => void;
  from?: string;
  closeButton?: ReactNode;
}) {
  const d = w.draft;
  const shape = draftShape(d);
  const byName = new Map(d.workouts.map((x) => [x.name, x]));
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      {from ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
          <Text variant="body" tone="muted" as="span">
            Draft from {from} · not saved yet
          </Text>
          {closeButton}
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
          <Button tone="neutral" variant="ghost" size="sm" onClick={onBack} style={{ marginLeft: -10 }}>
            <ChevronLeft color="var(--color-muted)" size={16} />
            Answers
          </Button>
          <Text variant="body" tone="muted" as="span">
            Draft · not saved yet
          </Text>
        </div>
      )}
      <Text variant="title" as="h1" id="build-title" tabIndex={-1} style={{ margin: 'var(--space-2) 0 0', outline: 'none' }}>
        {d.name}
      </Text>
      <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-1) 0 0' }}>
        {shape.weeks} weeks · {shape.days} days a week · about {shape.minutes} min
      </Text>
      {d.summary ? (
        <Card pad="sm" style={{ marginTop: 'var(--space-4)' }}>
          <Text variant="body" as="p" style={{ margin: 0 }}>
            <Text variant="body" tone="accent" as="span" style={{ fontWeight: 700 }}>
              {from ?? 'Coach'}:{' '}
            </Text>
            {d.summary}
          </Text>
        </Card>
      ) : null}
      {training ? <FromYourTraining d={d} story={training} /> : null}
      {w.answers.progressGoals?.length ? <YourGoals d={d} w={w} /> : null}
      {d.blocks.map((blk, bi) => {
        const startWeek = d.blocks.slice(0, bi).reduce((s, x) => s + x.weeks, 1);
        const endWeek = startWeek + blk.weeks - 1;
        const onDay = (day: number) => (blk.days.find((x) => x.day === day)?.workouts ?? []).map((n) => byName.get(n)).filter((x): x is DraftWorkout => !!x);
        const names = Array.from(new Set(blk.days.flatMap((x) => x.workouts)));
        return (
          <section key={bi} style={{ marginTop: 'var(--space-6)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 'var(--space-2)' }}>
              <Text variant="subheading" as="h2" style={{ margin: 0 }}>
                {blk.name} · {startWeek === endWeek ? 'week ' + startWeek : 'weeks ' + startWeek + '–' + endWeek}
              </Text>
              <Text variant="body" tone="muted" as="span">
                {blk.by_week ? 'Week by week' : 'Same every week'}
              </Text>
            </div>
            {blk.by_week && blk.climb_lb ? (
              <Text variant="body" tone="muted" as="p" style={{ margin: 'var(--space-1) 0 0' }}>
                Weights go up {blk.climb_lb} lb {blk.climb_every > 1 ? 'every ' + blk.climb_every + ' weeks' : 'every week'}.
              </Text>
            ) : null}
            <WeekStrip
              style={{ marginTop: 'var(--space-3)' }}
              days={DAY.map((name, day) => {
                const ws = onDay(day);
                return { letter: LETTER[day], label: name + ': ' + (ws.length ? ws.map((x) => x.name).join(', ') : 'rest'), icon: dayIcon(ws) };
              })}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
              {names.map((n) => {
                const wk = byName.get(n);
                if (!wk) return null;
                const key = bi + ':' + n;
                const id = 'build-w-' + bi + '-' + n.replace(/\W+/g, '-');
                const days = blk.days.filter((x) => x.workouts.includes(n)).map((x) => DAY[x.day].slice(0, 3)).join(', ');
                const isOpen = open === key;
                return (
                  <div key={key}>
                    <DisclosureRow open={isOpen} onToggle={() => setOpen(isOpen ? null : key)} controls={id}>
                      <span style={{ flex: 1, textAlign: 'left' }}>
                        <Text variant="body" as="span" style={{ fontWeight: 600 }}>
                          {wk.name}
                        </Text>
                        <Text variant="body" tone="muted" as="span">
                          {' · ' + days + ' · ' + wk.minutes + ' min' + (wk.warmup ? ' · warm-up' : wk.stretch ? ' · stretch' : '')}
                        </Text>
                      </span>
                    </DisclosureRow>
                    {isOpen ? (
                      <div id={id} style={{ padding: 'var(--space-2) var(--space-3)' }}>
                        {wk.cross ? (
                          <Text variant="body" tone="muted" as="p" style={{ margin: 0 }}>
                            Yours: it goes on the calendar on these days.
                          </Text>
                        ) : (
                          wk.exercises.map((e, i) => {
                            const shown = draftExercises({ ...e, each_side: false })[0];
                            return (
                              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--space-2)', padding: 'var(--space-1) 0', borderTop: i ? '1px solid var(--color-line)' : 'none' }}>
                                <Text variant="body" as="span">
                                  {e.name}
                                  {e.each_side ? ' (each side)' : ''}
                                  {e.new ? (
                                    <Chip tone="accent" size="2xs" style={{ marginLeft: 'var(--space-1)' }}>
                                      New to you
                                    </Chip>
                                  ) : null}
                                </Text>
                                <Text variant="body" tone="muted" as="span" style={{ whiteSpace: 'nowrap' }}>
                                  {shown.sets}
                                  {shown.weight.endsWith('lb') ? ' · ' + shown.weight : ''}
                                </Text>
                              </div>
                            );
                          })
                        )}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}

/** The look-over's "From your training" (rule 40). */
function FromYourTraining({ d, story }: { d: ProgramDraft; story: TrainingStory }) {
  const f = fromYourTraining(d, story);
  const rows = [
    f.heavier.length ? 'Starts where you are: ' + f.heavier.map((x) => x.name + ' ' + x.to + ' lb').join(', ') : '',
    f.newOnes.length ? 'New to you: ' + f.newOnes.join(', ') : '',
    f.leftOut.length ? 'Left out for now, since it rarely fit your weeks: ' + f.leftOut.join(', ') : '',
    f.kept ? 'Kept ' + f.kept + (f.kept === 1 ? ' exercise you do often' : ' exercises you do often') : '',
  ].filter(Boolean);
  if (!rows.length) return null;
  return (
    <Card pad="sm" style={{ marginTop: 'var(--space-3)' }}>
      <Text variant="micro" tone="slate" as="h2" style={{ margin: 0 }}>
        From your training
      </Text>
      <ul style={{ margin: 'var(--space-2) 0 0', paddingLeft: 'var(--space-5)', display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
        {rows.map((r) => (
          <li key={r}>
            <Text variant="body" as="span">
              {r}
            </Text>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** The look-over's "Your goals" (rule 48): each picked goal and where it sits in the first block. */
function YourGoals({ d, w }: { d: ProgramDraft; w: Waiting }) {
  const rows = goalPlaces(d, w.answers.progressGoals);
  return (
    <Card pad="sm" style={{ marginTop: 'var(--space-3)' }}>
      <Text variant="micro" tone="slate" as="h2" style={{ margin: 0 }}>
        Your goals
      </Text>
      <ul style={{ listStyle: 'none', margin: 'var(--space-2) 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
        {rows.map((r) => (
          <li key={r.id}>
            <Text variant="strong" as="span" style={{ display: 'block' }}>
              {r.name}
            </Text>
            <Text variant="small" tone="muted" as="span">
              {r.line}
            </Text>
          </li>
        ))}
      </ul>
    </Card>
  );
}
