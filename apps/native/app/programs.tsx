import { Redirect, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { isoOf } from '@moonshot/core/helpers';
import { programRunsPage, RUNS_EMPTY, RUNS_TITLE, type RunRow } from '@moonshot/core/profile/runs';
import { WEB_URL } from '../src/api';
import { usePlanContext } from '../src/data/PlanContext';
import { SpellbookPage } from '../src/spellbook/Page';
import { RunIcon } from '../src/spellbook/RunIcon';
import { Button } from '../src/ui/Button';
import { useTheme } from '../src/ui/theme';
import { Body, Micro } from '../src/ui/Type';

/**
 * Your programs, from Profile's All your programs row, as the web app has it (programs spec, rule 28): a summary line,
 * the programs running, then the ones done, newest first, each with how far it got. A running one opens its program;
 * one that's done, its own page. Add a program still opens the web app's picker.
 */
export default function Programs() {
  const t = useTheme();
  const router = useRouter();
  const { model, session } = usePlanContext();
  const v = useMemo(() => (model ? programRunsPage(model, isoOf(new Date())) : null), [model]);
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;
  if (!v) {
    return (
      <SpellbookPage eyebrow="" title={RUNS_TITLE}>
        <Body tone="muted" style={{ marginTop: t.space[4] }}>
          Loading…
        </Body>
      </SpellbookPage>
    );
  }
  const add = () => Linking.openURL(WEB_URL + '/profile/programs');
  const label = (s: string) => (
    <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6, marginBottom: t.space[2] }}>
      {s.toUpperCase()}
    </Text>
  );
  const row = (r: RunRow) => (
    <Pressable
      key={r.key}
      accessibilityRole="button"
      accessibilityLabel={[r.status, r.name, r.dates, r.done + ' of ' + r.total + ' done'].filter(Boolean).join('. ')}
      onPress={() => (r.programId ? router.push({ pathname: '/program/[id]', params: { id: r.programId } }) : router.push({ pathname: '/program-run/[id]', params: { id: r.key } }))}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.space[3], padding: t.space[4], borderRadius: t.radius.lg, backgroundColor: pressed ? t.colors.mist : t.colors.surface, boxShadow: t.elevation.hairline })}
    >
      <RunIcon icon={r.icon} color={r.iconColor} />
      <View style={{ flex: 1, minWidth: 0 }}>
        {r.status ? <Micro style={{ color: r.statusTone === 'accent' ? t.colors.accentDeep : t.colors.muted }}>{r.status}</Micro> : null}
        <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold, marginTop: t.space[1] }}>{r.name}</Text>
        <Body tone="muted" style={{ marginTop: t.space[1] }}>
          {r.dates}
        </Body>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[2] }}>
          <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: t.colors.accentTint, overflow: 'hidden' }}>
            <View style={{ width: r.pct + '%', height: 8, borderRadius: 4, backgroundColor: t.colors.accent }} />
          </View>
          <Body tone="muted">{r.done + ' of ' + r.total}</Body>
        </View>
      </View>
      <Text importantForAccessibility="no" style={{ color: t.colors.accentDeep, fontSize: t.text.xl }}>
        ›
      </Text>
    </Pressable>
  );
  return (
    <SpellbookPage eyebrow="" title={RUNS_TITLE}>
      {v.empty ? (
        <>
          <Body tone="muted" style={{ marginTop: t.space[2] }}>
            {RUNS_EMPTY}
          </Body>
          <View style={{ marginTop: t.space[4] }}>
            <Button label={v.addLabel} variant="outline" size="lg" onPress={add} />
          </View>
        </>
      ) : (
        <>
          <Body tone="muted" style={{ marginTop: t.space[1] }}>
            {v.summary}
          </Body>
          <View style={{ marginTop: t.space[5] }}>
            {v.running.length ? label(v.running.length > 1 ? 'Running · ' + v.running.length : 'Running') : null}
            <View style={{ gap: t.space[2] }}>
              {v.running.map(row)}
              {/* Right under what's running: another one to run alongside it (or, with none running, one to start). */}
              <Button label={'+ ' + v.addLabel} variant="outline" size="lg" onPress={add} />
            </View>
          </View>
          {v.done.length ? (
            <View style={{ marginTop: t.space[5] }}>
              {label('Done · ' + v.done.length)}
              <View style={{ gap: t.space[2] }}>{v.done.map(row)}</View>
            </View>
          ) : null}
        </>
      )}
    </SpellbookPage>
  );
}
