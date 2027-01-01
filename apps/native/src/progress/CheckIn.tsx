import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import type { SupabaseClient } from '@supabase/supabase-js';
import { appliedText, buttonFor, CHANGES, changeRequest, KIND_LABELS, lighterTaken, nextWith, planIn, swapOpen, PROBLEMS, undoRequest, type Kind, type LighterMark, type Plan, type Suggestion } from '@moonshot/core/coach/checkIn';
import { plural } from '@moonshot/core/helpers';
import { arrangeSuggestions } from '@moonshot/core/progress/coachDone';
import type { Model } from '@moonshot/core/types';
import { askCheckIn, lighterWeeks, readApplied, readCheckIn, readHidden, readSeen, sendChange, writeApplied, writeHidden, writeSeen, type Applied, type CoachReply } from '../data/coach';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { LighterWeekSheet, rangeText } from './LighterWeek';
import { useTheme } from '../ui/theme';

// The weekly check-in on Progress, as the web's card (coach spec, rules 1–9): this week's check-in from the server,
// compact with the rest opening in place, Not now (kept for the week on this phone), done suggestions folded away, and
// Refresh. Each change is worked out from the plan on the phone (@moonshot/core/coach/checkIn), so a button is only
// offered where it does something, with its count. Make this change opens a sheet with the before and after; one more
// tap saves it through the server (/api/coach/change), and Undo puts it back (kept for the week on this phone). A
// lighter week opens its own sheet (LighterWeek.tsx), with Undo the same way. A swap opens the next workout with that
// exercise in the phone's Edit, with Add exercise open on the coach's pick.

type Theme = ReturnType<typeof useTheme>;
type Token = () => Promise<string | null>;

export const dayText = (iso: string, weekday = false) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { ...(weekday ? { weekday: 'short' as const } : {}), month: 'short', day: 'numeric' });
};
const checkedOn = (iso: string) => {
  const dt = new Date(iso);
  return isNaN(dt.getTime()) ? '' : 'Checked in ' + dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
};

const kindColor = (t: Theme, kind: Kind) => {
  const c = t.colors as unknown as Record<string, string>;
  return kind === 'longer_hold' || kind === 'add' ? c.tealDeep : kind === 'move_day' || kind === 'swap' || kind === 'lighter_week' ? c.periwinkleDeep : kind === 'keep' ? c.goldDeep : t.colors.accentDeep;
};

/** The moon in the gem's colors, beside the card's name. */
function Mark({ t }: { t: Theme }) {
  const c = t.colors as unknown as Record<string, string>;
  return (
    <Svg width={36} height={36} viewBox="0 0 36 36" importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id="coachGem" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={t.colors.accent} />
          <Stop offset="0.5" stopColor={c.periwinkle} />
          <Stop offset="1" stopColor={c.teal} />
        </LinearGradient>
      </Defs>
      <Circle cx={18} cy={18} r={18} fill="url(#coachGem)" />
      <Path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" transform="translate(7.5 7.5) scale(0.875)" stroke={t.colors.surface} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

export function CheckInCard({ model, idToken, db, todayIso, reload }: { model: Model; idToken: Token; db: SupabaseClient; todayIso: string; reload: () => Promise<unknown> }) {
  const t = useTheme();
  const router = useRouter();
  const [reply, setReply] = useState<CoachReply | null>(null);
  const [seen, setSeen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [hidden, setHidden] = useState<number[]>([]);
  const [showDone, setShowDone] = useState(false);
  const [open, setOpen] = useState(false);
  const [marks, setMarks] = useState<LighterMark[]>([]);
  const [applied, setApplied] = useState<Record<number, Applied>>({});
  // Changes made during this visit: they keep their tick and Undo in place until leaving Progress.
  const [appliedNow, setAppliedNow] = useState<number[]>([]);
  const [sheet, setSheet] = useState<{ i: number; s: Suggestion; plan: Plan } | null>(null);
  const [saving, setSaving] = useState(false);
  const [sheetProblem, setSheetProblem] = useState<string | null>(null);
  const [refreshAsk, setRefreshAsk] = useState(false);
  // A lighter week suggestion: its own sheet, with which week and how light.
  const [lighter, setLighter] = useState<{ i: number; s: Suggestion } | null>(null);
  const [marksRun, setMarksRun] = useState(0);

  useEffect(() => {
    void readSeen().then(setSeen);
    let live = true;
    void readCheckIn(idToken, todayIso).then(async (r) => {
      if (!live) return;
      setReply(r);
      void writeSeen(r.state === 'ok');
      if (r.checkIn) {
        setHidden(await readHidden(r.checkIn.weekStart));
        setApplied(await readApplied(r.checkIn.weekStart));
      }
    });
    return () => {
      live = false;
    };
  }, [idToken, todayIso]);

  // Lighter weeks taken on any device: a lighter week suggestion for a week already lighter is done.
  useEffect(() => {
    if (reply?.state !== 'ok') return;
    void lighterWeeks(db)
      .then((list) => list && setMarks(list))
      .catch(() => undefined);
  }, [reply?.state, db, marksRun]);

  const check = reply?.checkIn ?? null;
  // What each change would do, from the plan on the phone; worked out again whenever the plan changes.
  const plans = useMemo(() => {
    const out: Record<number, Plan> = {};
    check?.suggestions.forEach((s, i) => {
      if (CHANGES.includes(s.kind)) out[i] = planIn(model, s, todayIso);
    });
    return out;
  }, [check, model, todayIso]);

  const ask = useCallback(async () => {
    setAsking(true);
    setProblem(null);
    const r = await askCheckIn(idToken, todayIso);
    if (r.state === 'ok' && r.checkIn) {
      setReply(r);
      setHidden(await readHidden(r.checkIn.weekStart));
      // A fresh check-in has new suggestions: what was changed from the last one no longer lines up.
      setApplied({});
      setAppliedNow([]);
      void writeApplied(r.checkIn.weekStart, {});
      setShowDone(false);
    } else {
      setProblem(PROBLEMS[r.state] ?? PROBLEMS.error);
      setReply((old) => (old ? { ...old, left: r.left ?? old.left } : old));
    }
    setAsking(false);
  }, [idToken, todayIso]);

  if (!reply)
    return seen ? (
      <View accessibilityLabel="Weekly check-in" accessibilityState={{ busy: true }} style={[card(t), { minHeight: 200 }]}>
        <Text style={{ color: t.colors.muted, fontSize: t.text.base }}>Loading your check-in…</Text>
      </View>
    ) : null;
  // Off, not set up, or not turned on for this person: no card at all.
  if (reply.state !== 'ok') return null;
  const left = reply.left ?? 0;

  // Done suggestions leave the card (rule 7).
  const arranged = arrangeSuggestions(
    check
      ? check.suggestions.map((s, i) => ({
          kind: s.kind,
          applied: !!applied[i],
          appliedNow: appliedNow.includes(i),
          alreadyInPlan: plans[i]?.kind === 'none' && !!(plans[i] as { done?: boolean }).done,
          lighterTaken: s.kind === 'lighter_week' && lighterTaken(marks, s, todayIso),
          swapGone: s.kind === 'swap' && !!s.exercise && !nextWith(model, s.exercise, todayIso),
        }))
      : [],
    hidden,
    showDone,
  );
  const shown = check ? arranged.shown.map((i) => ({ s: check.suggestions[i], i })) : [];
  const doneHere = arranged.folded.length;
  // Folded: the first suggestion to act on (a "keep it" needs nothing), else the first.
  const first = shown.find(({ s, i }) => !applied[i] && s.kind !== 'keep') ?? shown[0];
  const list = open || !first ? shown : [first];
  const more = shown.length - list.length;
  const showSummary = open || shown.length <= 1;
  const hiddenHere = check ? hidden.filter((i) => i < check.suggestions.length).length : 0;

  const setAside = (next: number[]) => {
    if (!check) return;
    setHidden(next);
    void writeHidden(check.weekStart, next);
  };
  // A swap: the next workout with that exercise, opened in Edit (over its workout page, as the web opens it over the
  // day) with Add exercise open and the coach's pick searched for. The old one is removed from its row as usual.
  const openEdit = (s: Suggestion) => {
    const to = swapOpen(model, s, todayIso);
    if (!to) return;
    router.push({ pathname: '/workout/[id]', params: { id: to.entryId } });
    router.push({ pathname: '/edit/[id]', params: to.pick ? { id: to.entryId, pick: to.pick } : { id: to.entryId } });
  };
  const day = (iso: string) => dayText(iso, true);

  const markApplied = (i: number, a: Applied | null) => {
    if (!check) return;
    const next = { ...applied };
    if (a) next[i] = a;
    else delete next[i];
    setApplied(next);
    if (a) setAppliedNow((now) => (now.includes(i) ? now : [...now, i]));
    void writeApplied(check.weekStart, next);
  };

  const confirm = async () => {
    const req = sheet ? changeRequest(sheet.plan, todayIso) : null;
    if (!sheet || !req) return;
    setSaving(true);
    setSheetProblem(null);
    const ok = await sendChange(idToken, req.body);
    if (ok) await reload();
    setSaving(false);
    if (!ok) return setSheetProblem('That didn’t save. Check your connection and try again.');
    markApplied(sheet.i, { text: appliedText(sheet.s.kind, sheet.plan, day), undo: req.undo });
    setSheet(null);
  };

  const undoChange = async (i: number) => {
    const before = applied[i];
    if (!before?.undo) return;
    markApplied(i, null);
    const ok = await sendChange(idToken, undoRequest(before.undo, todayIso));
    // Not saved: the change is still there, and so is its Undo.
    if (!ok) return markApplied(i, before);
    if (before.undo.kind === 'lighter') setMarksRun((n) => n + 1);
    await reload();
  };

  const refresh = () => (Object.keys(applied).length ? setRefreshAsk(true) : void ask());

  return (
    <View accessibilityLabel="Weekly check-in" style={card(t)}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
        <Mark t={t} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6 }}>
            WEEKLY CHECK-IN
          </Text>
          {check ? <Text style={{ color: t.colors.muted, fontSize: t.text.sm, marginTop: 2 }}>{checkedOn(check.createdAt)}</Text> : null}
        </View>
      </View>

      <View accessibilityLiveRegion="polite" style={{ gap: t.space[3], marginTop: t.space[4] }}>
        {asking ? (
          <Text style={body(t, 'slate')}>Your coach is reading your last four weeks. This takes about half a minute.</Text>
        ) : check ? (
          <>
            {check.headline ? <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold, lineHeight: t.lineHeight(t.text.lg) }}>{check.headline}</Text> : null}
            {showSummary ? <Text style={body(t, 'ink')}>{check.summary}</Text> : null}
            {arranged.allDone ? <Text style={[body(t, 'ink'), { fontWeight: t.weight.semibold }]}>All done for this week.</Text> : null}
            {list.map(({ s, i }) => {
              const p = plans[i];
              return (
                <View key={i} style={{ backgroundColor: t.colors.mist, borderRadius: t.radius.md, padding: t.space[3], gap: t.space[1] }}>
                  <Text style={{ color: kindColor(t, s.kind), fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6 }}>
                    {(KIND_LABELS[s.kind] ?? 'Suggestion').toUpperCase()}
                    {s.exercise ? ' · ' + s.exercise : s.workout ? ' · ' + s.workout : ''}
                  </Text>
                  <Text style={body(t, 'ink')}>{s.text}</Text>
                  {applied[i] ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[3], marginTop: t.space[1] }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2] }}>
                        <View importantForAccessibility="no-hide-descendants" style={{ width: 22, height: 22, borderRadius: t.radius.full, backgroundColor: t.colors.accent, alignItems: 'center', justifyContent: 'center' }}>
                          <Text style={{ color: t.colors.surface, fontSize: t.text.sm, fontWeight: t.weight.bold }}>✓</Text>
                        </View>
                        <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{applied[i].text}</Text>
                      </View>
                      {applied[i].undo ? (
                        <Pressable accessibilityRole="button" accessibilityLabel={'Undo: ' + applied[i].text} onPress={() => void undoChange(i)} hitSlop={12} style={{ minHeight: 44, justifyContent: 'center' }}>
                          <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.semibold, textDecorationLine: 'underline' }}>Undo</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : s.kind !== 'keep' ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2], marginTop: t.space[1] }}>
                      {CHANGES.includes(s.kind) ? (
                        p?.kind === 'none' ? (
                          <Text style={[body(t, 'muted'), { marginRight: t.space[2] }]}>{p.short}</Text>
                        ) : p ? (
                          <Button
                            size="sm"
                            label={buttonFor(p, day)}
                            onPress={() => {
                              setSheet({ i, s, plan: p });
                              setSheetProblem(null);
                            }}
                          />
                        ) : null
                      ) : s.kind === 'lighter_week' ? (
                        lighterTaken(marks, s, todayIso) ? (
                          <Text style={[body(t, 'muted'), { marginRight: t.space[2] }]}>Already a lighter week</Text>
                        ) : (
                          <Button size="sm" label="Make a week lighter" onPress={() => setLighter({ i, s })} />
                        )
                      ) : s.kind === 'swap' ? (
                        swapOpen(model, s, todayIso) ? (
                          <Button size="sm" label={swapOpen(model, s, todayIso)!.label} onPress={() => openEdit(s)} />
                        ) : (
                          <Text style={[body(t, 'muted'), { marginRight: t.space[2] }]}>Not in your upcoming workouts</Text>
                        )
                      ) : null}
                      <Button size="sm" variant="quiet" label="Not now" onPress={() => setAside([...hidden, i])} />
                    </View>
                  ) : null}
                </View>
              );
            })}
            {more > 0 || (open && shown.length > 1) ? (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                onPress={() => setOpen(!open)}
                style={({ pressed }) => ({ minHeight: 44, alignItems: 'center', justifyContent: 'center', borderTopWidth: 1, borderTopColor: t.colors.line, opacity: pressed ? 0.7 : 1 })}
              >
                <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.semibold }}>
                  {open ? 'Show less ⌃' : (more === 1 ? '1 more suggestion' : more + ' more suggestions') + ' ⌄'}
                </Text>
              </Pressable>
            ) : null}
          </>
        ) : (
          <Text style={body(t, 'slate')}>Your coach looks over your last four weeks, set by set, and suggests what to change next week. Nothing changes until you confirm it.</Text>
        )}
        {problem ? (
          <View accessibilityRole="alert" style={{ borderRadius: t.radius.md, borderWidth: 1, borderColor: t.colors.danger, padding: t.space[3] }}>
            <Text style={{ color: t.colors.danger, fontSize: t.text.base }}>{problem}</Text>
          </View>
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2], marginTop: t.space[4] }}>
        {check ? (
          <Button size="sm" variant="quiet" label={asking ? 'Checking in…' : 'Refresh'} onPress={refresh} disabled={asking || left < 1} />
        ) : (
          <Button label={asking ? 'Checking in…' : 'Get this week’s check-in'} onPress={ask} disabled={asking || left < 1} />
        )}
        {/* Said only when it's about to matter: one left, or none. */}
        {left <= 1 ? <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>{left < 1 ? 'No coach requests left today' : '1 coach request left today'}</Text> : null}
        <View style={{ flex: 1 }} />
        {check && doneHere > 0 && !showDone ? (
          <Button
            size="sm"
            variant="quiet"
            label={doneHere + ' done · Show'}
            onPress={() => {
              setShowDone(true);
              setOpen(true);
            }}
          />
        ) : null}
        {check && hiddenHere > 0 ? (
          <Button
            size="sm"
            variant="quiet"
            label={hiddenHere + ' set aside · Show'}
            onPress={() => {
              setAside([]);
              setOpen(true);
            }}
          />
        ) : null}
      </View>

      <Sheet open={refreshAsk} onClose={() => setRefreshAsk(false)} title="Get a new check-in?">
        <Text style={[body(t, 'slate'), { marginTop: t.space[3] }]}>
          You made {plural(Object.keys(applied).length, 'change')} from this check-in. A new one replaces it and uses one of today’s coach requests. Your changes stay in your plan, but you won’t be able to undo them from here.
        </Text>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: t.space[2], marginTop: t.space[5] }}>
          <Button variant="quiet" label="Cancel" onPress={() => setRefreshAsk(false)} />
          <Button
            label="Get a new one"
            onPress={() => {
              setRefreshAsk(false);
              void ask();
            }}
          />
        </View>
      </Sheet>

      {lighter ? (
        <LighterWeekSheet
          idToken={idToken}
          todayIso={todayIso}
          startOn={lighter.s.change?.from_date ?? null}
          onClose={() => setLighter(null)}
          onDone={(a) => {
            markApplied(lighter.i, { text: rangeText(a.from, a.to) + ' is a lighter week', undo: a.undo });
            setLighter(null);
            setMarksRun((n) => n + 1);
            void reload();
          }}
        />
      ) : null}

      {sheet ? <ChangeSheet sheet={sheet} saving={saving} problem={sheetProblem} onClose={() => !saving && setSheet(null)} onConfirm={() => void confirm()} t={t} /> : null}
    </View>
  );
}

/** Make this change: the before and after (each run of weeks when the plan steps up week by week), which upcoming
 * workouts it changes, and one more tap to save it. */
/** Make this change's sheet. A change from Claude (assistant-plans spec, rules 51–52) shows it with "from Claude", Claude's
 * reason and Ask Claude for changes (`aside`, `extra`), Don't keep it in place of Cancel, and, when the calendar has
 * changed so it would do nothing, why, with only Don't keep it. */
export function ChangeSheet({
  sheet,
  saving,
  problem,
  onClose,
  onConfirm,
  t,
  aside,
  extra,
  cancel,
}: {
  sheet: { s: Suggestion; plan: Plan };
  saving: boolean;
  problem: string | null;
  onClose: () => void;
  onConfirm: () => void;
  t: Theme;
  aside?: string;
  extra?: ReactNode;
  cancel?: { label: string; onPress: () => void };
}) {
  const { s, plan: p } = sheet;
  const title = s.kind === 'move_day' ? s.workout ?? 'Move a day' : s.kind === 'add' ? 'Add ' + (s.change?.new_exercise ?? 'an exercise') : s.exercise ?? 'Make this change';
  const cancelButton = <Button variant="quiet" label={cancel?.label ?? 'Cancel'} onPress={cancel?.onPress ?? onClose} disabled={saving} />;
  const head = aside ? <Text style={[body(t, 'muted'), { marginTop: t.space[1] }]}>{aside}</Text> : null;
  if (p.kind === 'none') {
    if (!cancel) return null;
    return (
      <Sheet open onClose={onClose} title={title}>
        {head}
        <View style={{ gap: t.space[3], marginTop: t.space[3] }}>
          <Text style={body(t, 'slate')}>{p.why}</Text>
          {extra}
          {problem ? <Text accessibilityRole="alert" style={{ color: t.colors.danger, fontSize: t.text.base }}>{problem}</Text> : null}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: t.space[5] }}>{cancelButton}</View>
      </Sheet>
    );
  }
  const span = (dates: string[]) => (dates.length === 1 ? dayText(dates[0]) : dayText(dates[0]) + ' to ' + dayText(dates[dates.length - 1]));
  const steps = p.kind === 'exercise' && p.steps.length > 1 ? p.steps : null;
  return (
    <Sheet open onClose={onClose} title={title}>
      {head}
      <View accessibilityLiveRegion="polite" style={{ gap: t.space[3], marginTop: t.space[3] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: t.colors.mist, borderRadius: t.radius.md, padding: t.space[3] }}>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6 }}>{steps ? 'NEXT WORKOUT' : 'NOW'}</Text>
            <Text style={{ color: t.colors.muted, fontSize: t.text.xl, fontWeight: t.weight.bold }}>{p.kind === 'move' ? dayText(p.from, true) : p.before}</Text>
          </View>
          <Text importantForAccessibility="no" style={{ color: t.colors.muted, fontSize: t.text.xl }}>→</Text>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6 }}>NEW</Text>
            <Text style={{ color: t.colors.accentDeep, fontSize: t.text.xl, fontWeight: t.weight.bold }}>{p.kind === 'move' ? dayText(p.to, true) : p.after}</Text>
          </View>
        </View>
        {steps && p.kind === 'exercise' ? (
          <View>
            <Text style={[body(t, 'ink'), { fontWeight: t.weight.semibold }]}>
              {(s.kind === 'lighter' ? 'Every week goes down ' : 'Every week goes up ') + p.by + ', so your plan keeps its steps:'}
            </Text>
            {steps.map((st, k) => (
              <View key={k} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: t.space[3], paddingVertical: t.space[2], borderTopWidth: k ? 1 : 0, borderTopColor: t.colors.line }}>
                <Text style={body(t, 'slate')}>{st.from === st.to ? dayText(st.from, true) : dayText(st.from) + ' to ' + dayText(st.to)}</Text>
                <Text style={body(t, 'ink')}>
                  {st.before} → <Text style={{ fontWeight: t.weight.bold }}>{st.after}</Text>
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        <Text style={body(t, 'slate')}>
          {p.kind === 'move'
            ? 'Only this one workout moves. The rest of your plan stays where it is.'
            : p.kind === 'add'
              ? `${p.exercise.name}, ${p.exercise.sets}, goes at the end of ${p.workout} in ${plural(p.entryIds.length, 'upcoming workout')} (${span(p.dates)}). Workouts you’ve done keep what they had.`
              : `In ${plural(p.count, 'upcoming workout')} (${p.workouts.join(', ')}), ${span(p.dates)}. Workouts you’ve done keep what they had.`}
        </Text>
        {extra}
        {problem ? (
          <View accessibilityRole="alert" style={{ borderRadius: t.radius.md, borderWidth: 1, borderColor: t.colors.danger, padding: t.space[3] }}>
            <Text style={{ color: t.colors.danger, fontSize: t.text.base }}>{problem}</Text>
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: t.space[2], marginTop: t.space[5] }}>
        {cancelButton}
        <Button
          label={saving ? 'Saving…' : p.kind === 'move' ? 'Move it' : p.kind === 'add' ? 'Add to ' + plural(p.entryIds.length, 'workout') : 'Change ' + plural(p.count, 'workout')}
          busy={saving}
          disabled={saving}
          onPress={onConfirm}
        />
      </View>
    </Sheet>
  );
}

const card = (t: Theme) => ({ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[4] }) as const;
const body = (t: Theme, tone: 'ink' | 'slate' | 'muted') => ({ color: t.colors[tone], fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base) }) as const;
