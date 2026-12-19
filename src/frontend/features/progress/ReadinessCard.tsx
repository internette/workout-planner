'use client';

import { useEffect, useState } from 'react';
import { Button, Pressable } from '@moonshot/design-system/buttons';
import { Callout } from '@moonshot/design-system/callout';
import { Card } from '@moonshot/design-system/card';
import { Checkbox } from '@moonshot/design-system/checkbox';
import { Checklist } from '@moonshot/design-system/checklist';
import { Chip, ChoiceChips } from '@moonshot/design-system/chip';
import { ChoiceCard, ChoiceGroup } from '@moonshot/design-system/choice-card';
import { Dialog } from '@moonshot/design-system/dialog';
import { ChevronRight } from '@moonshot/design-system/icons';
import { ProgressBar } from '@moonshot/design-system/progress-bar';
import { Pips } from '@moonshot/design-system/status-dot';
import { Stepper } from '@moonshot/design-system/stepper';
import { TextField } from '@moonshot/design-system/text-field';
import { SectionLabel, Text } from '@moonshot/design-system/typography';
import type { PlannerVals } from '@/frontend/features/planner/store/types';
import { weightProblem, type Check, type CheckType, type Pill } from '@/frontend/features/progress/readiness';
import type { Sign, SkillId } from '@/frontend/shared/skills';
import { isoOf } from '@/frontend/shared/helpers';
import { askCoach, requestNote } from '@/frontend/features/progress/askCoach';
import { signFrom, signTitle } from '@/frontend/features/progress/readiness';
import type { PrepItem } from '@/frontend/features/progress/prep';

const SAVE_FAILED = 'That didn’t save. Try again once you’re back online.';
type CheckRow = NonNullable<PlannerVals['checks']>[number];

/** The pill's tone: the accent for good news, the soft tint for Almost, grey for the rest. */
const PILL_TONE: Record<Pill, 'accent' | 'soft' | 'neutral'> = {
  ready: 'accent',
  reached: 'accent',
  'on-track': 'accent',
  almost: 'soft',
  not: 'neutral',
  behind: 'neutral',
  passed: 'neutral',
};

const signsText = (c: CheckRow) => c.met + ' of ' + c.total + (c.total === 1 ? ' sign' : ' signs');
const label = (text: string) => (
  <Text variant="micro" as="div" tone="muted" style={{ marginBottom: 'var(--space-2)' }}>
    {text}
  </Text>
);

/** Progress: what you're getting ready for, and how close you are (docs/specs/progress.md, Readiness, rule 19). */
export function ReadinessCard({ v }: { v: PlannerVals }) {
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const checks = v.checks ?? [];

  useEffect(() => {
    if (!v.checksReadable) void v.loadChecks();
    // Loaded on each visit until read once (offline, it tries again next time); a check added or removed updates the list in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // A check seen Ready (or reached) for the first time keeps today as its day (rule 23).
  const fresh = checks.filter((c) => c.newlyReady).map((c) => c.id).join(',');
  useEffect(() => {
    if (fresh) v.markChecksReady(fresh.split(','));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh]);

  if (!v.checksLoaded || !v.checksReadable) return null;
  const open = checks.find((c) => c.id === openId) ?? null;

  return (
    <section style={{ marginTop: 'var(--space-6)' }}>
      <SectionLabel as="h2" label="Readiness" tone="ink" />
      <Card style={{ marginTop: 'var(--space-2)' }}>
        {checks.length ? (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {checks.map((c, i) => (
              <li key={c.id} style={{ borderTop: i ? '1px solid var(--color-line)' : undefined }}>
                <Pressable
                  onClick={() => setOpenId(c.id)}
                  aria-label={[c.title, c.pillText, c.when, c.line, signsText(c)].filter(Boolean).join(', ')}
                  style={{ display: 'block', width: '100%', textAlign: 'left', padding: 'var(--space-3) 0', minHeight: '44px' }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                    <Text variant="strong" tone="ink" style={{ flex: '1', minWidth: 0 }}>
                      {c.title}
                    </Text>
                    <Chip tone={PILL_TONE[c.pill]} size="xs" style={{ flex: 'none' }}>
                      {c.pillText}
                    </Chip>
                    <ChevronRight color="var(--color-accent-deep)" strokeWidth={2.2} size={16} />
                  </span>
                  {c.when ? (
                    <Text variant="small" as="span" tone="slate" style={{ display: 'block', marginTop: 'var(--space-1)' }}>
                      {c.when}
                    </Text>
                  ) : null}
                  <Text variant="small" as="span" tone="muted" style={{ display: 'block', marginTop: 'var(--space-1)' }}>
                    {c.line}
                  </Text>
                  {c.when ? (
                    <ProgressBar value={c.total ? Math.round((c.met / c.total) * 100) : 0} track="tint" style={{ display: 'block', marginTop: 'var(--space-2)' }} />
                  ) : (
                    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'var(--space-2)' }}>
                      <Pips pips={c.signs.map((s) => s.met)} />
                      <Text variant="small" as="span" tone="muted">
                        {signsText(c)}
                      </Text>
                    </span>
                  )}
                </Pressable>
              </li>
            ))}
          </ul>
        ) : (
          <Text variant="body" as="p" tone="muted" style={{ margin: 0 }}>
            Pick something to get ready for, and Progress tells you when you are.
          </Text>
        )}
        {v.checksFull ? null : (
          <Button tone="secondary" variant="ghost" size="md" onClick={() => setAdding(true)} style={{ marginTop: 'var(--space-3)' }}>
            Add something to get ready for
          </Button>
        )}
      </Card>
      {adding ? <AddCheckSheet v={v} onClose={() => setAdding(false)} /> : null}
      <CheckSheet v={v} check={open} onClose={() => setOpenId(null)} />
    </section>
  );
}

/** One check opened (rule 21): its signs and where you are on each, To get there, what changes when you move up and
 * the skill's steps, with Remove. */
/** A Trial waiting on the calendar (rule 27): its day, which can be moved, or the Trial taken off. */
function TrialRow({ v, checkId, trial, onProblem }: { v: PlannerVals; checkId: string; trial: { line: string; iso: string }; onProblem: (p: string) => void }) {
  const [moving, setMoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const today = isoOf(new Date());
  const run = async (go: () => Promise<boolean>) => {
    setBusy(true);
    const ok = await go();
    setBusy(false);
    onProblem(ok ? '' : SAVE_FAILED);
    if (ok) setMoving(false);
  };
  return (
    <Card variant="tint" pad="sm" aria-label={trial.line}>
      <Text variant="strong" as="p" tone="ink" style={{ margin: 0 }}>
        {trial.line}
      </Text>
      <Text variant="small" as="p" tone="slate" style={{ margin: 'var(--space-1) 0 0' }}>
        A short test, about 15 min. Give each set your best, and the signs you pass count as met.
      </Text>
      {moving ? (
        <div style={{ marginTop: 'var(--space-3)' }}>
          <TextField label="Move it to" type="date" value={trial.iso} min={today} onChange={(e) => { const iso = e.target.value; if (iso && iso >= today) void run(() => v.moveTrial(checkId, iso)); }} />
        </div>
      ) : null}
      <span style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
        <Button tone="secondary" variant="ghost" size="sm" onClick={() => setMoving(!moving)} disabled={busy}>
          {moving ? 'Keep this day' : 'Move it'}
        </Button>
        <Button tone="neutral" variant="ghost" size="sm" onClick={() => void run(() => v.removeTrial(checkId))} disabled={busy}>
          Take it off
        </Button>
      </span>
    </Card>
  );
}

function CheckSheet({ v, check, onClose }: { v: PlannerVals; check: CheckRow | null; onClose: () => void }) {
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');
  // Build my prep (coach spec, rules 42 and 43): the coach's block to look over, then what was added, for Undo.
  const [prep, setPrep] = useState<PrepItem[] | null>(null);
  const [asking, setAsking] = useState(false);
  const [coachNote, setCoachNote] = useState('');
  const [added, setAdded] = useState<{ exercise: string; entryIds: string[] }[] | null>(null);
  const openId = check?.id ?? null;
  useEffect(() => {
    setPrep(null);
    setAdded(null);
    setCoachNote('');
    setProblem('');
  }, [openId]);
  const look = prep && check ? v.prepLook(prep, check.date) : null;
  const buildPrep = async () => {
    if (!check) return;
    setAsking(true);
    const a = await askCoach({ ask: 'prep', name: check.title, date: check.date, today: isoOf(new Date()), left: check.left, days: check.prepDays });
    setAsking(false);
    setCoachNote(a.problem);
    if (a.prep) setPrep(a.prep);
  };
  const addPrep = async () => {
    if (!look) return;
    setSaving(true);
    const ok = await v.addPrep(look.items);
    setSaving(false);
    if (ok) {
      setAdded(look.items);
      setPrep(null);
    }
  };
  const undoPrep = async () => {
    if (!added) return;
    setSaving(true);
    const ok = await v.undoPrep(added);
    setSaving(false);
    if (ok) setAdded(null);
  };
  const remove = async () => {
    if (!check) return;
    setSaving(true);
    const ok = await v.removeCheck(check.id);
    setSaving(false);
    if (ok) onClose();
    else setProblem(SAVE_FAILED);
  };
  const c = check;
  return (
    <Dialog
      open={!!c}
      onClose={onClose}
      variant="sheet"
      title={c?.title}
      description={c ? c.stepLine || c.when || undefined : undefined}
      actions={
        <>
          <Button tone="neutral" variant="ghost" size="md" onClick={onClose} disabled={saving}>
            Close
          </Button>
          <Button tone="danger" size="md" onClick={remove} disabled={saving}>
            Remove
          </Button>
        </>
      }
    >
      {c ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div>
            <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
              <Chip tone={PILL_TONE[c.pill]} size="xs">
                {c.pillText}
              </Chip>
              <Text variant="small" as="span" tone="muted">
                {signsText(c)}
              </Text>
            </span>
            <Text variant="body" as="p" tone="slate" style={{ margin: 'var(--space-2) 0 0' }}>
              {c.line}
            </Text>
          </div>
          {c.signs.length ? (
            <Checklist
              aria-label={'Signs for ' + c.title}
              items={c.signs.map((s) => ({ id: s.id, state: s.met ? 'met' : 'open', title: s.title, detail: s.where, note: s.from }))}
            />
          ) : null}
          {c.getThere.length ? (
            <div>
              {label('To get there')}
              {c.getThere.map((t) => (
                <Text key={t} variant="body" as="p" tone="ink" style={{ margin: '0 0 var(--space-1)' }}>
                  {t}
                </Text>
              ))}
            </div>
          ) : null}
          {c.trial ? <TrialRow v={v} checkId={c.id} trial={c.trial} onProblem={setProblem} /> : null}
          {v.coachOn && c.prepDays.length && !added ? (
            look ? (
              <Card variant="tint" pad="sm" aria-label="Your prep">
                <Text variant="strong" as="p" tone="ink" style={{ margin: 0 }}>
                  {look.summary}
                </Text>
                <ul style={{ listStyle: 'none', margin: 'var(--space-2) 0 0', padding: 0 }}>
                  {look.lines.map((l) => (
                    <li key={l.text} style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--space-3)', padding: 'var(--space-1) 0' }}>
                      <Text variant="body" as="span" tone="ink" style={{ minWidth: 0 }}>
                        {l.text}
                      </Text>
                      <Text variant="small" as="span" tone="muted" style={{ flex: 'none' }}>
                        {l.days}
                      </Text>
                    </li>
                  ))}
                </ul>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
                  <Button tone="neutral" variant="ghost" size="md" onClick={() => setPrep(null)} disabled={saving}>
                    Not now
                  </Button>
                  <Button tone="primary" size="md" onClick={addPrep} disabled={saving || !look.workouts}>
                    Add to my plan
                  </Button>
                </div>
              </Card>
            ) : (
              <div>
                <Button tone="secondary" variant="ghost" size="sm" onClick={buildPrep} disabled={asking}>
                  {asking ? 'Asking the coach…' : 'Build my prep'}
                </Button>
                <Text variant="small" as="p" tone={coachNote ? 'danger' : 'muted'} role={coachNote ? 'status' : undefined} style={{ margin: 'var(--space-1) 0 0' }}>
                  {coachNote || 'A short block for the signs still left, on the days you already train. Uses 1 coach request.'}
                </Text>
              </div>
            )
          ) : null}
          {added ? (
            <Callout
              tone="success"
              action={
                <Button tone="secondary" variant="ghost" size="sm" onClick={undoPrep} disabled={saving}>
                  Undo
                </Button>
              }
            >
              {'Added to ' + new Set(added.flatMap((x) => x.entryIds)).size + ' workouts.'}
            </Callout>
          ) : null}
          {c.moveUp ? (
            <div>
              {label('What changes when you move up')}
              <Text variant="body" as="p" tone="ink" style={{ margin: 0 }}>
                {c.moveUp}
              </Text>
            </div>
          ) : null}
          {c.steps.length ? (
            <div>
              {label('Your steps')}
              <Checklist variant="compact" aria-label="Your steps" items={c.steps.map((s, i) => ({ id: String(i), state: s.state, title: s.name }))} />
            </div>
          ) : null}
          {problem ? (
            <Text variant="body" as="p" tone="danger" role="alert" style={{ margin: 0 }}>
              {problem}
            </Text>
          ) : null}
        </div>
      ) : null}
    </Dialog>
  );
}

/** A quick check being written, in Add. */
interface QuickDraft {
  question: string;
  unit: string;
  target: string;
  lower: boolean;
}
const blankQuick = (): QuickDraft => ({ question: '', unit: '', target: '', lower: false });

/** A written quick check as a sign, or null when it isn't finished. */
function quickSign(q: QuickDraft, i: number): Extract<Sign, { kind: 'check' }> | null {
  const question = q.question.trim();
  const target = q.target.trim() === '' ? NaN : Number(q.target);
  if (!question || !Number.isFinite(target)) return null;
  const unit = q.unit.trim();
  const ask = /\?$/.test(question) ? question : question + '?';
  return {
    kind: 'check',
    id: 'q' + (i + 1),
    title: question.replace(/\?\s*$/, '') + ': ' + (q.lower ? 'down to ' : '') + target + (unit ? ' ' + unit : ''),
    question: ask,
    unit,
    target,
    ...(q.lower ? { lower: true } : {}),
  };
}

/** Your own quick checks, one to four (rule 22). */
function QuickChecks({ list, onChange }: { list: QuickDraft[]; onChange: (list: QuickDraft[]) => void }) {
  const set = (i: number, patch: Partial<QuickDraft>) => onChange(list.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
      {list.map((q, i) => (
        <Card key={i} pad="sm" aria-label={'Quick check ' + (i + 1)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <TextField
              label={'Quick check ' + (i + 1)}
              value={q.question}
              maxLength={80}
              placeholder="How long can you hold a wall sit?"
              onChange={(e) => set(i, { question: e.target.value })}
            />
            <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
              <TextField
                label="Ready at"
                type="number"
                inputMode="decimal"
                value={q.target}
                onChange={(e) => set(i, { target: e.target.value })}
                containerStyle={{ flex: '1', minWidth: 0 }}
              />
              <TextField label="Measured in" value={q.unit} maxLength={20} placeholder="sec" onChange={(e) => set(i, { unit: e.target.value })} containerStyle={{ flex: '1', minWidth: 0 }} />
            </div>
            <Checkbox checked={q.lower} onChange={(lower) => set(i, { lower })}>
              Lower is better
            </Checkbox>
            {list.length > 1 ? (
              <Button tone="neutral" variant="ghost" size="sm" onClick={() => onChange(list.filter((_, j) => j !== i))} style={{ alignSelf: 'flex-start' }}>
                Remove this check
              </Button>
            ) : null}
          </div>
        </Card>
      ))}
      {list.length < 4 ? (
        <Button tone="secondary" variant="ghost" size="sm" onClick={() => onChange([...list, blankQuick()])} style={{ alignSelf: 'flex-start' }}>
          Add a quick check
        </Button>
      ) : null}
    </div>
  );
}

/** Add something to get ready for (rule 22): the next step of a skill, a heavier weight, a season or event, or
 * something of your own. */
function AddCheckSheet({ v, onClose }: { v: PlannerVals; onClose: () => void }) {
  const weights = v.weightChoices ?? [];
  const [type, setType] = useState<CheckType>('skill');
  const [skill, setSkill] = useState<SkillId>('pullup');
  const [lift, setLift] = useState(weights[0] ?? '');
  const [target, setTarget] = useState('');
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [quick, setQuick] = useState<QuickDraft[]>([blankQuick()]);
  // Suggest signs (coach spec, rule 41): the coach's signs, each removable.
  const [suggested, setSuggested] = useState<Sign[]>([]);
  const [asking, setAsking] = useState(false);
  const [coachNote, setCoachNote] = useState('');
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');

  const start = v.skillStart(skill);
  const best = lift ? v.weightBest(lift) : 0;
  const reps = lift ? v.weightReps(lift) : 8;
  // A quick check left blank is skipped; one half written isn't.
  const written = quick.filter((q) => q.question.trim() || q.target.trim());
  const signs = written.map(quickSign);
  const allSigns = [...(type === 'event' ? suggested : []), ...signs.filter((s): s is NonNullable<typeof s> => !!s)].map((s, i) => ({ ...s, id: 's' + (i + 1) }));
  const today = isoOf(new Date());
  const error = (() => {
    if (type === 'weight') return lift ? weightProblem(Number(target), best) : 'Log a lift with a weight first.';
    if (type === 'event' || type === 'own') {
      if (!name.trim()) return type === 'event' ? 'Name it, like Ski season.' : 'Name what you’re getting ready for.';
      if (type === 'event' && (!date || date < today)) return 'Pick its date, today or later.';
      if (signs.some((s) => !s)) return 'Give each quick check a question and where it’s ready.';
      if (!allSigns.length) return type === 'event' ? 'Add a quick check, or ask the coach to suggest signs.' : 'Add a quick check.';
    }
    return null;
  })();

  const save = async () => {
    setTried(true);
    if (error) return;
    setSaving(true);
    const check: Omit<Check, 'id' | 'setOn'> =
      type === 'skill'
        ? { type, name: v.skillChoices.find((k) => k.id === skill)?.name ?? '', skill, step: start.step, stepSince: today }
        : type === 'weight'
          ? { type, name: lift, target: Number(target), weightStep: 5, reps }
          : { type, name: name.trim(), signs: allSigns, ...(type === 'event' ? { date } : {}) };
    const ok = await v.addCheck(check);
    setSaving(false);
    if (ok) onClose();
    else setProblem(SAVE_FAILED);
  };
  const shown = tried && error ? error : '';
  const pick = (t: string) => {
    setType(t as CheckType);
    setTried(false);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      variant="sheet"
      title="What do you want to be ready for?"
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
        <ChoiceGroup label="What do you want to be ready for?">
          <ChoiceCard name="ready-type" value="skill" checked={type === 'skill'} onChange={pick} title="The next step of a skill" description="Pull-up, push-up, front splits, handstand. Signs come built in.">
            <ChoiceChips
              label="Skill"
              size="sm"
              options={v.skillChoices.map((k) => ({ value: k.id, label: k.name }))}
              value={skill}
              onChange={(k) => setSkill(k as SkillId)}
            />
            <Text variant="small" as="p" tone="slate" style={{ margin: 'var(--space-2) 0 0' }}>
              {'You’re on step ' + (start.step + 1) + ' of ' + start.count + ': ' + start.name.toLowerCase() + '. We worked that out from your logs.'}
            </Text>
          </ChoiceCard>
          <ChoiceCard
            name="ready-type"
            value="weight"
            checked={type === 'weight'}
            onChange={pick}
            disabled={!weights.length}
            title="A heavier weight"
            description={weights.length ? 'Any lift you’ve logged a weight for.' : 'Once you’ve logged a lift with a weight.'}
          >
            <ChoiceChips label="Lift" size="sm" options={weights.map((n) => ({ value: n, label: n }))} value={lift} onChange={(n) => setLift(n)} />
            <TextField
              label="Ready for"
              type="number"
              inputMode="numeric"
              min={1}
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              suffix="lb"
              hint={
                'Your best: ' +
                best +
                ' lb.' +
                (Number(target) > best ? ' Ready when ' + (Number(target) - 5) + ' lb × ' + reps + ' feels steady twice in 2 weeks.' : '')
              }
              error={shown}
              containerStyle={{ marginTop: 'var(--space-3)' }}
            />
          </ChoiceCard>
          <ChoiceCard name="ready-type" value="event" checked={type === 'event'} onChange={pick} title="A season or event" description="Ski season, a hike, a race, with its date.">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <TextField label="What it is" value={name} maxLength={40} placeholder="Ski season" onChange={(e) => setName(e.target.value)} />
              <TextField label="Its date" type="date" value={date} min={today} onChange={(e) => setDate(e.target.value)} />
              {v.coachOn ? (
                <div>
                  <Button
                    tone="secondary"
                    variant="ghost"
                    size="sm"
                    disabled={asking || !name.trim() || !date || date < today}
                    onClick={async () => {
                      setAsking(true);
                      const a = await askCoach({ ask: 'signs', name: name.trim(), date, today });
                      setAsking(false);
                      setCoachNote(a.problem || requestNote(a.left).replace('Uses', 'Used'));
                      if (a.signs) setSuggested(a.signs);
                    }}
                  >
                    {asking ? 'Asking the coach…' : 'Suggest signs'}
                  </Button>
                  <Text variant="small" as="p" tone={coachNote && !coachNote.startsWith('Used') ? 'danger' : 'muted'} role={coachNote ? 'status' : undefined} style={{ margin: 'var(--space-1) 0 0' }}>
                    {coachNote || 'Uses 1 coach request.'}
                  </Text>
                </div>
              ) : null}
              {suggested.length ? (
                <div>
                  {label('Suggested by the coach')}
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                    {suggested.map((s) => (
                      <li key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', padding: 'var(--space-2) 0', borderTop: '1px solid var(--color-line)' }}>
                        <span style={{ flex: '1', minWidth: 0 }}>
                          <Text variant="body" as="span" tone="ink" style={{ display: 'block' }}>
                            {signTitle(s)}
                          </Text>
                          <Text variant="small" as="span" tone="muted">
                            {signFrom(s)}
                          </Text>
                        </span>
                        <Button tone="neutral" variant="ghost" size="sm" onClick={() => setSuggested(suggested.filter((x) => x.id !== s.id))} aria-label={'Remove ' + signTitle(s)}>
                          Remove
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <QuickChecks list={quick} onChange={setQuick} />
            </div>
          </ChoiceCard>
          <ChoiceCard name="ready-type" value="own" checked={type === 'own'} onChange={pick} title="Something of my own" description="Your own signs, checked by you each weekend.">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <TextField label="What it is" value={name} maxLength={40} placeholder="Front splits on blocks" onChange={(e) => setName(e.target.value)} />
              <QuickChecks list={quick} onChange={setQuick} />
            </div>
          </ChoiceCard>
        </ChoiceGroup>
        {shown && type !== 'weight' ? (
          <Text variant="body" as="p" tone="danger" role="alert" style={{ margin: 0 }}>
            {shown}
          </Text>
        ) : null}
        {problem ? (
          <Text variant="body" as="p" tone="danger" role="alert" style={{ margin: 0 }}>
            {problem}
          </Text>
        ) : null}
      </div>
    </Dialog>
  );
}

/** The weekend's quick checks, in the week in review (rule 25): one at a time, with Skip and Save. */
export function QuickCheckIn({ v }: { v: PlannerVals }) {
  const q = v.quickCheck;
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');
  // Starts from the last answer, for each quick check asked in turn.
  const key = q ? q.checkId + '|' + q.signId : '';
  useEffect(() => {
    if (!q) return;
    setText(String(q.now));
    setProblem('');
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!q) return null;
  const answer = async (value: number | null) => {
    setSaving(true);
    const ok = await v.answerQuickCheck(q.checkId, q.signId, value, q.lastOfCheck);
    setSaving(false);
    if (!ok) setProblem(SAVE_FAILED);
  };
  const n = Number(text);
  const valid = text.trim() !== '' && Number.isFinite(n);
  const step = (d: number) => setText(String(Math.max(0, Math.round(((Number.isFinite(n) ? n : 0) + d) * 10) / 10)));
  const unit = q.unit ? ' ' + q.unit : '';
  return (
    <Card as="section" pad="sm" aria-label={'Quick check: ' + q.question} style={{ marginTop: 'var(--space-4)' }}>
      <Text variant="micro" as="div" tone="accent">
        {'Quick check · ' + q.eyebrow}
      </Text>
      <Text variant="strong" as="h3" tone="ink" style={{ margin: 'var(--space-1) 0 0' }}>
        {q.question}
      </Text>
      <Text variant="small" as="p" tone="slate" style={{ margin: 'var(--space-1) 0 var(--space-3)' }}>
        {q.last}
      </Text>
      <Stepper
        value={text}
        onChange={(t) => setText(t.replace(/[^\d.]/g, ''))}
        onLess={() => step(-1)}
        onMore={() => step(1)}
        label={q.question}
        lessLabel={'1' + unit + ' less'}
        moreLabel={'1' + unit + ' more'}
        unit={q.unit || undefined}
        inputMode="decimal"
        size="lg"
      />
      {problem ? (
        <Text variant="body" as="p" tone="danger" role="alert" style={{ margin: 'var(--space-2) 0 0' }}>
          {problem}
        </Text>
      ) : null}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
        <Button tone="neutral" variant="ghost" size="md" onClick={() => answer(null)} disabled={saving}>
          Skip
        </Button>
        <Button tone="primary" size="md" onClick={() => answer(n)} disabled={saving || !valid}>
          Save
        </Button>
      </div>
    </Card>
  );
}
