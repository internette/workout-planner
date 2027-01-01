import { useState } from 'react';
import { Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { addProblem, blankQuick, checkFromDraft, coachTrouble, COACH_FAILED, MAX_QUICK, requestNote, skillStartLine, weightChoices, weightHint, type AddContext, type QuickDraft } from '@moonshot/core/readiness/add';
import { signFrom, signTitle, type Check, type CheckType } from '@moonshot/core/readiness/readiness';
import { SKILLS, type Sign, type SkillId } from '@moonshot/core/skills';
import type { PrepItem } from '@moonshot/core/readiness/prep';
import { Button } from '../ui/Button';
import { DateField } from '../ui/DateField';
import { Sheet } from '../ui/Sheet';
import { useTheme } from '../ui/theme';

// Add something to get ready for on the phone, as the web's (progress spec, rule 22; coach spec, rule 41): the next
// step of a skill, a heavier weight, a season or event (with Suggest signs), or something of your own. What's wrong and
// what's saved come from @moonshot/core/readiness/add, as on the web.

type Theme = ReturnType<typeof useTheme>;
const SAVE_FAILED = 'That didn’t save. Try again once you’re back online.';

const KINDS: { type: CheckType; title: string; note: string }[] = [
  { type: 'skill', title: 'The next step of a skill', note: 'Pull-up, push-up, front splits, handstand. Signs come built in.' },
  { type: 'weight', title: 'A heavier weight', note: 'Any lift you’ve logged a weight for.' },
  { type: 'event', title: 'A season or event', note: 'Ski season, a hike, a race, with its date.' },
  { type: 'own', title: 'Something of my own', note: 'Your own signs, checked by you each weekend.' },
];

function Field({ t, label, value, onChange, placeholder, numeric, suffix }: { t: Theme; label: string; value: string; onChange: (x: string) => void; placeholder?: string; numeric?: boolean; suffix?: string }) {
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold, marginBottom: t.space[1] }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, borderWidth: 1, borderColor: t.colors.outline, borderRadius: t.radius.md, paddingHorizontal: t.space[3], backgroundColor: t.colors.surface }}>
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={t.colors.muted}
          keyboardType={numeric ? 'decimal-pad' : 'default'}
          maxLength={numeric ? 6 : 80}
          style={{ flex: 1, color: t.colors.ink, fontSize: t.text.base, padding: 0 }}
        />
        {suffix ? <Text style={{ color: t.colors.muted, fontSize: t.text.base }}>{suffix}</Text> : null}
      </View>
    </View>
  );
}

function ChipPick({ t, label, options, value, onChange }: { t: Theme; label: string; options: { value: string; label: string }[]; value: string; onChange: (v: string) => void }) {
  return (
    <View accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(o.value)} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[3], borderRadius: t.radius.full, borderWidth: 1.5, borderColor: on ? t.colors.accent : t.colors.line, backgroundColor: on ? t.colors.accentTint : t.colors.surface }}>
            <Text style={{ color: on ? t.colors.accentDeep : t.colors.slate, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Your own quick checks, one to four. */
function QuickChecks({ t, list, onChange }: { t: Theme; list: QuickDraft[]; onChange: (list: QuickDraft[]) => void }) {
  const set = (i: number, patch: Partial<QuickDraft>) => onChange(list.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  return (
    <View style={{ gap: t.space[3] }}>
      {list.map((q, i) => (
        <View key={i} accessibilityLabel={'Quick check ' + (i + 1)} style={{ gap: t.space[3], padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.colors.canvas }}>
          <Field t={t} label={'Quick check ' + (i + 1)} value={q.question} placeholder="How long can you hold a wall sit?" onChange={(x) => set(i, { question: x })} />
          <View style={{ flexDirection: 'row', gap: t.space[3] }}>
            <Field t={t} label="Ready at" value={q.target} numeric onChange={(x) => set(i, { target: x.replace(/[^\d.]/g, '') })} />
            <Field t={t} label="Measured in" value={q.unit} placeholder="sec" onChange={(x) => set(i, { unit: x.slice(0, 20) })} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>
            <Text style={{ flex: 1, color: t.colors.ink, fontSize: t.text.base }}>Lower is better</Text>
            <Switch accessibilityLabel="Lower is better" value={q.lower} onValueChange={(lower) => set(i, { lower })} trackColor={{ true: t.colors.accent, false: t.colors.line }} thumbColor={t.colors.surface} />
          </View>
          {list.length > 1 ? <Button label="Remove this check" variant="quiet" size="sm" onPress={() => onChange(list.filter((_, j) => j !== i))} /> : null}
        </View>
      ))}
      {list.length < MAX_QUICK ? <Button label="Add a quick check" variant="outline" size="sm" onPress={() => onChange([...list, blankQuick()])} /> : null}
    </View>
  );
}

export interface CoachAsk {
  /** Asks the coach for signs; the answer's signs, how many requests are left, or what went wrong. */
  (name: string, date: string): Promise<{ signs?: Sign[]; left: number | null; problem: string }>;
}

export function AddCheckSheet({ open, ctx, onClose, onSave, askCoach }: { open: boolean; ctx: AddContext; onClose: () => void; onSave: (check: Omit<Check, 'id'>) => Promise<boolean>; askCoach: CoachAsk }) {
  const t = useTheme();
  const weights = weightChoices(ctx.bests);
  const [type, setType] = useState<CheckType>('skill');
  const [skill, setSkill] = useState<SkillId>('pullup');
  const [lift, setLift] = useState(weights[0] ?? '');
  const [target, setTarget] = useState('');
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [quick, setQuick] = useState<QuickDraft[]>([blankQuick()]);
  const [suggested, setSuggested] = useState<Sign[]>([]);
  const [asking, setAsking] = useState(false);
  const [coachNote, setCoachNote] = useState('');
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');
  const draft = { type, skill, lift, target, name, date, quick, suggested };
  const error = addProblem(draft, ctx);
  const shown = tried && error ? error : '';

  const save = async () => {
    setTried(true);
    if (error) return;
    setSaving(true);
    const ok = await onSave(checkFromDraft(draft, ctx));
    setSaving(false);
    if (ok) onClose();
    else setProblem(SAVE_FAILED);
  };
  const suggest = async () => {
    setAsking(true);
    const a = await askCoach(name.trim(), date).catch(() => ({ signs: undefined, left: null, problem: COACH_FAILED }));
    setAsking(false);
    setCoachNote(a.problem || requestNote(a.left).replace('Uses', 'Used'));
    if (a.signs) setSuggested(a.signs);
  };
  const dateOk = !!date && date >= ctx.today;

  return (
    <Sheet open={open} onClose={onClose} title="What do you want to be ready for?">
      <ScrollView style={{ maxHeight: 560 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: t.space[3], paddingTop: t.space[3] }}>
        {KINDS.map((k) => {
          const on = type === k.type;
          const off = k.type === 'weight' && !weights.length;
          return (
            <View key={k.type} style={{ borderRadius: t.radius.md, borderWidth: on ? 2 : 1, borderColor: on ? t.colors.accent : t.colors.line, padding: t.space[3] }}>
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: on, disabled: off }}
                disabled={off}
                onPress={() => {
                  setType(k.type);
                  setTried(false);
                }}
                style={{ minHeight: 44, opacity: off ? 0.5 : 1 }}
              >
                <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{k.title}</Text>
                <Text style={{ color: t.colors.muted, fontSize: t.text.sm, marginTop: 2 }}>{off ? 'Once you’ve logged a lift with a weight.' : k.note}</Text>
              </Pressable>
              {on && k.type === 'skill' ? (
                <View style={{ gap: t.space[2], marginTop: t.space[3] }}>
                  <ChipPick t={t} label="Skill" options={SKILLS.map((s) => ({ value: s.id, label: s.name }))} value={skill} onChange={(x) => setSkill(x as SkillId)} />
                  <Text style={{ color: t.colors.slate, fontSize: t.text.sm }}>{skillStartLine(skill, ctx.facts).line}</Text>
                </View>
              ) : null}
              {on && k.type === 'weight' ? (
                <View style={{ gap: t.space[3], marginTop: t.space[3] }}>
                  <ChipPick t={t} label="Lift" options={weights.map((n) => ({ value: n, label: n }))} value={lift} onChange={setLift} />
                  <Field t={t} label="Ready for" value={target} numeric suffix="lb" onChange={(x) => setTarget(x.replace(/[^\d.]/g, ''))} />
                  <Text style={{ color: shown ? t.colors.danger : t.colors.slate, fontSize: t.text.sm }}>{shown || weightHint(lift, target, ctx)}</Text>
                </View>
              ) : null}
              {on && (k.type === 'event' || k.type === 'own') ? (
                <View style={{ gap: t.space[3], marginTop: t.space[3] }}>
                  <Field t={t} label="What it is" value={name} placeholder={k.type === 'event' ? 'Ski season' : 'Front splits on blocks'} onChange={(x) => setName(x.slice(0, 40))} />
                  {k.type === 'event' ? (
                    <>
                      <View>
                        <Text style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold, marginBottom: t.space[1] }}>Its date</Text>
                        <View style={{ flexDirection: 'row', minHeight: 48, borderWidth: 1, borderColor: t.colors.outline, borderRadius: t.radius.md, paddingHorizontal: t.space[3] }}>
                          <DateField label="Its date" value={date} onChange={setDate} min={ctx.today} />
                        </View>
                      </View>
                      <View style={{ gap: t.space[1] }}>
                        <Button label={asking ? 'Asking the coach…' : 'Suggest signs'} variant="outline" size="sm" onPress={suggest} disabled={asking || !name.trim() || !dateOk} />
                        <Text accessibilityLiveRegion="polite" style={{ color: coachNote && !coachNote.startsWith('Used') ? t.colors.danger : t.colors.muted, fontSize: t.text.sm }}>{coachNote || 'Uses 1 coach request.'}</Text>
                      </View>
                      {suggested.length ? (
                        <View>
                          <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6, marginBottom: t.space[2] }}>SUGGESTED BY THE COACH</Text>
                          {suggested.map((s) => (
                            <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], paddingVertical: t.space[2], borderTopWidth: 1, borderTopColor: t.colors.line }}>
                              <View style={{ flex: 1, minWidth: 0 }}>
                                <Text style={{ color: t.colors.ink, fontSize: t.text.base }}>{signTitle(s)}</Text>
                                <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{signFrom(s)}</Text>
                              </View>
                              <Button label="Remove" a11y={'Remove ' + signTitle(s)} variant="quiet" size="sm" onPress={() => setSuggested(suggested.filter((x) => x.id !== s.id))} />
                            </View>
                          ))}
                        </View>
                      ) : null}
                    </>
                  ) : null}
                  <QuickChecks t={t} list={quick} onChange={setQuick} />
                </View>
              ) : null}
            </View>
          );
        })}
        {shown && type !== 'weight' ? <Text accessibilityRole="alert" style={{ color: t.colors.danger, fontSize: t.text.base }}>{shown}</Text> : null}
        {problem ? <Text accessibilityRole="alert" style={{ color: t.colors.danger, fontSize: t.text.base }}>{problem}</Text> : null}
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: t.space[2], marginTop: t.space[2] }}>
          <Button label="Cancel" variant="quiet" size="sm" onPress={onClose} disabled={saving} />
          <Button label="Save" size="sm" onPress={save} disabled={saving} />
        </View>
      </ScrollView>
    </Sheet>
  );
}

/** What the server says to Suggest signs or Build my prep, in plain words. */
export async function readAsk(res: Response): Promise<{ signs?: Sign[]; prep?: PrepItem[]; left: number | null; problem: string }> {
  const data = await res.json().catch(() => null);
  const left = typeof data?.left === 'number' ? data.left : null;
  if (data?.state === 'ok') return { signs: data.signs, prep: data.prep, left, problem: '' };
  return { left, problem: coachTrouble(data?.state) };
}
