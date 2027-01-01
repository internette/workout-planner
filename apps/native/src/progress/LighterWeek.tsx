import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { lighterChoices, type Undo } from '@moonshot/core/coach/checkIn';
import { plural } from '@moonshot/core/helpers';
import { lighterPlan, takeLighter, type LighterPlan } from '../data/coach';
import { Button } from '../ui/Button';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Sheet } from '../ui/Sheet';
import { useTheme } from '../ui/theme';

// The lighter week sheet, as the web's (coach spec, rule 18): which week, how light, and every lift that changes,
// before and after. One tap saves it through the server. Opened from Take a lighter week under Effort and from the
// check-in's Lighter week suggestion (on the coach's week).

type Token = () => Promise<string | null>;
type Which = 'rest' | 'next';

const shortDay = (iso: string, weekday = false) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { ...(weekday ? { weekday: 'short' as const } : {}), month: 'short', day: 'numeric' });
};
/** "Dec 14–20", "Dec 28 – Jan 3", "Dec 12" */
export const rangeText = (from: string, to: string) =>
  from === to ? shortDay(from) : from.slice(0, 7) === to.slice(0, 7) ? shortDay(from) + '–' + Number(to.slice(8, 10)) : shortDay(from) + ' – ' + shortDay(to);

/** What was saved: the week, how many workouts, and what Undo needs. */
export type LighterDone = { from: string; to: string; count: number; undo: Extract<Undo, { kind: 'lighter' }> };

export function LighterWeekSheet({ idToken, todayIso, startOn, why, onClose, onDone }: { idToken: Token; todayIso: string; startOn?: string | null; why?: string; onClose: () => void; onDone: (a: LighterDone) => void }) {
  const t = useTheme();
  const weeks = lighterChoices(todayIso);
  const [which, setWhich] = useState<Which>(startOn && startOn <= weeks.rest.to ? 'rest' : 'next');
  const [mode, setMode] = useState<'sets' | 'full'>('full');
  const [plan, setPlan] = useState<LighterPlan | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const range = weeks[which];

  useEffect(() => {
    let live = true;
    setPlan(null);
    setFailed(false);
    void lighterPlan(idToken, range.from, range.to, mode, todayIso).then((p) => {
      if (!live) return;
      if (p) setPlan(p);
      else setFailed(true);
    });
    return () => {
      live = false;
    };
  }, [idToken, range.from, range.to, mode, todayIso]);

  const count = plan?.sessions.length ?? 0;
  const lifts = plan ? plan.sessions.reduce((n, s) => n + s.changes.length, 0) : 0;
  const confirm = async () => {
    if (!count) return;
    setSaving(true);
    setProblem(null);
    const r = await takeLighter(idToken, range.from, range.to, mode, todayIso);
    setSaving(false);
    if (!r) return setProblem('That didn’t save. Check your connection and try again.');
    onDone({ from: range.from, to: range.to, count: r.count, undo: { kind: 'lighter', markId: r.markId, patches: r.undo } });
  };

  const nextLabel = 'Next week · ' + rangeText(weeks.next.from, weeks.next.to);
  const body = { color: t.colors.slate, fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base) } as const;
  const micro = { color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6, marginBottom: t.space[1] } as const;
  return (
    <Sheet open onClose={() => !saving && onClose()} title={'Make ' + rangeText(range.from, range.to) + ' lighter'}>
      <View accessibilityLiveRegion="polite" style={{ gap: t.space[3], marginTop: t.space[3] }}>
        {why ? <Text style={body}>{why}</Text> : null}
        <View>
          <Text style={micro}>WHICH WEEK</Text>
          <SegmentedControl label="Which week" options={['Rest of this week', nextLabel]} value={which === 'rest' ? 'Rest of this week' : nextLabel} onChange={(x) => setWhich(x === nextLabel ? 'next' : 'rest')} />
        </View>
        <View>
          <Text style={micro}>HOW LIGHT</Text>
          <SegmentedControl label="How light" options={['One set fewer', '⅔ weight, one set fewer']} value={mode === 'sets' ? 'One set fewer' : '⅔ weight, one set fewer'} onChange={(x) => setMode(x === 'One set fewer' ? 'sets' : 'full')} />
        </View>
        {failed ? (
          <Text style={body}>Your workouts couldn’t be read just now. Try again in a moment.</Text>
        ) : !plan ? (
          <Text style={body}>Looking at that week’s workouts…</Text>
        ) : !count ? (
          <Text style={body}>{plan.same.length ? 'Nothing to make lighter that week: it only has workouts that stay the same (' + plan.same.join(', ') + ').' : 'There are no lifting workouts left that week.'}</Text>
        ) : (
          <>
            {plan.sessions.map((s) => (
              <View key={s.entryId} style={{ paddingVertical: t.space[2], borderTopWidth: 1, borderTopColor: t.colors.line }}>
                <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.bold }}>
                  {shortDay(s.date, true)} · {s.workout}
                </Text>
                {s.changes.map((c) => (
                  <View key={c.name} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: t.space[3] }}>
                    <Text style={{ color: t.colors.slate, fontSize: t.text.sm }}>{c.name}</Text>
                    <Text style={{ color: t.colors.ink, fontSize: t.text.sm }}>
                      <Text style={{ color: t.colors.muted, textDecorationLine: 'line-through' }}>{c.before}</Text> → <Text style={{ fontWeight: t.weight.bold }}>{c.after}</Text>
                    </Text>
                  </View>
                ))}
              </View>
            ))}
            <Text style={{ color: t.colors.slate, fontSize: t.text.sm, lineHeight: t.lineHeight(t.text.sm) }}>
              {plural(lifts, 'lift')} in {plural(count, 'workout')}. {plan.same.length ? plan.same.join(', ') + ' stay the same, and so do timed holds. ' : 'Timed holds stay the same. '}
              The week after goes back to your plan.
            </Text>
          </>
        )}
        {problem ? (
          <View accessibilityRole="alert" style={{ borderRadius: t.radius.md, borderWidth: 1, borderColor: t.colors.danger, padding: t.space[3] }}>
            <Text style={{ color: t.colors.danger, fontSize: t.text.base }}>{problem}</Text>
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: t.space[2], marginTop: t.space[5] }}>
        <Button variant="quiet" label={plan && !count ? 'Close' : 'Not now'} onPress={onClose} disabled={saving} />
        {count ? <Button label={saving ? 'Saving…' : 'Make ' + plural(count, 'workout') + ' lighter'} busy={saving} disabled={saving} onPress={() => void confirm()} /> : null}
      </View>
    </Sheet>
  );
}
