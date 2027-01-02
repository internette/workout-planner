import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { idOf, isoOf, monDay, plural, toMinutes } from '@moonshot/core/helpers';
import { feltLine, sealedLine, upNext } from '@moonshot/core/chronicle/afterFinish';
import type { Entry } from '@moonshot/core/types';
import { usePlanContext } from '../../src/data/PlanContext';
import { Button } from '../../src/ui/Button';
import { useTheme } from '../../src/ui/theme';
import { Body, Micro, Subheading } from '../../src/ui/Type';
import { SyncPill } from '../../src/ui/SyncPill';
import { earnedFor, markRankPlayed } from '../../src/data/earned';
import { rankUpWords } from '@moonshot/core/earnedBetween';
import { Celebration } from '../../src/ui/Celebration';
import { ACCENTS } from '@moonshot/design-system/native';
import { bossCeremoniesOf } from '@moonshot/core/boss/ceremony';
import { unlockedCard } from '@moonshot/core/achievements/page';
import { BossBattle } from '../../src/boss/BossBattle';
import { AchievementUnlock } from '../../src/achievements/AchievementUnlock';
import { earnedRows } from '@moonshot/core/ceremonies';

// Workout sealed, the workout's celebration after Finish (chronicle spec, rule 6): what was written and what was done,
// Read this entry (or Write about it when skipped), Up next, See your progress and Back to calendar. Written about from a
// workout instead (`chronicle`, rule 5): "Written into your Chronicle", with Read this entry and Read your Chronicle.
// What you earned lists the new rank, a boss and new achievements (ranks-and-rewards rule 21c). A new rank plays its
// transformation first, once; its row opens Ranks, the boss row the boss's ceremony (appearing, or beaten with its loot)
// and the achievements row what was unlocked. See your progress opens Progress.

export default function Sealed() {
  const t = useTheme();
  const router = useRouter();
  const { id, line, wrote, mood, rpe, chronicle, marked } = useLocalSearchParams<{ id: string; line?: string; wrote?: string; mood?: string; rpe?: string; chronicle?: string; marked?: string }>();
  const { model } = usePlanContext();
  const at = model && id ? model.entries.find((e) => idOf(e.av) === id) : null;
  const kept = chronicle || !id ? null : earnedFor(id);
  // A new rank plays its transformation as Workout sealed opens, the first time only (rule 21c).
  const rankUp = kept?.earned.rank && kept.rankIx != null ? rankUpWords(kept.rankIx) : null;
  const [playing, setPlaying] = useState(() => !!rankUp && !kept?.rankPlayed);
  const t2 = t.colors as unknown as Record<string, string>;
  const gem = rankUp ? (rankUp.color === 'gem' ? t.colors.accent : (t2[rankUp.color] ?? t.colors.accent)) : t.colors.accent;
  const [show, setShow] = useState<'boss' | 'achievements' | null>(null);
  const boss = useMemo(
    () => (model && kept?.earned.boss ? bossCeremoniesOf(model, isoOf(new Date()), (a) => ACCENTS.find((x) => x.name === a)?.label) : null),
    [model, kept?.earned.boss],
  );
  const achIxs = (kept?.earned.achievements ?? []).map((a) => a.ix).filter((ix): ix is number => ix != null);
  if (!model || !at || !id) return null;
  const todayIso = isoOf(new Date());
  const isDone = (av: Entry) => {
    const list = model.EXV[av.exKey] || [];
    const done = model.done[idOf(av)] || [];
    return av.ride ? !!model.rideDone[idOf(av)] : (list.length > 0 && list.every((e) => done.includes(e.name))) || (!!av.actual && toMinutes(av.actual.hrs, av.actual.mins) > 0);
  };
  const next = upNext(model, id, todayIso, isDone);
  const earned = kept ? earnedRows(kept.earned, kept.names) : [];
  const home = () => router.dismissTo('/home');
  const goNext = () => {
    const n = next.id ? model.entries.find((e) => idOf(e.av) === next.id) : null;
    if (n && n.iso === todayIso) return router.replace({ pathname: n.av.ride ? '/ride/[id]' : '/workout/[id]', params: { id: next.id! } });
    home();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView contentContainerStyle={{ padding: t.space[5], paddingTop: t.space[7] * 2, paddingBottom: t.space[7] * 2, alignItems: 'stretch' }}>
        <SyncPill />
        <View style={{ alignSelf: 'center', width: 96, height: 96, borderRadius: t.radius.full, backgroundColor: t.colors.accentTint, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 66, height: 66, borderRadius: t.radius.full, backgroundColor: t.colors.surface, boxShadow: t.elevation.raised, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: t.colors.accent, fontSize: t.text['3xl'], fontWeight: t.weight.bold }}>✓</Text>
          </View>
        </View>
        <Text accessibilityRole="header" style={{ marginTop: t.space[6], color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold, textAlign: 'center' }}>
          {chronicle ? 'Written into your Chronicle' : 'Workout sealed'}
        </Text>
        <Body tone="muted" style={{ marginTop: t.space[3], textAlign: 'center', alignSelf: 'center', maxWidth: 340 }}>
          {chronicle
            ? feltLine(mood || null, Number(rpe) || null) + ' on ' + at.av.name + ', ' + monDay(new Date(at.iso + 'T12:00')) + '.'
            : sealedLine({ wrote: !!wrote, mood: mood || null, rpe: Number(rpe) || null, name: at.av.name, line: line || '' })}
        </Body>
        {earned.length ? (
          <View accessibilityLabel="What you earned" style={{ marginTop: t.space[7], gap: t.space[2] }}>
            <Micro>What you earned</Micro>
            {earned.map((r) => (
              <Row
                key={r.key}
                title={r.title}
                meta={r.meta}
                onPress={r.key === 'rank' ? () => router.push({ pathname: '/profile', params: { ranks: '1' } }) : r.key === 'boss' ? () => ((kept?.earned.boss === 'won' ? boss?.won : boss?.appear) ? setShow('boss') : router.push('/bosses')) : achIxs.length ? () => setShow('achievements') : () => router.push('/achievements')}
              />
            ))}
          </View>
        ) : null}
        <View style={{ marginTop: earned.length ? t.space[4] : t.space[7], gap: t.space[2] }}>
          {wrote ? (
            <Row title="Read this entry" meta="Change it any time" onPress={() => router.replace({ pathname: '/entry/[id]', params: { id } })} />
          ) : (
            <Row title="Write about it" meta="How it felt, in your Chronicle" onPress={() => router.replace({ pathname: '/write/[id]', params: { id, line: line || '' } })} />
          )}
          {chronicle ? <Row title="Read your Chronicle" meta={plural(Object.keys(model.DIARY).length, 'entry', 'entries') + ' so far'} onPress={() => router.replace('/chronicle')} /> : null}
          <Row title={next.title} meta={next.meta} onPress={goNext} />
          <Row title="See your progress" meta="Streak, week and month totals" onPress={() => router.push('/progress')} />
        </View>
        <View style={{ marginTop: t.space[5] }}>
          <Button variant="quiet" label="Back to calendar" onPress={home} />
        </View>
      </ScrollView>
      {rankUp ? (
        <Celebration
          open={playing}
          eyebrow={rankUp.eyebrow}
          title={rankUp.title}
          detail={rankUp.detail}
          gem={gem}
          onClose={() => {
            markRankPlayed(id);
            setPlaying(false);
          }}
        />
      ) : null}
      <BossBattle
        appear={show === 'boss' && kept?.earned.boss === 'appear' ? (boss?.appear ?? null) : null}
        won={show === 'boss' && kept?.earned.boss === 'won' ? (boss?.won ?? null) : null}
        onClose={() => setShow(null)}
      />
      <AchievementUnlock
        card={show === 'achievements' ? unlockedCard(achIxs) : null}
        onClose={() => setShow(null)}
        onSeeAll={() => {
          setShow(null);
          router.push('/achievements');
        }}
      />
    </SafeAreaView>
  );
}

/** A list row with a chevron, as the design system's ListRow: a title, a line under it, and it opens something. */
function Row({ title, meta, onPress }: { title: string; meta: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title + '. ' + meta}
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 56, padding: t.space[4], borderRadius: t.radius.lg, backgroundColor: pressed ? t.colors.mist : t.colors.surface, boxShadow: t.elevation.hairline })}
    >
      <View style={{ flex: 1 }}>
        <Subheading>{title}</Subheading>
        <Body tone="muted" style={{ marginTop: t.space[1] }}>{meta}</Body>
      </View>
      <Text style={{ color: t.colors.accentDeep, fontSize: t.text.xl }}>›</Text>
    </Pressable>
  );
}
