import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Fragment, useCallback, useMemo, useState } from 'react';
import { AccessibilityInfo, Pressable, Text, View } from 'react-native';
import { isoOf } from '@moonshot/core/helpers';
import { programPage } from '@moonshot/core/spellbook/program';
import { movedText, endWords } from '@moonshot/core/spellbook/programRun';
import { endRun, moveRun, pushRun, undoPush } from '../../src/data/program';
import { EndRunSheet, MoveRunSheet, PushRunSheet } from '../../src/spellbook/ProgramRunSheets';
import { ProgramStartSheet } from '../../src/spellbook/ProgramStartSheet';
import { programEdit } from '../../src/data/programEdit';
import { copiedText } from '@moonshot/core/spellbook/programEdit';
import { programSnapshot } from '@moonshot/core/programSnapshot';
import { nameToShow } from '@moonshot/core/spellbook/share';
import { ShareSheet } from '../../src/spellbook/ShareSheet';
import { setAfterEdit, takeAfterEdit } from '../../src/workout/afterEdit';
import { usePlanContext } from '../../src/data/PlanContext';
import { Button } from '../../src/ui/Button';
import { Chips, DeleteLink, SpellbookPage } from '../../src/spellbook/Page';
import { useTheme } from '../../src/ui/theme';

/**
 * A program's page, as the web app has it (programs spec, rules 5 and 7–9): its weeks and days a week, equipment and
 * notes, how far through a running one you are, and its blocks with their week and workouts. A built-in program's
 * workouts open their own pages, and your own program's open in the workout editor. Change start, Push it back (with Undo) and End program open their sheets (rules 10 and
 * 15–22), and Start program its Start sheet (rules 11–13), which then opens the Calendar's Week view on its first session.
 * Edit opens the program editor; Copy to my programs copies a built-in one into your programs and opens the copy there.
 * Share opens its link sheet (rule 30) on your own program.
 */
export default function ProgramPage() {
  const t = useTheme();
  const router = useRouter();
  // start=1: kept from the coach's look-over with Start program, so the Start sheet opens (coach spec, rule 32).
  const { id, start } = useLocalSearchParams<{ id: string; start?: string }>();
  const { model, session, reload } = usePlanContext();
  const v = useMemo(() => (model && id ? programPage(model, id, isoOf(new Date())) : null), [model, id]);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  // Kept from a program Claude sent: "“Ski Season Strong” is in your programs.", until dismissed.
  const [notice, setNoticeText] = useState('');
  const [undo, setUndo] = useState<(() => Promise<void>) | null>(null);
  const setNotice = (text: string, andUndo: (() => Promise<void>) | null = null) => {
    setNoticeText(text);
    setUndo(() => andUndo);
    if (text) AccessibilityInfo.announceForAccessibility(text);
  };
  // Which run's sheet is open: Change start, Push it back or End program.
  const [sheet, setSheet] = useState<{ kind: 'move' | 'push' | 'end'; runId: string } | null>(null);
  const [starting, setStarting] = useState(start === '1');
  const [copying, setCopying] = useState(false);
  const [sharing, setSharing] = useState(false);
  useFocusEffect(
    useCallback(() => {
      const text = id ? takeAfterEdit('program:' + id) : null;
      if (text) setNotice(text);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id]),
  );
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;
  if (!v) {
    return (
      <SpellbookPage eyebrow="" title={model ? 'This program isn’t in your Spellbook any more.' : 'Loading…'}>
        <View />
      </SpellbookPage>
    );
  }
  // Edit opens the editor; a built-in one is copied into your programs first, and the copy opens there.
  const edit = async () => {
    if (!v.builtin) return router.push({ pathname: '/program-edit', params: { id: v.id } });
    if (copying) return;
    setCopying(true);
    const r = await programEdit(session.idToken, { do: 'copy', programId: v.id });
    if (r?.id) await reload();
    setCopying(false);
    if (!r?.id) return setNotice(r ? 'This program changed. Have another look.' : 'This needs a connection. Try again when you have signal.');
    setAfterEdit('programEdit:' + r.id, copiedText(v.name));
    router.push({ pathname: '/program-edit', params: { id: r.id } });
  };
  const todayIso = isoOf(new Date());
  const own = model?.programs?.find((p) => p.id === v.id) ?? null;
  const runOf = (runId: string) => model?.programRuns.find((r) => r.id === runId) ?? null;
  const open_ = sheet && own ? runOf(sheet.runId) : null;
  const close = () => setSheet(null);
  const link = (label: string, runId: string, kind: 'move' | 'push') => (
    <Pressable key={label} accessibilityRole="button" onPress={() => setSheet({ kind, runId })} style={{ minHeight: 44, justifyContent: 'center' }}>
      <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{label}</Text>
    </Pressable>
  );
  const muted = { color: t.colors.muted, fontSize: t.text.base };
  return (
    <SpellbookPage action={<Button variant="outline" size="sm" label={v.builtin ? '⧉ ' + v.editLabel : '✎ ' + v.editLabel} a11y={v.editLabel} busy={copying} onPress={edit} />} eyebrow={v.eyebrow} title={v.name}>
      {notice ? (
        <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginBottom: t.space[3], paddingLeft: t.space[3], borderRadius: t.radius.md, borderWidth: 1, borderColor: t.colors.accent, backgroundColor: t.colors.surface }}>
          <Text style={{ flex: 1, color: t.colors.ink, fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base), paddingVertical: t.space[3] }}>{notice}</Text>
          {undo ? (
            <Pressable accessibilityRole="button" onPress={() => undo()} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[2] }}>
              <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.semibold }}>Undo</Text>
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={() => setNotice('')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: t.colors.muted, fontSize: t.text.base }}>✕</Text>
          </Pressable>
        </View>
      ) : null}
      <Chips items={[...v.chips, ...(v.equipment ? [v.equipment] : [])]} />
      {v.notes ? <Text style={{ color: t.colors.slate, fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base), marginTop: t.space[4] }}>{v.notes}</Text> : null}
      {v.progress ? (
        <View style={{ marginTop: t.space[5] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
            <View accessible accessibilityRole="progressbar" accessibilityLabel="Sessions done" accessibilityValue={{ text: v.progress.valueText }} style={{ flex: 1, height: 8, borderRadius: t.radius.full, backgroundColor: t.colors.accentTint, overflow: 'hidden' }}>
              <View style={{ width: v.progress.pct + '%', height: 8, backgroundColor: t.colors.accent }} />
            </View>
            <Text style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>{v.progress.figure}</Text>
          </View>
          <Text style={[muted, { marginTop: t.space[2] }]}>Sessions done</Text>
        </View>
      ) : null}
      {v.runs.length === 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: t.space[3], marginTop: t.space[2] }}>
          <Text style={muted}>{v.runs[0].label + ' · ' + v.runs[0].dates}</Text>
          {link('Change start', v.runs[0].key, 'move')}
          {v.runs[0].canPush ? link('Push it back', v.runs[0].key, 'push') : null}
        </View>
      ) : null}
      {/* Not running, it can be started; your own program can be shared, running or not (rule 30). */}
      {!v.runs.length || own ? (
        <View style={{ flexDirection: 'row', gap: t.space[2], marginTop: t.space[5] }}>
          {!v.runs.length ? (
            <View style={{ flex: 1 }}>
              <Button size="lg" label="Start program" onPress={() => setStarting(true)} />
            </View>
          ) : null}
          {own ? <Button size="lg" variant="outline" label="Share" onPress={() => setSharing(true)} /> : null}
        </View>
      ) : null}
      {v.runs.length > 1
        ? v.runs.map((r) => (
            <View key={r.key} style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[4], marginTop: t.space[3] }}>
              <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{r.label}</Text>
              <Text style={muted}>{r.dates}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: t.space[3] }}>
                {link('Change start', r.key, 'move')}
                {r.canPush ? link('Push it back', r.key, 'push') : null}
                <Pressable accessibilityRole="button" onPress={() => setSheet({ kind: 'end', runId: r.key })} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <Text style={{ color: t.colors.danger, fontSize: t.text.base, fontWeight: t.weight.semibold }}>End program</Text>
                </Pressable>
              </View>
            </View>
          ))
        : null}
      <View style={{ gap: t.space[2], marginTop: t.space[5] }}>
        {v.blocks.map((b, i) => {
          const isOpen = open[b.key] ?? i === 0;
          return (
            <View key={b.key} style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[4] }}>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => setOpen({ ...open, [b.key]: !isOpen })} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], minHeight: 44 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{b.name}</Text>
                  <Text style={muted}>{b.range + ' · ' + b.summary}</Text>
                </View>
                <Text importantForAccessibility="no" style={{ color: t.colors.muted, fontSize: t.text.lg }}>
                  {isOpen ? '⌃' : '⌄'}
                </Text>
              </Pressable>
              {isOpen ? (
                <>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: t.space[3] }}>
                    {b.strip.map((d) => (
                      <View key={d.day} accessible accessibilityLabel={d.day + ': ' + d.label} style={{ alignItems: 'center', gap: t.space[1], flex: 1 }}>
                        <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{d.letter}</Text>
                        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: d.icon ? t.colors.accent : t.colors.line }} />
                      </View>
                    ))}
                  </View>
                  {b.empty ? (
                    <Text style={[muted, { marginTop: t.space[3] }]}>No workouts in this block yet.</Text>
                  ) : (
                    <View style={{ marginTop: t.space[3] }}>
                      {b.weeks.map((wk) => (
                        <Fragment key={wk.key}>
                          {wk.label ? <Text style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6, marginTop: wk.key > 1 ? t.space[3] : 0 }}>{wk.label.toUpperCase()}</Text> : null}
                          {wk.workouts.map((w) => (
                            <Pressable
                              key={w.id}
                              accessibilityRole="button"
                              accessibilityLabel={w.name + ', ' + w.meta}
                              onPress={() => (w.builtin ? router.push({ pathname: '/template/[id]', params: { id: w.id } }) : router.push({ pathname: '/template-edit', params: { id: w.id, from: 'program' } }))}
                              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 56, paddingVertical: t.space[2], backgroundColor: pressed ? t.colors.mist : 'transparent' })}
                            >
                              <View style={{ flex: 1, minWidth: 0 }}>
                                <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{w.name}</Text>
                                <Text style={muted}>{w.meta}</Text>
                              </View>
                              <Text importantForAccessibility="no" style={{ color: t.colors.muted, fontSize: t.text.xl }}>
                                ›
                              </Text>
                            </Pressable>
                          ))}
                        </Fragment>
                      ))}
                    </View>
                  )}
                </>
              ) : null}
            </View>
          );
        })}
      </View>
      {v.runs.length === 1 ? <DeleteLink label="End program" onPress={() => setSheet({ kind: 'end', runId: v.runs[0].key })} /> : null}
      {starting && model ? (
        <ProgramStartSheet
          model={model}
          programId={v.id}
          idToken={session.idToken}
          onClose={() => setStarting(false)}
          onStarted={(text, firstIso) => {
            setStarting(false);
            void reload();
            setAfterEdit('home', text);
            router.dismissTo({ pathname: '/home', params: { day: firstIso, view: 'Week' } });
          }}
        />
      ) : null}
      {own && open_ && sheet?.kind === 'move' ? (
        <MoveRunSheet
          program={own}
          run={open_}
          onClose={close}
          onSave={async (date) => {
            const r = await moveRun(session.idToken, own.id, open_.id, date, todayIso);
            if (!r) return false;
            close();
            setNotice('gone' in r ? 'This program changed. Have another look.' : movedText(own.name, date, r.first));
            await reload();
            return true;
          }}
        />
      ) : null}
      {own && open_ && model && sheet?.kind === 'push' ? (
        <PushRunSheet
          model={model}
          program={own}
          run={open_}
          todayIso={todayIso}
          onClose={close}
          onSave={async (m) => {
            const r = await pushRun(session.idToken, open_.id, m.from, m.weeks);
            if (!r) return false;
            close();
            const pushId = r.pushId;
            setNotice(
              m.savedText(r),
              pushId
                ? async () => {
                    const ok = await undoPush(session.idToken, pushId, r.ids, m.weeks);
                    setNotice(ok ? m.undoneText : 'This needs a connection. Try again when you have signal.', ok ? null : undo);
                    await reload();
                  }
                : null,
            );
            await reload();
            return true;
          }}
        />
      ) : null}
      {own && open_ && sheet?.kind === 'end' ? (
        <EndRunSheet
          name={own.name}
          onClose={close}
          onSave={async () => {
            const ok = await endRun(session.idToken, open_.id, todayIso);
            if (!ok) return false;
            close();
            setNotice(endWords(own.name).done);
            await reload();
            return true;
          }}
        />
      ) : null}
      {own ? (
        <ShareSheet
          open={sharing}
          onClose={() => setSharing(false)}
          target={{ programId: own.id }}
          name={own.name}
          program={programSnapshot(own, { notes: true, by: null })}
          asRan={false}
          by={nameToShow(session.user as { name?: string; email?: string } | null, model?.profile?.name)}
        />
      ) : null}
    </SpellbookPage>
  );
}
