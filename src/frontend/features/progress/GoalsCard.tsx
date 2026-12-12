'use client';

import { useEffect, useState } from 'react';
import { Button, Pressable } from '@moonshot/design-system/buttons';
import { Card } from '@moonshot/design-system/card';
import { ChoiceChips } from '@moonshot/design-system/chip';
import { Dialog } from '@moonshot/design-system/dialog';
import { Check, ChevronRight } from '@moonshot/design-system/icons';
import { ProgressBar } from '@moonshot/design-system/progress-bar';
import { Stepper } from '@moonshot/design-system/stepper';
import { TextField } from '@moonshot/design-system/text-field';
import { SectionLabel, Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { nowLine, ownProblem, targetProblem, type GoalKind } from '@/frontend/features/progress/goals';
import { isoOf } from '@/frontend/shared/helpers';

const UNIT: Record<GoalKind, string> = { lift: 'lb', hold: 'sec', sessions: 'a week', streak: 'days', own: '' };
const KIND_LABEL: Record<GoalKind, string> = { lift: 'Lift', hold: 'Hold', sessions: 'Sessions a week', streak: 'Streak', own: 'My own' };
const SAVE_FAILED = 'That didn’t save. Try again once you’re back online.';

/** Progress: your goals, each with how close you are (docs/specs/progress.md, Your goals). */
export function GoalsCard({ v }: { v: PlannerVals }) {
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const goals = v.goals ?? [];

  useEffect(() => {
    if (!v.goalsReadable) void v.loadGoals();
    // Loaded on each visit until read once (offline, it tries again next time); a goal added or removed updates the list in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // A goal seen reached for the first time keeps today as its day.
  const fresh = goals.filter((g) => g.newlyReached).map((g) => g.id).join(',');
  useEffect(() => {
    if (fresh) v.markGoalsReached(fresh.split(','));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh]);

  if (!v.goalsLoaded || !v.goalsReadable) return null;
  const open = goals.find((g) => g.id === openId) ?? null;

  return (
    <section style={{ marginTop: 'var(--space-6)' }}>
      <SectionLabel as="h2" label="Your goals" tone="ink" />
      <Card style={{ marginTop: 'var(--space-2)' }}>
        {goals.length ? (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {goals.map((g, i) => (
              <li key={g.id} style={{ borderTop: i ? '1px solid var(--color-line)' : undefined }}>
                <Pressable
                  onClick={() => setOpenId(g.id)}
                  aria-label={[g.title, g.line, g.sub, g.by].filter(Boolean).join(', ')}
                  style={{ display: 'block', width: '100%', textAlign: 'left', padding: 'var(--space-3) 0', minHeight: '44px' }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                    {g.reached ? <Check color="var(--color-accent-deep)" strokeWidth={2.4} size={16} /> : null}
                    <Text variant="strong" tone="ink" style={{ flex: '1', minWidth: 0 }}>
                      {g.title}
                    </Text>
                    <Text variant="small" tone="accent" weight="semibold" style={{ flex: 'none' }}>
                      {g.line}
                    </Text>
                    <ChevronRight color="var(--color-accent-deep)" strokeWidth={2.2} size={16} />
                  </span>
                  <ProgressBar value={g.pct} style={{ display: 'block', marginTop: 'var(--space-2)' }} />
                  {g.sub ? (
                    <Text variant="small" as="span" tone="slate" style={{ display: 'block', marginTop: 'var(--space-1)' }}>
                      {g.sub}
                    </Text>
                  ) : null}
                  {g.by ? (
                    <Text variant="small" as="span" tone="muted" style={{ display: 'block', marginTop: 'var(--space-1)' }}>
                      {g.by}
                    </Text>
                  ) : null}
                </Pressable>
              </li>
            ))}
          </ul>
        ) : (
          <Text variant="body" as="p" tone="muted" style={{ margin: 0 }}>
            Set a goal and Progress keeps track of it for you.
          </Text>
        )}
        {v.goalsFull ? null : (
          <Button tone="secondary" variant="ghost" size="md" onClick={() => setAdding(true)} style={{ marginTop: 'var(--space-3)' }}>
            Add a goal
          </Button>
        )}
      </Card>
      {adding ? <AddGoalSheet v={v} onClose={() => setAdding(false)} /> : null}
      <GoalSheet v={v} goal={open} onClose={() => setOpenId(null)} />
    </section>
  );
}

/** One goal, with Remove goal. */
function GoalSheet({ v, goal, onClose }: { v: PlannerVals; goal: NonNullable<PlannerVals['goals']>[number] | null; onClose: () => void }) {
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');
  const remove = async () => {
    if (!goal) return;
    setSaving(true);
    const ok = await v.removeGoal(goal.id);
    setSaving(false);
    if (ok) onClose();
    else setProblem(SAVE_FAILED);
  };
  return (
    <Dialog
      open={!!goal}
      onClose={onClose}
      variant="sheet"
      title={goal?.title}
      description={goal ? [goal.line, goal.sub, goal.by].filter(Boolean).join(' · ') : undefined}
      actions={
        <>
          <Button tone="neutral" variant="ghost" size="md" onClick={onClose} disabled={saving}>
            Close
          </Button>
          <Button tone="danger" size="md" onClick={remove} disabled={saving}>
            Remove goal
          </Button>
        </>
      }
    >
      {goal ? <ProgressBar value={goal.pct} /> : null}
      {problem ? (
        <Text variant="body" as="p" tone="danger" role="alert" style={{ margin: 'var(--space-3) 0 0' }}>
          {problem}
        </Text>
      ) : null}
    </Dialog>
  );
}

/** Add a goal: what kind, the exercise, the target and, if you like, by when. My own: a name, then a number or steps. */
function AddGoalSheet({ v, onClose }: { v: PlannerVals; onClose: () => void }) {
  const choices = v.goalChoices ?? { lift: [], hold: [] };
  // Lift and Hold are offered once there's a lift or hold done to aim from.
  const kinds = (['lift', 'hold', 'sessions', 'streak', 'own'] as GoalKind[]).filter((k) => (k === 'lift' || k === 'hold' ? choices[k].length > 0 : true));
  const [kind, setKind] = useState<GoalKind>(kinds[0]);
  const [exercise, setExercise] = useState<string>((kinds[0] === 'lift' || kinds[0] === 'hold' ? choices[kinds[0]][0] : '') ?? '');
  const [target, setTarget] = useState('');
  const [by, setBy] = useState('');
  // My own.
  const [name, setName] = useState('');
  const [measure, setMeasure] = useState<'number' | 'steps'>('number');
  const [start, setStart] = useState('');
  const [unit, setUnit] = useState('');
  const [steps, setSteps] = useState(['', '', '']);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');

  const pickKind = (k: GoalKind) => {
    setKind(k);
    setExercise(k === 'lift' || k === 'hold' ? choices[k][0] ?? '' : '');
    setTarget('');
    setTried(false);
  };
  const withExercise = kind === 'lift' || kind === 'hold';
  const own = kind === 'own';
  const now = own ? 0 : v.goalNow(kind, withExercise ? exercise : undefined);
  const num = (t: string) => (t.trim() === '' ? NaN : Number(t));
  const stepList = steps.map((x) => x.trim()).filter(Boolean);
  const error = own
    ? ownProblem({ name, measure, start: num(start), target: num(target), steps: stepList })
    : targetProblem(kind, Number(target), now);
  const save = async () => {
    setTried(true);
    if (error) return;
    setSaving(true);
    const ok = await v.addGoal(
      own
        ? {
            kind,
            name: name.trim(),
            measure,
            ...(measure === 'number' ? { start: num(start), target: num(target), ...(unit.trim() ? { unit: unit.trim() } : {}) } : { steps: stepList, target: stepList.length }),
            ...(by ? { by } : {}),
          }
        : { kind, ...(withExercise ? { exercise } : {}), target: Number(target), ...(by ? { by } : {}) },
    );
    setSaving(false);
    if (ok) onClose();
    else setProblem(SAVE_FAILED);
  };
  const shown = tried && error ? error : '';

  return (
    <Dialog
      open
      onClose={onClose}
      variant="sheet"
      title="Add a goal"
      actions={
        <>
          <Button tone="neutral" variant="ghost" size="md" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button tone="primary" size="md" onClick={save} disabled={saving}>
            Save
          </Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <div>
          <Text variant="micro" as="div" tone="muted" style={{ marginBottom: 'var(--space-2)' }}>
            What kind
          </Text>
          <ChoiceChips label="What kind" options={kinds.map((k) => ({ value: k, label: KIND_LABEL[k] }))} value={kind} onChange={pickKind} />
        </div>
        {withExercise ? (
          <div>
            <Text variant="micro" as="div" tone="muted" style={{ marginBottom: 'var(--space-2)' }}>
              {kind === 'lift' ? 'Lift' : 'Hold'}
            </Text>
            <ChoiceChips
              label={kind === 'lift' ? 'Lift' : 'Hold'}
              size="sm"
              options={choices[kind].map((n) => ({ value: n, label: n }))}
              value={exercise}
              onChange={(n) => {
                setExercise(n);
                setTried(false);
              }}
            />
          </div>
        ) : null}
        {own ? (
          <>
            <TextField label="Your goal" value={name} onChange={(e) => setName(e.target.value)} placeholder="Front splits" maxLength={60} />
            <div>
              <Text variant="micro" as="div" tone="muted" style={{ marginBottom: 'var(--space-2)' }}>
                How you’ll measure it
              </Text>
              <ChoiceChips
                label="How you’ll measure it"
                options={[
                  { value: 'number', label: 'A number' },
                  { value: 'steps', label: 'Steps I set' },
                ]}
                value={measure}
                onChange={(m) => {
                  setMeasure(m);
                  setTried(false);
                }}
              />
            </div>
            {measure === 'number' ? (
              <>
                <TextField label="Measured in" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="cm" maxLength={20} />
                <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                  <TextField label="Where you are now" type="number" inputMode="decimal" value={start} onChange={(e) => setStart(e.target.value)} suffix={unit.trim() || undefined} containerStyle={{ flex: '1', minWidth: 0 }} />
                  <TextField label="Done at" type="number" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} suffix={unit.trim() || undefined} containerStyle={{ flex: '1', minWidth: 0 }} />
                </div>
              </>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                {steps.map((x, i) => (
                  <TextField
                    key={i}
                    label={'Step ' + (i + 1)}
                    value={x}
                    maxLength={40}
                    placeholder={['Hands to floor', 'Hips square', 'Full split'][i] ?? ''}
                    onChange={(e) => setSteps(steps.map((y, j) => (j === i ? e.target.value : y)))}
                  />
                ))}
                {steps.length < 5 ? (
                  <Button tone="secondary" variant="ghost" size="sm" onClick={() => setSteps([...steps, ''])} style={{ alignSelf: 'flex-start' }}>
                    Add a step
                  </Button>
                ) : null}
              </div>
            )}
            {shown ? (
              <Text variant="body" as="p" tone="danger" role="alert" style={{ margin: 0 }}>
                {shown}
              </Text>
            ) : null}
          </>
        ) : (
          <TextField
            label="Target"
            type="number"
            inputMode="numeric"
            min={1}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            suffix={UNIT[kind]}
            hint={nowLine(kind, now)}
            error={shown}
          />
        )}
        <TextField label="By when" labelNote="(optional)" type="date" value={by} min={isoOf(new Date())} onChange={(e) => setBy(e.target.value)} />
        {problem ? (
          <Text variant="body" as="p" tone="danger" role="alert" style={{ margin: 0 }}>
            {problem}
          </Text>
        ) : null}
      </div>
    </Dialog>
  );
}

/** The weekend check-in on an own goal, in the week in review: how close you are now, with Skip and Save. */
export function GoalCheckIn({ v }: { v: PlannerVals }) {
  const c = v.goalCheckIn;
  const [text, setText] = useState('');
  const [stepsDone, setStepsDone] = useState(0);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');
  // Starts from the last answer, for each goal asked about in turn.
  useEffect(() => {
    if (!c) return;
    setText(String(c.now));
    setStepsDone(c.now);
    setProblem('');
  }, [c?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!c) return null;
  const answer = async (value: number | null) => {
    setSaving(true);
    const ok = await v.answerGoalCheckIn(c.id, value);
    setSaving(false);
    if (!ok) setProblem(SAVE_FAILED);
  };
  const n = Number(text);
  const valid = c.measure === 'steps' || (text.trim() !== '' && Number.isFinite(n));
  const step = (d: number) => setText(String(Math.round(((Number.isFinite(n) ? n : 0) + d) * 10) / 10));
  return (
    <Card as="section" pad="sm" aria-label={c.question} style={{ marginTop: 'var(--space-4)' }}>
      <Text variant="strong" as="h3" tone="ink" style={{ margin: 0 }}>
        {c.question}
      </Text>
      <Text variant="small" as="p" tone="slate" style={{ margin: 'var(--space-1) 0 var(--space-3)' }}>
        {c.last}
      </Text>
      {c.measure === 'steps' ? (
        <ChoiceChips
          label={c.question}
          size="sm"
          options={[{ value: '0', label: 'Not started' }, ...c.steps.map((s, i) => ({ value: String(i + 1), label: s }))]}
          value={String(stepsDone)}
          onChange={(x) => setStepsDone(Number(x))}
        />
      ) : (
        <Stepper
          value={text}
          onChange={(t) => setText(t.replace(/[^\d.]/g, ''))}
          onLess={() => step(-1)}
          onMore={() => step(1)}
          label={c.question}
          lessLabel={'1' + (c.unit ? ' ' + c.unit : '') + ' less'}
          moreLabel={'1' + (c.unit ? ' ' + c.unit : '') + ' more'}
          unit={c.unit || undefined}
          inputMode="decimal"
          size="lg"
        />
      )}
      {problem ? (
        <Text variant="body" as="p" tone="danger" role="alert" style={{ margin: 'var(--space-2) 0 0' }}>
          {problem}
        </Text>
      ) : null}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
        <Button tone="neutral" variant="ghost" size="md" onClick={() => answer(null)} disabled={saving}>
          Skip
        </Button>
        <Button tone="primary" size="md" onClick={() => answer(c.measure === 'steps' ? stepsDone : n)} disabled={saving || !valid}>
          Save
        </Button>
      </div>
    </Card>
  );
}
