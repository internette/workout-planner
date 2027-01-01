import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { SupabaseClient } from '@supabase/supabase-js';
import { KIND_LABELS, sessionsNamed, undoRequest, type Kind, type LighterMark } from '@moonshot/core/coach/checkIn';
import { effortTrend, lighterLine, type CoachLift, type CoachMuscle, type CoachNumbers } from '@moonshot/core/coach/numbers';
import { isoDay, plural } from '@moonshot/core/helpers';
import type { Model } from '@moonshot/core/types';
import { lighterWeeks, readApplied, readHidden, readPast, sendChange, type Applied, type PastCheckIn } from '../data/coach';
import { Card } from '../spellbook/Page';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { LighterWeekSheet, rangeText, type LighterDone } from './LighterWeek';
import { useTheme } from '../ui/theme';

// The coach's numbers on The numbers page, as the web's (coach spec, rules 13–18): Lifts, Muscles (tapping one shows
// what worked it; a low one offers an exercise to add to the next workout that fits, saved through the server, with
// Undo), Effort with Take a lighter week (saved through the server, with Undo) and Past check-ins. Counted on the phone
// by @moonshot/core/coach/numbers.

type Theme = ReturnType<typeof useTheme>;
type Token = () => Promise<string | null>;

// A full bar is 12 sets a week, plenty for one muscle; more just fills it.
const FULL = 12;

const body = (t: Theme, tone: 'ink' | 'slate' | 'muted' = 'slate') => ({ color: t.colors[tone], fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base) }) as const;
const micro = (t: Theme) => ({ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6 }) as const;

/** Lifts: how far each lift has come in four weeks, the ones that moved first. A lift opens its exercise page. */
export function Lifts({ c, openLift }: { c: CoachNumbers; openLift: (l: CoachLift) => (() => void) | null }) {
  const t = useTheme();
  return (
    <Card title="Lifts" aside="First to latest, last 4 weeks">
      {c.lifts.length ? (
        c.lifts.map((l, i) => {
          const open = openLift(l);
          const inner = (
            <>
              <Text style={{ flex: 1, minWidth: 0, color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{l.name}</Text>
              <Text style={{ color: t.colors.ink, fontSize: t.text.base }}>{l.span}</Text>
              <Text style={{ minWidth: 44, textAlign: 'right', color: l.up ? (t.colors as unknown as Record<string, string>).tealDeep : t.colors.slate, fontSize: t.text.base, fontWeight: t.weight.bold }}>{l.change}</Text>
              {open ? <Text importantForAccessibility="no" style={{ color: t.colors.slate, fontSize: t.text.lg }}>›</Text> : null}
            </>
          );
          const style = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: t.space[3], minHeight: 48, borderTopWidth: i ? 1 : 0, borderTopColor: t.colors.line };
          return open ? (
            <Pressable key={l.name} accessibilityRole="button" accessibilityLabel={`Open ${l.name}, ${l.span}, ${l.change}`} onPress={open} style={({ pressed }) => [style, { opacity: pressed ? 0.7 : 1 }]}>
              {inner}
            </Pressable>
          ) : (
            <View key={l.name} style={style}>
              {inner}
            </View>
          );
        })
      ) : (
        <Text style={body(t)}>Lifts with a weight show up here once you’ve done them twice in four weeks.</Text>
      )}
    </Card>
  );
}

function MuscleRow({ m, onOpen, t }: { m: CoachMuscle; onOpen: () => void; t: Theme }) {
  const pct = Math.min(100, (m.perWeek / FULL) * 100);
  const c = t.colors as unknown as Record<string, string>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${m.name}: ${m.perWeek} sets a week${m.low ? ', could use more' : ''}${m.climbing ? ', plus climbing' : ''}`}
      onPress={onOpen}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 44, opacity: pressed ? 0.7 : 1 })}
    >
      <Text style={{ width: 96, color: m.low ? t.colors.accentDeep : t.colors.ink, fontSize: t.text.base, fontWeight: m.low ? t.weight.semibold : t.weight.regular }}>{m.name}</Text>
      <View style={{ flex: 1, flexDirection: 'row', height: 8, borderRadius: t.radius.full, overflow: 'hidden', backgroundColor: m.low ? t.colors.accentTint : t.colors.mist, borderWidth: m.low ? 1.5 : 0, borderColor: t.colors.accent }}>
        <View style={{ width: (pct + '%') as `${number}%`, backgroundColor: t.colors.accent }} />
        {m.climbing ? <View style={{ width: (Math.max(12, 40 - pct * 0.3) + '%') as `${number}%`, backgroundColor: c.periwinkle, opacity: 0.5 }} /> : null}
      </View>
      <Text style={{ width: 36, textAlign: 'right', color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.bold }}>{m.perWeek}</Text>
    </Pressable>
  );
}

/** Muscles: sets a week for each, the ones under the line marked. */
export function Muscles({ c, model, todayIso, idToken, reload }: { c: CoachNumbers; model: Model; todayIso: string; idToken: Token; reload: () => Promise<unknown> }) {
  const t = useTheme();
  const [open, setOpen] = useState<string | null>(null);
  const m = open ? c.muscle(open) : null;
  const c2 = t.colors as unknown as Record<string, string>;
  return (
    <Card title="Muscles" aside="Sets a week, last 4 weeks">
      {!c.hasSets ? (
        <Text style={body(t)}>Finish a lifting workout and the sets each muscle got show up here.</Text>
      ) : (
        <>
          {c.areas.map((a, i) => (
            <View key={a.area} style={{ marginTop: i ? t.space[3] : 0 }}>
              <Text accessibilityRole="header" style={micro(t)}>
                {a.area.toUpperCase()}
              </Text>
              {a.muscles.map((mm) => (
                <MuscleRow key={mm.name} m={mm} t={t} onOpen={() => setOpen(mm.name)} />
              ))}
            </View>
          ))}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: t.space[4], rowGap: t.space[2], marginTop: t.space[3] }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
              <View style={{ width: 14, height: 8, borderRadius: 3, borderWidth: 1.5, borderColor: t.colors.accent, backgroundColor: t.colors.accentTint }} />
              <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>Could use more: under 3 sets a week</Text>
            </View>
            {c.climbs ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
                <View style={{ width: 14, height: 8, borderRadius: 3, backgroundColor: c2.periwinkle, opacity: 0.5 }} />
                <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>Climbing</Text>
              </View>
            ) : null}
          </View>
          {c.climbLine ? <Text style={{ color: t.colors.muted, fontSize: t.text.sm, lineHeight: t.lineHeight(t.text.sm), marginTop: t.space[2] }}>{c.climbLine}</Text> : null}
        </>
      )}
      {m ? <MuscleSheet m={m} model={model} todayIso={todayIso} idToken={idToken} reload={reload} onClose={() => setOpen(null)} /> : null}
    </Card>
  );
}

function MuscleSheet({ m, model, todayIso, idToken, reload, onClose }: { m: CoachMuscle; model: Model; todayIso: string; idToken: Token; reload: () => Promise<unknown>; onClose: () => void }) {
  const t = useTheme();
  const [pick, setPick] = useState(0);
  const [saving, setSaving] = useState(false);
  const [added, setAdded] = useState<{ name: string; entryIds: string[] } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const idea = m.ideas[pick] ?? null;
  const target = m.target;
  // The upcoming sessions of that workout that would get it.
  const entryIds = useMemo(() => (target && idea ? sessionsNamed(model, target.workout, todayIso, idea.name).filter((x) => !x.has).map((x) => x.entryId) : []), [model, target, idea, todayIso]);

  const add = async () => {
    if (!idea || !entryIds.length) return;
    setSaving(true);
    setProblem(null);
    const ok = await sendChange(idToken, { do: 'add', exercise: idea.name, sets: idea.sets, entryIds, todayIso });
    if (ok) await reload();
    setSaving(false);
    if (ok) setAdded({ name: idea.name, entryIds });
    else setProblem('That didn’t save. Check your connection and try again.');
  };
  const undo = async () => {
    if (!added) return;
    const ok = await sendChange(idToken, { do: 'remove', exercise: added.name, entryIds: added.entryIds, todayIso });
    if (!ok) return setProblem('That didn’t undo. Check your connection and try again.');
    setAdded(null);
    await reload();
  };

  const canAdd = m.low && !!idea && !!target && !added;
  return (
    <Sheet open onClose={() => !saving && onClose()} title={m.name}>
      <View accessibilityLiveRegion="polite" style={{ gap: t.space[3], marginTop: t.space[2] }}>
        <Text style={body(t)}>
          {m.line}
          {m.climbing ? ' Climbing works it too.' : ''}
          {m.stretched ? ` Stretched in ${plural(m.stretched, 'session')}.` : ''}
        </Text>
        {m.fedBy.length ? (
          <View>
            <Text style={micro(t)}>WHAT WORKED IT</Text>
            {m.fedBy.map((f) => (
              <View key={f.name} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: t.space[3], paddingVertical: t.space[2], borderTopWidth: 1, borderTopColor: t.colors.line }}>
                <Text style={body(t, 'ink')}>{f.name}</Text>
                <Text style={body(t, 'muted')}>{f.sets}</Text>
              </View>
            ))}
          </View>
        ) : null}
        {m.low && !added ? (
          m.ideas.length && target ? (
            <View accessibilityRole="radiogroup" accessibilityLabel={'Add one to ' + target.workout}>
              <Text style={micro(t)}>{('Add one to ' + target.workout).toUpperCase()}</Text>
              {m.ideas.map((x, k) => (
                <Pressable
                  key={x.name}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: k === pick }}
                  onPress={() => setPick(k)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 44, padding: t.space[2], marginTop: t.space[1], borderRadius: t.radius.md, backgroundColor: k === pick ? t.colors.accentTint : 'transparent' }}
                >
                  <View style={{ width: 18, height: 18, borderRadius: t.radius.full, borderWidth: 2, borderColor: k === pick ? t.colors.accent : t.colors.outline, alignItems: 'center', justifyContent: 'center' }}>
                    {k === pick ? <View style={{ width: 8, height: 8, borderRadius: t.radius.full, backgroundColor: t.colors.accent }} /> : null}
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{x.name}</Text>
                    <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{[x.sets, x.equipment && x.equipment.length ? x.equipment.join(', ') : 'Bodyweight'].filter(Boolean).join(' · ')}</Text>
                  </View>
                </Pressable>
              ))}
              <Text style={{ color: t.colors.muted, fontSize: t.text.sm, lineHeight: t.lineHeight(t.text.sm), marginTop: t.space[2] }}>
                It goes at the end of {target.workout} in every upcoming one, from {isoDay(target.date)}. Workouts you’ve done keep what they had.
              </Text>
            </View>
          ) : (
            <Text style={body(t)}>{m.ideas.length ? 'No upcoming workout works this area yet.' : 'Nothing in your Spellbook works it yet.'}</Text>
          )
        ) : null}
        {added ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: t.space[2], borderRadius: t.radius.md, borderWidth: 1, borderColor: t.colors.accent, backgroundColor: t.colors.accentTint, padding: t.space[3] }}>
            <Text style={body(t, 'ink')}>
              Added {added.name} to {plural(added.entryIds.length, 'workout')}.
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel={'Undo: added ' + added.name} onPress={() => void undo()} hitSlop={12} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.semibold, textDecorationLine: 'underline' }}>Undo</Text>
            </Pressable>
          </View>
        ) : null}
        {problem ? (
          <View accessibilityRole="alert" style={{ borderRadius: t.radius.md, borderWidth: 1, borderColor: t.colors.danger, padding: t.space[3] }}>
            <Text style={{ color: t.colors.danger, fontSize: t.text.base }}>{problem}</Text>
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: t.space[2], marginTop: t.space[5] }}>
        <Button variant="quiet" label={canAdd ? 'Not now' : 'Close'} onPress={onClose} disabled={saving} />
        {canAdd ? <Button label={saving ? 'Adding…' : entryIds.length ? 'Add to ' + plural(entryIds.length, 'workout') : 'Already there'} busy={saving} disabled={saving || !entryIds.length} onPress={() => void add()} /> : null}
      </View>
    </Sheet>
  );
}

/** Effort: how hard each of the last four weeks felt, which way it's heading, and Take a lighter week. */
export function Effort({ c, db, todayIso, idToken, reload }: { c: CoachNumbers; db: SupabaseClient; todayIso: string; idToken: Token; reload: () => Promise<unknown> }) {
  const t = useTheme();
  const [marks, setMarks] = useState<LighterMark[]>([]);
  const [open, setOpen] = useState(false);
  const [applied, setApplied] = useState<LighterDone | null>(null);
  const [undoing, setUndoing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [readRun, setReadRun] = useState(0);
  useEffect(() => {
    let live = true;
    void lighterWeeks(db)
      .then((list) => live && list && setMarks(list))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [db, readRun]);
  const undo = async () => {
    if (!applied) return;
    setUndoing(true);
    setProblem(null);
    const ok = await sendChange(idToken, undoRequest(applied.undo, todayIso));
    setUndoing(false);
    if (!ok) return setProblem('That didn’t undo. Check your connection and try again.');
    setApplied(null);
    setMarks((list) => list.filter((m) => m.id !== applied.undo.markId));
    setReadRun((n) => n + 1);
    await reload();
  };
  const trend = effortTrend(c.effort);
  const { line, ahead } = lighterLine(marks, todayIso, rangeText);
  const c2 = t.colors as unknown as Record<string, string>;
  return (
    <Card title="Effort" aside="Average, 1 easy to 5 all-out">
      {c.hasEffort ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: t.space[3] }}>
          {c.effort.map((w) => (
            <View key={w.label} accessible accessibilityLabel={`${w.label}: ${w.avg ?? 'no entries'}`} style={{ flex: 1, alignItems: 'center' }}>
              <View style={{ alignSelf: 'stretch', height: w.avg ? w.avg * 14 : 2, backgroundColor: w.avg ? c2.periwinkle : t.colors.line, borderTopLeftRadius: 6, borderTopRightRadius: 6 }} />
              <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.bold, marginTop: t.space[1] }}>{w.avg ?? '–'}</Text>
              <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{w.label}</Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={body(t)}>Write how hard a workout felt in the Chronicle and each week’s average shows up here.</Text>
      )}
      <Text style={[body(t), { marginTop: t.space[4] }]}>{(trend ? trend + ' ' : '') + line}</Text>
      <View accessibilityLiveRegion="polite" style={{ marginTop: t.space[3] }}>
        {applied ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3] }}>
            <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.semibold }}>Made {plural(applied.count, 'workout')} lighter</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Undo the lighter week" disabled={undoing} onPress={() => void undo()} hitSlop={12} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.semibold, textDecorationLine: 'underline' }}>{undoing ? 'Undoing…' : 'Undo'}</Text>
            </Pressable>
          </View>
        ) : ahead ? null : (
          <Button variant="outline" label="Take a lighter week" onPress={() => setOpen(true)} />
        )}
      </View>
      {problem ? (
        <View accessibilityRole="alert" style={{ borderRadius: t.radius.md, borderWidth: 1, borderColor: t.colors.danger, padding: t.space[3], marginTop: t.space[3] }}>
          <Text style={{ color: t.colors.danger, fontSize: t.text.base }}>{problem}</Text>
        </View>
      ) : null}
      {open ? (
        <LighterWeekSheet
          idToken={idToken}
          todayIso={todayIso}
          why="Same workouts on the same days, just easier, so your body can catch up. Nothing else in your plan moves."
          onClose={() => setOpen(false)}
          onDone={(a) => {
            setApplied(a);
            setOpen(false);
            setReadRun((n) => n + 1);
            void reload();
          }}
        />
      ) : null}
    </Card>
  );
}

/** Past check-ins: the latest of each earlier week, and what became of each suggestion (as kept on this phone). */
export function PastCheckIns({ idToken, todayIso }: { idToken: Token; todayIso: string }) {
  const t = useTheme();
  const [past, setPast] = useState<{ p: PastCheckIn; applied: Record<number, Applied>; hidden: number[] }[] | null>(null);
  useEffect(() => {
    let live = true;
    void readPast(idToken, todayIso).then(async (list) => {
      const rows = await Promise.all(list.map(async (p) => ({ p, applied: await readApplied(p.weekStart), hidden: await readHidden(p.weekStart) })));
      if (live) setPast(rows);
    });
    return () => {
      live = false;
    };
  }, [idToken, todayIso]);
  if (!past || !past.length) return null;
  return (
    <Card title="Past check-ins">
      {past.map(({ p, applied, hidden }, i) => (
        <View key={p.weekStart} style={{ paddingVertical: t.space[3], borderTopWidth: i ? 1 : 0, borderTopColor: t.colors.line }}>
          <Text style={micro(t)}>{('Week of ' + isoDay(p.weekStart)).toUpperCase()}</Text>
          {p.headline ? <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.bold, marginTop: t.space[1] }}>{p.headline}</Text> : null}
          {p.suggestions.map((s, k) => (
            <Text key={k} style={{ color: t.colors.slate, fontSize: t.text.sm, lineHeight: t.lineHeight(t.text.sm), marginTop: t.space[1] }}>
              {KIND_LABELS[s.kind as Kind] ?? 'Suggestion'}
              {s.exercise ? ' · ' + s.exercise : s.workout ? ' · ' + s.workout : ''}
              {' — '}
              {applied[k] ? applied[k].text : hidden.includes(k) ? 'set aside' : s.kind === 'keep' ? 'kept' : 'not changed'}
            </Text>
          ))}
        </View>
      ))}
    </Card>
  );
}
