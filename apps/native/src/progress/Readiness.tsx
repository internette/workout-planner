import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { plural } from '@moonshot/core/helpers';
import { checkRowLine } from '@moonshot/core/progress/progressParts';
import type { CheckRow, QuickCheck } from '@moonshot/core/readiness/card';
import type { PrepItem } from '@moonshot/core/readiness/prep';
import { COACH_FAILED } from '@moonshot/core/readiness/add';
import type { Pill } from '@moonshot/core/readiness/readiness';
import { Button } from '../ui/Button';
import { DateField } from '../ui/DateField';
import { isoOf } from '@moonshot/core/helpers';
import { canMoveTrialTo } from '@moonshot/core/readiness/trials';
import { Sheet } from '../ui/Sheet';
import { StepperRow } from '../ui/Stepper';
import { useTheme } from '../ui/theme';

// Readiness on the phone, as the web's (progress spec, rules 19, 21 and 25): the card of checks, one check opened with
// Remove and Build my prep, and the weekend's quick check. A waiting Trial can be moved to another day or taken off.

/** Build my prep (coach spec, rules 42 and 43): asking the coach, the look-over, and Add to my plan with its Undo. */
export interface Prep {
  ask: (c: CheckRow) => Promise<{ prep?: PrepItem[]; problem: string }>;
  look: (items: PrepItem[], date: string) => { lines: { text: string; days: string }[]; summary: string; workouts: number; items: { exercise: string; sets: string; entryIds: string[] }[] };
  add: (items: { exercise: string; sets: string; entryIds: string[] }[]) => Promise<boolean>;
  undo: (items: { exercise: string; entryIds: string[] }[]) => Promise<boolean>;
}

/** A waiting Trial moved to another day, or taken off (progress spec, rule 27). */
export interface TrialActions {
  move: (checkId: string, iso: string) => Promise<boolean>;
  takeOff: (checkId: string) => Promise<boolean>;
}

type Theme = ReturnType<typeof useTheme>;
const SAVE_FAILED = 'That didn’t save. Try again once you’re back online.';
const signsText = (c: CheckRow) => c.met + ' of ' + plural(c.total, 'sign');

/** The pill, in its tone: the accent for good news, the soft tint for Almost, grey for the rest. */
function PillChip({ pill, text, t }: { pill: Pill; text: string; t: Theme }) {
  const good = pill === 'ready' || pill === 'reached' || pill === 'on-track';
  const soft = pill === 'almost';
  return (
    <View style={{ paddingVertical: 2, paddingHorizontal: t.space[2], borderRadius: t.radius.full, backgroundColor: good ? t.colors.accent : soft ? t.colors.accentTint : t.colors.mist }}>
      <Text style={{ color: good ? t.colors.surface : soft ? t.colors.accentDeep : t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{text}</Text>
    </View>
  );
}

/** A dot for each sign, filled once met. */
function Pips({ pips, t }: { pips: boolean[]; t: Theme }) {
  return (
    <View importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', gap: t.space[1] }}>
      {pips.map((on, i) => (
        <View key={i} style={{ width: 8, height: 8, borderRadius: t.radius.full, backgroundColor: on ? t.colors.accent : 'transparent', borderWidth: on ? 0 : 1.5, borderColor: t.colors.outline }} />
      ))}
    </View>
  );
}

const micro = (t: Theme) => ({ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6, marginBottom: t.space[2] }) as const;

/** The Readiness card: each check in two lines, then Add something to get ready for while there's room. */
export function ReadinessCard({ rows, full, onRemove, onAdd, prep, trials }: { rows: CheckRow[]; full: boolean; onRemove: (id: string) => Promise<boolean>; onAdd: () => void; prep: Prep; trials: TrialActions }) {
  const t = useTheme();
  const [openId, setOpenId] = useState<string | null>(null);
  const open = rows.find((c) => c.id === openId) ?? null;
  return (
    <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[4] }}>
      <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6, marginBottom: t.space[2] }}>
        READINESS
      </Text>
      {rows.length ? (
        rows.map((c, i) => (
          <Pressable
            key={c.id}
            accessibilityRole="button"
            accessibilityLabel={[c.title, c.pillText, c.when, c.line, signsText(c)].filter(Boolean).join(', ')}
            onPress={() => setOpenId(c.id)}
            style={({ pressed }) => ({ paddingVertical: t.space[3], minHeight: 44, borderTopWidth: i ? 1 : 0, borderTopColor: t.colors.line, backgroundColor: pressed ? t.colors.mist : 'transparent' })}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
              <Text style={{ flex: 1, minWidth: 0, color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{c.title}</Text>
              <PillChip pill={c.pill} text={c.pillText} t={t} />
              <Text importantForAccessibility="no" style={{ color: t.colors.accentDeep, fontSize: t.text.lg }}>›</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], marginTop: t.space[1] }}>
              <Text style={{ flex: 1, minWidth: 0, color: t.colors.muted, fontSize: t.text.sm }}>{checkRowLine(c)}</Text>
              <Pips pips={c.signs.map((s) => s.met)} t={t} />
            </View>
          </Pressable>
        ))
      ) : (
        <Text style={{ color: t.colors.muted, fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base) }}>Pick something to get ready for, and Progress tells you when you are.</Text>
      )}
      {full ? null : (
        <View style={{ marginTop: t.space[3] }}>
          <Button label="Add something to get ready for" onPress={onAdd} />
        </View>
      )}
      <CheckSheet check={open} onClose={() => setOpenId(null)} onRemove={onRemove} prep={prep} trials={trials} />
    </View>
  );
}

/** One check opened (rule 21): its pill and signs, where you are on each, To get there, what changes when you move
 * up and the skill's steps, with Remove. */
function CheckSheet({ check, onClose, onRemove, prep, trials }: { check: CheckRow | null; onClose: () => void; onRemove: (id: string) => Promise<boolean>; prep: Prep; trials: TrialActions }) {
  const t = useTheme();
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');
  const [items, setItems] = useState<PrepItem[] | null>(null);
  const [asking, setAsking] = useState(false);
  const [coachNote, setCoachNote] = useState('');
  const [added, setAdded] = useState<{ exercise: string; entryIds: string[] }[] | null>(null);
  useEffect(() => {
    setProblem('');
    setItems(null);
    setAdded(null);
    setCoachNote('');
  }, [check?.id]);
  const c = check;
  const look = items && c ? prep.look(items, c.date) : null;
  const buildPrep = async () => {
    if (!c) return;
    setAsking(true);
    const a = await prep.ask(c).catch(() => ({ prep: undefined, problem: COACH_FAILED }));
    setAsking(false);
    setCoachNote(a.problem);
    if (a.prep) setItems(a.prep);
  };
  const addPrep = async () => {
    if (!look) return;
    setSaving(true);
    const ok = await prep.add(look.items);
    setSaving(false);
    if (ok) {
      setAdded(look.items);
      setItems(null);
    } else setProblem(SAVE_FAILED);
  };
  const undoPrep = async () => {
    if (!added) return;
    setSaving(true);
    const ok = await prep.undo(added);
    setSaving(false);
    if (ok) setAdded(null);
    else setProblem(SAVE_FAILED);
  };
  const remove = async () => {
    if (!c) return;
    setSaving(true);
    const ok = await onRemove(c.id);
    setSaving(false);
    if (ok) onClose();
    else setProblem(SAVE_FAILED);
  };
  const mark = (state: 'met' | 'part' | 'open') => (
    <View style={{ width: 20, height: 20, borderRadius: t.radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: state === 'met' ? t.colors.accent : 'transparent', borderWidth: state === 'met' ? 0 : 1.5, borderColor: state === 'part' ? t.colors.accent : t.colors.outline }}>
      {state === 'met' ? <Text style={{ color: t.colors.surface, fontSize: t.text.sm, fontWeight: t.weight.bold }}>✓</Text> : state === 'part' ? <View style={{ width: 8, height: 8, borderRadius: t.radius.full, backgroundColor: t.colors.accent }} /> : null}
    </View>
  );
  return (
    <Sheet open={!!c} onClose={onClose} title={c?.title ?? ''}>
      {c ? (
        <ScrollView style={{ maxHeight: 520 }} contentContainerStyle={{ gap: t.space[4], paddingTop: t.space[2] }}>
          {c.stepLine || c.when ? <Text style={{ color: t.colors.slate, fontSize: t.text.base }}>{c.stepLine || c.when}</Text> : null}
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
              <PillChip pill={c.pill} text={c.pillText} t={t} />
              <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{signsText(c)}</Text>
            </View>
            <Text style={{ color: t.colors.slate, fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base), marginTop: t.space[2] }}>{c.line}</Text>
          </View>
          {c.signs.length ? (
            <View accessibilityLabel={'Signs for ' + c.title} style={{ gap: t.space[3] }}>
              {c.signs.map((s) => (
                <View key={s.id} accessible accessibilityLabel={s.title + ', ' + (s.met ? 'met' : 'not yet') + ', ' + s.where + ', ' + s.from} style={{ flexDirection: 'row', gap: t.space[3] }}>
                  {mark(s.met ? 'met' : 'open')}
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{s.title}</Text>
                    <Text style={{ color: t.colors.slate, fontSize: t.text.sm, marginTop: 2 }}>{s.where}</Text>
                    <Text style={{ color: t.colors.muted, fontSize: t.text.sm, marginTop: 2 }}>{s.from}</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}
          {c.getThere.length ? (
            <View>
              <Text style={micro(t)}>TO GET THERE</Text>
              {c.getThere.map((x) => (
                <Text key={x} style={{ color: t.colors.ink, fontSize: t.text.base, marginBottom: t.space[1] }}>{x}</Text>
              ))}
            </View>
          ) : null}
          {c.trial ? <TrialRow checkId={c.id} trial={c.trial} trials={trials} onProblem={setProblem} /> : null}
          {c.prepDays.length && !added ? (
            look ? (
              <View accessibilityLabel="Your prep" style={{ padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.colors.canvas }}>
                <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{look.summary}</Text>
                {look.lines.map((l) => (
                  <View key={l.text} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: t.space[3], paddingVertical: t.space[1] }}>
                    <Text style={{ flex: 1, color: t.colors.ink, fontSize: t.text.base }}>{l.text}</Text>
                    <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{l.days}</Text>
                  </View>
                ))}
                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: t.space[2], marginTop: t.space[3] }}>
                  <Button label="Not now" variant="quiet" size="sm" onPress={() => setItems(null)} disabled={saving} />
                  <Button label="Add to my plan" size="sm" onPress={addPrep} disabled={saving || !look.workouts} />
                </View>
              </View>
            ) : (
              <View style={{ gap: t.space[1] }}>
                <Button label={asking ? 'Asking the coach…' : 'Build my prep'} variant="outline" size="sm" onPress={buildPrep} disabled={asking} />
                <Text accessibilityLiveRegion="polite" style={{ color: coachNote ? t.colors.danger : t.colors.muted, fontSize: t.text.sm }}>
                  {coachNote || 'A short block for the signs still left, on the days you already train. Uses 1 coach request.'}
                </Text>
              </View>
            )
          ) : null}
          {added ? (
            <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], padding: t.space[3], borderRadius: t.radius.md, borderWidth: 1, borderColor: t.colors.accent, backgroundColor: t.colors.surface }}>
              <Text style={{ flex: 1, color: t.colors.ink, fontSize: t.text.base }}>{'Added to ' + new Set(added.flatMap((x) => x.entryIds)).size + ' workouts.'}</Text>
              <Pressable accessibilityRole="button" onPress={undoPrep} disabled={saving} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.semibold }}>Undo</Text>
              </Pressable>
            </View>
          ) : null}
          {c.moveUp ? (
            <View>
              <Text style={micro(t)}>WHAT CHANGES WHEN YOU MOVE UP</Text>
              <Text style={{ color: t.colors.ink, fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base) }}>{c.moveUp}</Text>
            </View>
          ) : null}
          {c.steps.length ? (
            <View accessibilityLabel="Your steps">
              <Text style={micro(t)}>YOUR STEPS</Text>
              {c.steps.map((s, i) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingVertical: t.space[1] }}>
                  {mark(s.state)}
                  <Text style={{ color: t.colors.ink, fontSize: t.text.base }}>{s.name}</Text>
                </View>
              ))}
            </View>
          ) : null}
          {problem ? <Text accessibilityRole="alert" style={{ color: t.colors.danger, fontSize: t.text.base }}>{problem}</Text> : null}
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: t.space[2] }}>
            <Button label="Close" variant="quiet" size="sm" onPress={onClose} disabled={saving} />
            <Button label="Remove" variant="outline" tone="danger" size="sm" onPress={remove} disabled={saving} />
          </View>
        </ScrollView>
      ) : null}
    </Sheet>
  );
}

/** The weekend's quick check, in the week in review (rule 25): one at a time, with Skip and Save. */
/** A Trial waiting on the calendar (rule 27): its day, which can be moved, or the Trial taken off. */
function TrialRow({ checkId, trial, trials, onProblem }: { checkId: string; trial: { line: string; iso: string }; trials: TrialActions; onProblem: (p: string) => void }) {
  const t = useTheme();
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
    <View accessibilityLabel={trial.line} style={{ padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.colors.accentTint }}>
      <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{trial.line}</Text>
      <Text style={{ color: t.colors.slate, fontSize: t.text.sm, marginTop: t.space[1] }}>A short test, about 15 min. Give each set your best, and the signs you pass count as met.</Text>
      {moving ? (
        <View style={{ marginTop: t.space[3], paddingHorizontal: t.space[3], borderRadius: t.radius.md, borderWidth: 1, borderColor: t.colors.outline, backgroundColor: t.colors.surface }}>
          <Text style={{ color: t.colors.slate, fontSize: t.text.sm, marginTop: t.space[2] }}>Move it to</Text>
          <DateField
            label="Move it to"
            value={trial.iso}
            min={today}
            onChange={(iso) => {
              if (canMoveTrialTo(iso, today)) void run(() => trials.move(checkId, iso));
            }}
          />
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: t.space[2], marginTop: t.space[3] }}>
        <Button variant="outline" size="sm" label={moving ? 'Keep this day' : 'Move it'} disabled={busy} onPress={() => setMoving(!moving)} />
        <Button variant="quiet" size="sm" label="Take it off" busy={busy} onPress={() => void run(() => trials.takeOff(checkId))} />
      </View>
    </View>
  );
}

export function QuickCheckIn({ q, onAnswer }: { q: QuickCheck; onAnswer: (value: number | null) => Promise<boolean> }) {
  const t = useTheme();
  const [text, setText] = useState(String(q.now));
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');
  const key = q.checkId + '|' + q.signId;
  useEffect(() => {
    setText(String(q.now));
    setProblem('');
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = Number(text);
  const valid = text.trim() !== '' && Number.isFinite(n);
  const step = (d: number) => setText(String(Math.max(0, Math.round(((Number.isFinite(n) ? n : 0) + d) * 10) / 10)));
  const unit = q.unit ? ' ' + q.unit : '';
  const answer = async (value: number | null) => {
    setSaving(true);
    const ok = await onAnswer(value);
    setSaving(false);
    if (!ok) setProblem(SAVE_FAILED);
  };
  return (
    <View accessibilityLabel={'Quick check: ' + q.question} style={{ marginTop: t.space[4], backgroundColor: t.colors.surface, borderRadius: t.radius.md, boxShadow: t.elevation.hairline, padding: t.space[3] }}>
      <Text style={{ color: t.colors.accentDeep, fontSize: t.text.sm, fontWeight: t.weight.semibold, textTransform: 'uppercase', letterSpacing: 0.6 }}>{'Quick check · ' + q.eyebrow}</Text>
      <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold, marginTop: t.space[1] }}>{q.question}</Text>
      <Text style={{ color: t.colors.slate, fontSize: t.text.sm, marginTop: t.space[1] }}>{q.last}</Text>
      <StepperRow label={q.question} unit={q.unit || undefined} value={text} onChange={(x) => setText(x.replace(/[^\d.]/g, ''))} onLess={() => step(-1)} onMore={() => step(1)} lessAria={'1' + unit + ' less'} moreAria={'1' + unit + ' more'} decimal />
      {problem ? <Text accessibilityRole="alert" style={{ color: t.colors.danger, fontSize: t.text.base, marginTop: t.space[2] }}>{problem}</Text> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: t.space[2], marginTop: t.space[3] }}>
        <Button label="Skip" variant="quiet" size="sm" onPress={() => answer(null)} disabled={saving} />
        <Button label="Save" size="sm" onPress={() => answer(n)} disabled={saving || !valid} />
      </View>
    </View>
  );
}
