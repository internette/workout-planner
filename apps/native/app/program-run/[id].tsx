import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { isoOf } from '@moonshot/core/helpers';
import { programRunPage, runAddedText, RUN_GONE_INTRO, RUN_GONE_TITLE } from '@moonshot/core/profile/runs';
import { nameToShow } from '@moonshot/core/spellbook/share';
import { usePlanContext } from '../../src/data/PlanContext';
import { programEdit } from '../../src/data/programEdit';
import { Chips, SpellbookPage } from '../../src/spellbook/Page';
import { RunIcon } from '../../src/spellbook/RunIcon';
import { ShareSheet } from '../../src/spellbook/ShareSheet';
import { Button } from '../../src/ui/Button';
import { useTheme } from '../../src/ui/theme';
import { Body, Micro } from '../../src/ui/Type';
import { setAfterEdit } from '../../src/workout/afterEdit';

/**
 * A program run's page, from Your programs, as the web app has it (programs spec, rule 29): the program as it was when
 * it ran, read-only, with how it went. Add to my programs copies it into your programs and opens the copy there. Share
 * opens its link sheet (rules 30–31), with the program as it ran.
 */
export default function ProgramRun() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { model, session, reload } = usePlanContext();
  const v = useMemo(() => (model && id ? programRunPage(model, id, isoOf(new Date())) : null), [model, id]);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [adding, setAdding] = useState(false);
  const [failed, setFailed] = useState('');
  const [sharing, setSharing] = useState(false);
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;
  if (!v) {
    return (
      <SpellbookPage eyebrow="" title={model ? RUN_GONE_TITLE : 'Loading…'}>
        {model ? (
          <Body tone="muted" style={{ marginTop: t.space[2] }}>
            {RUN_GONE_INTRO}
          </Body>
        ) : null}
      </SpellbookPage>
    );
  }
  const add = async () => {
    setAdding(true);
    setFailed('');
    const r = await programEdit(session.idToken, { do: 'copyRun', runId: v.runId });
    setAdding(false);
    if (!r?.id) {
      setFailed(r?.gone ? 'This program changed. Have another look.' : 'That didn’t save. Check your connection and try again.');
      return;
    }
    setAfterEdit('program:' + r.id, runAddedText(v.name));
    await reload();
    router.replace({ pathname: '/program/[id]', params: { id: r.id } });
  };
  const weeks = v.bar.reduce((n, b) => n + b.length, 0) || 1;
  const muted = { color: t.colors.muted, fontSize: t.text.base } as const;
  return (
    <SpellbookPage eyebrow={v.eyebrow} title={v.name}>
      {/* Finished: its moment, before the details. */}
      {v.complete ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space[3], marginTop: t.space[4], padding: t.space[4], borderRadius: t.radius.lg, backgroundColor: t.colors.accentTint }}>
          <View style={{ width: 32, height: 32, borderRadius: t.radius.sm, backgroundColor: t.colors.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Text importantForAccessibility="no" style={{ color: t.colors.surface, fontSize: t.text.lg, fontWeight: t.weight.bold }}>
              ✓
            </Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Micro style={{ color: t.colors.accentDeep }}>Arc complete</Micro>
            <Body tone="slate" style={{ marginTop: t.space[1] }}>
              {v.complete}
            </Body>
          </View>
        </View>
      ) : null}
      <Chips items={v.chips} />
      {/* Its blocks, each as long as its weeks. */}
      <View accessible accessibilityLabel={v.bar.map((b) => b.name + ', ' + b.length + (b.length === 1 ? ' week' : ' weeks')).join('; ')} style={{ flexDirection: 'row', gap: t.space[1], marginTop: t.space[5] }}>
        {v.bar.map((b, i) => (
          <View key={i} style={{ flex: b.length / weeks, minWidth: 0 }}>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: t.colors.accent }} />
            <Text numberOfLines={1} style={{ color: t.colors.muted, fontSize: t.text.sm, marginTop: t.space[1] }}>
              {b.name + ' · ' + b.length + 'w'}
            </Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: t.space[2], marginTop: t.space[5] }}>
        <View style={{ flex: 1 }}>
          <Button label={adding ? 'Adding…' : 'Add to my programs'} onPress={add} busy={adding} disabled={adding} />
        </View>
        <Button label="Share" variant="outline" onPress={() => setSharing(true)} />
      </View>
      {failed ? <Body style={{ color: t.colors.danger, marginTop: t.space[3] }}>{failed}</Body> : null}
      <Body tone="muted" style={{ marginTop: t.space[3] }}>
        {v.note}
      </Body>
      <View style={{ gap: t.space[2], marginTop: t.space[4] }}>
        {v.blocks.map((b) => (
          <View key={b.key} accessibilityLabel={b.name} style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[4] }}>
            <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>
              {b.name}
            </Text>
            <Text style={muted}>{b.range}</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: t.space[3] }}>
              {b.strip.map((d) => (
                <View key={d.day} accessible accessibilityLabel={d.label} style={{ alignItems: 'center', gap: t.space[1], flex: 1 }}>
                  <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{d.letter}</Text>
                  {d.icon ? <RunIcon icon={d.icon} color={d.iconColor} size={28} /> : <View style={{ width: 28, height: 28, borderRadius: t.radius.sm, backgroundColor: t.colors.mist }} />}
                </View>
              ))}
            </View>
            <View style={{ marginTop: t.space[2] }}>
              {b.workouts.map((w) => {
                const isOpen = !!open[w.key];
                return (
                  <View key={w.key}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded: isOpen }}
                      accessibilityLabel={w.name + ', ' + w.meta}
                      onPress={() => setOpen({ ...open, [w.key]: !isOpen })}
                      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 56, paddingVertical: t.space[2], backgroundColor: pressed ? t.colors.mist : 'transparent' })}
                    >
                      <RunIcon icon={w.icon} color={w.iconColor} size={36} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{w.name}</Text>
                        <Text style={muted}>{w.meta}</Text>
                      </View>
                      <Text importantForAccessibility="no" style={{ color: t.colors.muted, fontSize: t.text.lg }}>
                        {isOpen ? '⌃' : '⌄'}
                      </Text>
                    </Pressable>
                    {isOpen ? (
                      <View style={{ marginLeft: 48, marginBottom: t.space[3], gap: t.space[1] }}>
                        {w.lines.map((line, i) => (
                          <Body key={i}>{line}</Body>
                        ))}
                        {w.notes ? <Body tone="slate">{w.notes}</Body> : null}
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
          </View>
        ))}
      </View>
      <ShareSheet
        open={sharing}
        onClose={() => setSharing(false)}
        target={{ runId: v.runId }}
        name={v.name}
        program={v.shown}
        asRan
        by={nameToShow(session.user as { name?: string; email?: string } | null, model?.profile?.name)}
      />
    </SpellbookPage>
  );
}
