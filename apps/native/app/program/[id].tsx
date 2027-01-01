import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Fragment, useCallback, useMemo, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { isoOf } from '@moonshot/core/helpers';
import { programPage } from '@moonshot/core/spellbook/program';
import { WEB_URL } from '../../src/api';
import { usePlanContext } from '../../src/data/PlanContext';
import { Button } from '../../src/ui/Button';
import { Chips, DeleteLink, SpellbookPage } from '../../src/spellbook/Page';
import { useTheme } from '../../src/ui/theme';
import { takeAfterEdit } from '../../src/workout/afterEdit';

/**
 * A program's page, as the web app has it (programs spec, rules 5 and 7–9): its weeks and days a week, equipment and
 * notes, how far through a running one you are, and its blocks with their week and workouts. A built-in program's
 * workouts open their own pages. Start program, Change start, Push it back, End program, Edit and Copy still open the
 * web app.
 */
export default function ProgramPage() {
  const t = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { model, session } = usePlanContext();
  const v = useMemo(() => (model && id ? programPage(model, id, isoOf(new Date())) : null), [model, id]);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  // Kept from a program Claude sent: "“Ski Season Strong” is in your programs.", until dismissed.
  const [notice, setNotice] = useState('');
  useFocusEffect(
    useCallback(() => {
      const text = id ? takeAfterEdit('program:' + id) : null;
      if (text) setNotice(text);
    }, [id]),
  );
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;
  const web = (path: string) => () => Linking.openURL(WEB_URL + path);
  if (!v) {
    return (
      <SpellbookPage eyebrow="" title={model ? 'This program isn’t in your Spellbook any more.' : 'Loading…'}>
        <View />
      </SpellbookPage>
    );
  }
  const page = web('/spellbook/programs/' + encodeURIComponent(v.id));
  const link = (label: string) => (
    <Pressable key={label} accessibilityRole="button" onPress={page} style={{ minHeight: 44, justifyContent: 'center' }}>
      <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{label}</Text>
    </Pressable>
  );
  const muted = { color: t.colors.muted, fontSize: t.text.base };
  return (
    <SpellbookPage action={<Button variant="outline" size="sm" label={v.builtin ? '⧉ ' + v.editLabel : '✎ ' + v.editLabel} a11y={v.editLabel} onPress={page} />} eyebrow={v.eyebrow} title={v.name}>
      {notice ? (
        <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginBottom: t.space[3], paddingLeft: t.space[3], borderRadius: t.radius.md, borderWidth: 1, borderColor: t.colors.accent, backgroundColor: t.colors.surface }}>
          <Text style={{ flex: 1, color: t.colors.ink, fontSize: t.text.base, lineHeight: t.lineHeight(t.text.base), paddingVertical: t.space[3] }}>{notice}</Text>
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
          {link('Change start')}
          {v.runs[0].canPush ? link('Push it back') : null}
        </View>
      ) : null}
      {!v.runs.length ? (
        <View style={{ marginTop: t.space[5] }}>
          <Button size="lg" label="Start program" onPress={page} />
        </View>
      ) : null}
      {v.runs.length > 1
        ? v.runs.map((r) => (
            <View key={r.key} style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[4], marginTop: t.space[3] }}>
              <Text style={{ color: t.colors.ink, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{r.label}</Text>
              <Text style={muted}>{r.dates}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: t.space[3] }}>
                {link('Change start')}
                {r.canPush ? link('Push it back') : null}
                <Pressable accessibilityRole="button" onPress={page} style={{ minHeight: 44, justifyContent: 'center' }}>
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
                              onPress={w.builtin ? () => router.push({ pathname: '/template/[id]', params: { id: w.id } }) : page}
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
      {v.runs.length === 1 ? <DeleteLink label="End program" onPress={page} /> : null}
    </SpellbookPage>
  );
}
