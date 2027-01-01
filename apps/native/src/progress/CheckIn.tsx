import { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import type { SupabaseClient } from '@supabase/supabase-js';
import { buttonFor, CHANGES, KIND_LABELS, lighterTaken, nextWith, planIn, PROBLEMS, type Kind, type LighterMark, type Plan } from '@moonshot/core/coach/checkIn';
import { arrangeSuggestions } from '@moonshot/core/progress/coachDone';
import type { Model } from '@moonshot/core/types';
import { WEB_URL } from '../api';
import { askCheckIn, lighterWeeks, readCheckIn, readHidden, readSeen, writeHidden, writeSeen, type CoachReply } from '../data/coach';
import { Button } from '../ui/Button';
import { useTheme } from '../ui/theme';

// The weekly check-in on Progress, as the web's card (coach spec, rules 1–9): this week's check-in from the server,
// compact with the rest opening in place, Not now (kept for the week on this phone), done suggestions folded away, and
// Refresh. Each change is worked out from the plan on the phone (@moonshot/core/coach/checkIn), so a button is only
// offered where it does something, with its count. Saving a change, a swap and a lighter week still open the web app.

type Theme = ReturnType<typeof useTheme>;
type Token = () => Promise<string | null>;

const dayText = (iso: string, weekday = false) => {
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

export function CheckInCard({ model, idToken, db, todayIso }: { model: Model; idToken: Token; db: SupabaseClient; todayIso: string }) {
  const t = useTheme();
  const [reply, setReply] = useState<CoachReply | null>(null);
  const [seen, setSeen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [hidden, setHidden] = useState<number[]>([]);
  const [showDone, setShowDone] = useState(false);
  const [open, setOpen] = useState(false);
  const [marks, setMarks] = useState<LighterMark[]>([]);

  useEffect(() => {
    void readSeen().then(setSeen);
    let live = true;
    void readCheckIn(idToken, todayIso).then(async (r) => {
      if (!live) return;
      setReply(r);
      void writeSeen(r.state === 'ok');
      if (r.checkIn) setHidden(await readHidden(r.checkIn.weekStart));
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
  }, [reply?.state, db]);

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
          applied: false,
          appliedNow: false,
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
  const first = shown.find(({ s }) => s.kind !== 'keep') ?? shown[0];
  const list = open || !first ? shown : [first];
  const more = shown.length - list.length;
  const showSummary = open || shown.length <= 1;
  const hiddenHere = check ? hidden.filter((i) => i < check.suggestions.length).length : 0;

  const setAside = (next: number[]) => {
    if (!check) return;
    setHidden(next);
    void writeHidden(check.weekStart, next);
  };
  const web = () => Linking.openURL(WEB_URL + '/progress');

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
                  {s.kind !== 'keep' ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2], marginTop: t.space[1] }}>
                      {CHANGES.includes(s.kind) ? (
                        p?.kind === 'none' ? (
                          <Text style={[body(t, 'muted'), { marginRight: t.space[2] }]}>{p.short}</Text>
                        ) : p ? (
                          // Saving the change is in the web app for now.
                          <Button size="sm" label={buttonFor(p, (iso) => dayText(iso, true))} a11y={buttonFor(p, (iso) => dayText(iso, true)) + ', opens in the web app'} onPress={web} />
                        ) : null
                      ) : s.kind === 'lighter_week' ? (
                        lighterTaken(marks, s, todayIso) ? (
                          <Text style={[body(t, 'muted'), { marginRight: t.space[2] }]}>Already a lighter week</Text>
                        ) : (
                          <Button size="sm" label="Make a week lighter" a11y="Make a week lighter, opens in the web app" onPress={web} />
                        )
                      ) : s.kind === 'swap' ? (
                        s.exercise && nextWith(model, s.exercise, todayIso) ? (
                          <Button size="sm" label={s.change?.new_exercise ? 'Swap in Edit' : 'Open in Edit'} a11y={(s.change?.new_exercise ? 'Swap in Edit' : 'Open in Edit') + ', opens in the web app'} onPress={web} />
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
          <Button size="sm" variant="quiet" label={asking ? 'Checking in…' : 'Refresh'} onPress={ask} disabled={asking || left < 1} />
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
    </View>
  );
}

const card = (t: Theme) => ({ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[4] }) as const;
const body = (t: Theme, tone: 'ink' | 'slate' | 'muted') => ({ color: t.colors[tone], fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base) }) as const;
