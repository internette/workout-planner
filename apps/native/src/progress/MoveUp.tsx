import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { moveUpPlace, type FinishNews, type Offer } from '@moonshot/core/readiness/moveUp';
import { isoOf } from '@moonshot/core/helpers';
import { trialAnswersPatch, type finishTrial } from '@moonshot/core/readiness/card';
import { useChecks } from '../data/ChecksContext';
import { usePlanContext } from '../data/PlanContext';
import { patchCheck } from '../data/readiness';
import { StepperRow } from '../ui/Stepper';
import { Button } from '../ui/Button';
import { useTheme } from '../ui/theme';

// Move up, as the web's MoveUpCard (progress spec, Readiness, rules 23 and 24): inside the Day view workout it changes,
// and the Finish sheet's news. After Move up, what it did with Undo, until you leave the day or the sheet.

const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** "Moved up to slow lowers." with Undo. */
function MovedUpNotice() {
  const t = useTheme();
  const { movedUp, undoMoveUp } = useChecks();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  if (!movedUp) return null;
  const undo = async () => {
    setBusy(true);
    const ok = await undoMoveUp();
    setBusy(false);
    setProblem(ok ? '' : 'That didn’t save. Try again once you’re back online.');
  };
  return (
    <View accessibilityLiveRegion="polite" style={{ gap: t.space[1] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], padding: t.space[3], borderRadius: t.radius.md, borderWidth: 1, borderColor: t.colors.accent, backgroundColor: t.colors.surface }}>
        <Text style={{ flex: 1, color: t.colors.ink, fontSize: t.text.base }}>✦ {movedUp.text}</Text>
        <Pressable accessibilityRole="button" onPress={undo} disabled={busy} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.semibold }}>Undo</Text>
        </Pressable>
      </View>
      {problem ? <Text style={{ color: t.colors.danger, fontSize: t.text.sm }}>{problem}</Text> : null}
    </View>
  );
}

/** The tinted box both places draw: an eyebrow, a title, a line, and its buttons. */
function Box({ eyebrow, title, line, children }: { eyebrow: string; title: string; line: string; children?: ReactNode }) {
  const t = useTheme();
  return (
    <View accessibilityLabel={title} style={{ backgroundColor: t.colors.accentTint, borderRadius: t.radius.md, padding: t.space[4] }}>
      <Text style={{ color: t.colors.accentDeep, fontSize: t.text.sm, fontWeight: t.weight.bold, letterSpacing: 0.6 }}>{eyebrow.toUpperCase()}</Text>
      <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.bold, marginTop: t.space[1] }}>
        {title}
      </Text>
      <Text style={{ color: t.colors.slate, fontSize: t.text.sm, lineHeight: t.lineHeight(t.text.sm), marginTop: t.space[1] }}>{line}</Text>
      {children}
    </View>
  );
}

/** Reads the checks once on this visit wherever Move up can show, and ends Undo on leaving `where`. */
export function useMoveUpPlace(where: string) {
  const { ensure, clearMovedUp } = useChecks();
  useEffect(() => ensure(), [ensure]);
  useEffect(() => () => clearMovedUp(where), [where, clearMovedUp]);
}

/** Move up inside its workout on the Day view (rule 24): what changes, with Not today and Move up; then its Undo. */
export function MoveUpInline({ offers, day, entryId }: { offers: Offer[]; day: string; entryId: string }) {
  const t = useTheme();
  const { movedUp, moveUp, notToday } = useChecks();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const where = moveUpPlace(day, entryId);
  if (movedUp && movedUp.where === where) return <View style={{ marginTop: t.space[4] }}><MovedUpNotice /></View>;
  const offer = offers.find((o) => o.entryId === entryId);
  if (!offer) return null;
  const go = async () => {
    setBusy(true);
    const ok = await moveUp(offer.checkId, offer.iso, where);
    setBusy(false);
    setProblem(ok ? '' : 'That didn’t save. Try again once you’re back online.');
  };
  return (
    <View style={{ marginTop: t.space[4] }}>
      <Box eyebrow="Readiness" title={offer.title} line={offer.line}>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: t.space[2], marginTop: t.space[3] }}>
          <Button label="Not today" variant="quiet" size="sm" onPress={() => notToday(offer.checkId, offer.iso)} disabled={busy} />
          <Button label="Move up" variant="outline" size="sm" onPress={go} disabled={busy} />
        </View>
        {problem ? <Text accessibilityLiveRegion="polite" style={{ color: t.colors.danger, fontSize: t.text.sm, marginTop: t.space[2] }}>{problem}</Text> : null}
      </Box>
    </View>
  );
}

/** The Finish sheet's news (rule 23): "You're ready for slow lowers", why, and Move up next pull day or Not yet; or one
 * line for a check that got closer. */
export function FinishReadiness({ news }: { news: { ready: FinishNews | null; also: string } | null }) {
  const t = useTheme();
  const { movedUp, moveUp } = useChecks();
  const [busy, setBusy] = useState(false);
  const [answered, setAnswered] = useState(false);
  const [problem, setProblem] = useState('');
  useMoveUpPlace('finish');
  if (movedUp && movedUp.where === 'finish') return <View style={{ marginTop: t.space[4] }}><MovedUpNotice /></View>;
  if (!news) return null;
  const r = news.ready;
  const offer = r?.offer ?? null;
  const go = async () => {
    if (!offer) return;
    setBusy(true);
    const ok = await moveUp(offer.checkId, offer.iso, 'finish');
    setBusy(false);
    setProblem(ok ? '' : 'That didn’t save. Try again once you’re back online.');
  };
  // Not yet: the offer is already the next workout that holds it, so it's asked again there, as on the web.
  const notYet = () => setAnswered(true);
  return (
    <View style={{ marginTop: t.space[4], gap: t.space[3] }}>
      {r ? (
        <Box eyebrow="Ready" title={r.title} line={r.why}>
          {offer && answered ? (
            <Text style={{ color: t.colors.muted, fontSize: t.text.sm, marginTop: t.space[2] }}>{'We’ll ask again on your next ' + lc(offer.workout) + '.'}</Text>
          ) : offer ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: t.space[2], marginTop: t.space[3] }}>
              <Button label="Not yet" variant="quiet" size="sm" onPress={notYet} disabled={busy} />
              <Button label={'Move up next ' + lc(offer.workout)} variant="outline" size="sm" onPress={go} disabled={busy} />
            </View>
          ) : null}
          {problem ? <Text accessibilityLiveRegion="polite" style={{ color: t.colors.danger, fontSize: t.text.sm, marginTop: t.space[2] }}>{problem}</Text> : null}
        </Box>
      ) : null}
      {news.also ? <Text style={{ color: t.colors.slate, fontSize: t.text.sm }}>{news.also}</Text> : null}
    </View>
  );
}

type Trial = NonNullable<ReturnType<typeof finishTrial>>;

/** A Trial's Finish sheet (progress spec, rule 28), as the web's: its quick checks to answer, then each test as Passed
 * or Not yet with what was needed, "Trial passed!" or "So close! 2 of 3", and the one to grow. */
export function FinishTrial({ trial }: { trial: Trial | null }) {
  const t = useTheme();
  const { db } = usePlanContext();
  const { checks, patchLocal } = useChecks();
  const [values, setValues] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<Record<string, number> | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  if (!trial) return null;
  const textOf = (id: string, now: number) => values[id] ?? String(now);
  const asking = trial.quick.length > 0 && !saved;
  const save = async () => {
    const answers: Record<string, number> = {};
    trial.quick.forEach((q) => {
      const n = Number(textOf(q.id, q.now));
      if (Number.isFinite(n)) answers[q.id] = n;
    });
    const c = checks?.find((x) => x.id === trial.checkId);
    if (!c) return;
    setBusy(true);
    const today = isoOf(new Date());
    const ok = await patchCheck(db, trial.checkId, (x) => trialAnswersPatch(x, answers, today)).catch(() => false);
    setBusy(false);
    if (ok) {
      patchLocal(trial.checkId, trialAnswersPatch(c, answers, today));
      setSaved(answers);
    }
    setProblem(ok ? '' : 'That didn’t save. Try again once you’re back online.');
  };
  const r = trial.results(saved ?? {});
  return (
    <View accessibilityLabel={trial.name} style={{ marginTop: t.space[4], backgroundColor: t.colors.accentTint, borderRadius: t.radius.md, padding: t.space[4] }}>
      <Text style={{ color: t.colors.accentDeep, fontSize: t.text.sm, fontWeight: t.weight.bold, letterSpacing: 0.6 }}>{trial.name.toUpperCase()}</Text>
      {asking ? (
        <>
          <Text style={{ color: t.colors.slate, fontSize: t.text.sm, marginTop: t.space[1] }}>{'One last part: how did ' + (trial.quick.length === 1 ? 'this' : 'these') + ' go today?'}</Text>
          {trial.quick.map((q) => {
            const text = textOf(q.id, q.now);
            const n = Number(text);
            const step = (d: number) => setValues({ ...values, [q.id]: String(Math.max(0, Math.round(((Number.isFinite(n) ? n : 0) + d) * 10) / 10)) });
            const unit = q.unit ? ' ' + q.unit : '';
            return (
              <View key={q.id} style={{ marginTop: t.space[3] }}>
                <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{q.question}</Text>
                <StepperRow label={q.unit ? q.unit.charAt(0).toUpperCase() + q.unit.slice(1) : 'Answer'} unit={q.unit || undefined} value={text} onChange={(x) => setValues({ ...values, [q.id]: x.replace(/[^\d.]/g, '') })} onLess={() => step(-1)} onMore={() => step(1)} lessAria={'1' + unit + ' less'} moreAria={'1' + unit + ' more'} decimal />
              </View>
            );
          })}
          {problem ? <Text accessibilityRole="alert" style={{ color: t.colors.danger, fontSize: t.text.base, marginTop: t.space[2] }}>{problem}</Text> : null}
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: t.space[3] }}>
            <Button label="Save answers" variant="outline" size="sm" onPress={save} busy={busy} disabled={busy} />
          </View>
        </>
      ) : (
        <>
          <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.bold, marginTop: t.space[1] }}>
            {r.headline}
          </Text>
          <View accessibilityLabel={'How ' + trial.name + ' went'} style={{ gap: t.space[2], marginTop: t.space[2] }}>
            {r.tests.map((x) => (
              <View key={x.id} accessible accessibilityLabel={x.title + ', ' + (x.passed ? 'passed' : 'not yet') + ', ' + x.line} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space[3] }}>
                <View style={{ width: 20, height: 20, marginTop: 1, borderRadius: t.radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: x.passed ? t.colors.accent : 'transparent', borderWidth: x.passed ? 0 : 1.5, borderColor: t.colors.outline }}>
                  {x.passed ? <Text style={{ color: t.colors.surface, fontSize: t.text.sm, fontWeight: t.weight.bold }}>✓</Text> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: t.colors.ink, fontSize: t.text.base }}>{x.title}</Text>
                  <Text style={{ color: t.colors.slate, fontSize: t.text.sm }}>{x.line}</Text>
                </View>
                <Text style={{ color: x.passed ? t.colors.accentDeep : t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{x.passed ? 'Passed' : 'Not yet'}</Text>
              </View>
            ))}
          </View>
          <Text style={{ color: t.colors.slate, fontSize: t.text.sm, marginTop: t.space[2] }}>{r.note}</Text>
        </>
      )}
    </View>
  );
}
