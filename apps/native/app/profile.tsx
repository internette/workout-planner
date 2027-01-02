import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, Linking, Modal, Pressable, ScrollView, Text, View, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { isoOf } from '@moonshot/core/helpers';
import { RANK_LADDER, RANK_XP, type RankColor } from '@moonshot/core/constants';
import { profileSummary } from '@moonshot/core/profile/summary';
import { bossName } from '@moonshot/core/boss/bosses';
import { bossColor } from '@moonshot/core/boss/trophies';
import { BossGlyph } from '../src/boss/BossGlyph';
import { useWornCrest } from '../src/boss/crest';
import { WEB_URL } from '../src/api';
import { usePlanContext } from '../src/data/PlanContext';
import { SyncPill } from '../src/ui/SyncPill';
import { TabBar } from '../src/ui/TabBar';
import { useTheme } from '../src/ui/theme';

type Theme = ReturnType<typeof useTheme>;

/** A rank drawn in its own color: its badge's fill and words, and its gem. The last rank is the gem's own look. */
const rankLook = (t: Theme, color: RankColor) => {
  const c = t.colors as unknown as Record<string, string>;
  if (color === 'gem') return { fill: t.colors.accent, ink: t.colors.surface, gem: t.colors.surface };
  return { fill: c[color + 'Tint'], ink: color === 'slate' ? t.colors.slate : c[color + 'Deep'], gem: c[color] };
};

function Gem({ color, faded = false }: { color: string; faded?: boolean }) {
  return (
    <Svg width={12} height={12} viewBox="0 0 12 12" style={{ opacity: faded ? 0.35 : 1 }}>
      <Path d="M6 0.5 11.5 6 6 11.5 0.5 6Z" fill={color} />
    </Svg>
  );
}

/**
 * Profile, as the web app has it (profile spec, rules 1–4): the header card (picture, name, when they started, the rank
 * and XP to the next one), then This week and Collections, each a card of rows with a line and a chevron. The gear
 * opens Settings; Quests, Bosses and Achievements open their pages, and the other rows' own pages still open in the web app. A
 * crest worn from the Bosses page takes the badge's place on the picture.
 */
export default function Profile() {
  const t = useTheme();
  const router = useRouter();
  const { model, session } = usePlanContext();
  // Opened from What you earned's new rank, it starts with Ranks open.
  const { ranks: openRanks } = useLocalSearchParams<{ ranks?: string }>();
  const [ranks, setRanks] = useState(!!openRanks);
  const [xpInfo, setXpInfo] = useState(false);
  const todayIso = isoOf(new Date());
  const user = session.user as { name?: string; email?: string; picture?: string; created_at?: string } | null;
  const v = useMemo(() => (model ? profileSummary(model, todayIso, user?.created_at ?? null) : null), [model, todayIso, user?.created_at]);
  const [photoFailed, setPhotoFailed] = useState(false);
  const crest = useWornCrest(v?.bossesWon);
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;

  // What to call them: the name chosen in the app, else their sign-in's (not when it's only their email), else the
  // part of the email before the @.
  const chosen = model?.profile?.name?.trim();
  const signIn = user?.name && user.name !== user.email ? user.name.trim() : '';
  const name = chosen || signIn || user?.email?.split('@')[0] || 'You';
  const web = (path: string) => () => Linking.openURL(WEB_URL + path);
  const look = v ? rankLook(t, v.rank.color) : null;
  const crestLook = (k: number) => {
    const c = t.colors as unknown as Record<string, string>;
    const color = bossColor(k);
    return { tint: c[color + 'Tint'] ?? t.colors.accentTint, deep: color === 'slate' ? t.colors.slate : (c[color + 'Deep'] ?? t.colors.accentDeep) };
  };

  const rows = (list: { title: string; meta: string; onPress: () => void }[]) => (
    <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, overflow: 'hidden', marginTop: t.space[3] }}>
      {list.map((r, i) => (
        <Pressable
          key={r.title}
          accessibilityRole="button"
          accessibilityLabel={r.title + ', ' + r.meta}
          onPress={r.onPress}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.space[3], minHeight: 60, paddingVertical: t.space[3], paddingHorizontal: t.space[4], borderTopWidth: i ? 1 : 0, borderTopColor: t.colors.line, backgroundColor: pressed ? t.colors.mist : 'transparent' })}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: t.colors.ink, fontSize: t.text.lg, fontWeight: t.weight.semibold }}>{r.title}</Text>
            <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[1] }}>{r.meta}</Text>
          </View>
          <Text importantForAccessibility="no" style={{ color: t.colors.muted, fontSize: t.text.xl }}>
            ›
          </Text>
        </Pressable>
      ))}
    </View>
  );
  const section = (title: string) => (
    <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6, marginTop: t.space[6] }}>
      {title.toUpperCase()}
    </Text>
  );

  const thisWeek = v ? [{ title: 'Quests', meta: v.quests, onPress: () => router.push('/quests') }] : [];
  if (v?.program) {
    const p = v.program;
    thisWeek.push({ title: p.title, meta: p.meta, onPress: () => (p.running && p.programId ? router.push({ pathname: '/program/[id]', params: { id: p.programId } }) : router.push({ pathname: '/program-run/[id]', params: { id: p.runId } })) });
  }
  const collections = v
    ? [
        { title: 'Bosses', meta: v.bosses, onPress: () => router.push('/bosses') },
        { title: 'Achievements', meta: v.achievements, onPress: () => router.push('/achievements') },
        ...(v.moonwalk || []).map((r) => ({ title: r.title, meta: r.meta, onPress: r.key === 'charms' ? web('/profile/charms') : () => router.push('/starbook') })),
        ...(v.programs ? [{ title: 'All your programs', meta: v.programs, onPress: () => router.push('/programs') }] : []),
      ]
    : [];

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.colors.canvas }}>
      <ScrollView contentContainerStyle={{ padding: t.space[5], paddingBottom: t.space[7] }}>
        <SyncPill />
        {/* One page top: the title, and the gear for Settings at the right. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: t.space[4] }}>
          <Text accessibilityRole="header" style={{ flex: 1, color: t.colors.ink, fontSize: t.text['2xl'], fontWeight: t.weight.bold }}>
            Profile
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => router.push('/settings')} style={{ width: 44, height: 44, borderRadius: t.radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.surface, boxShadow: t.elevation.hairline }}>
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={t.colors.accent} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <Circle cx="12" cy="12" r="3" />
              <Path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </Svg>
          </Pressable>
        </View>

        {v && look ? (
          <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[5], flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[4] }}>
            {/* The picture in its ring, the initial under it, and the rank's gem on the badge. */}
            <View style={{ width: 86, height: 86, borderRadius: t.radius.full, backgroundColor: t.colors.accent, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ position: 'absolute', top: 3, left: 3, right: 3, bottom: 3, borderRadius: t.radius.full, backgroundColor: t.colors.surface }} />
              <View style={{ position: 'absolute', top: 6, left: 6, right: 6, bottom: 6, borderRadius: t.radius.full, backgroundColor: t.colors.accentDeep, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                <Text style={{ color: t.colors.surface, fontSize: t.text['3xl'], fontWeight: t.weight.bold }}>{name.charAt(0).toUpperCase()}</Text>
                {user?.picture && !photoFailed ? <Image source={{ uri: user.picture }} onError={() => setPhotoFailed(true)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} accessibilityIgnoresInvertColors /> : null}
              </View>
              {/* Boss loot: a beaten boss's crest, when one is worn, takes the badge's place. */}
              {crest != null ? (
                <View
                  accessibilityRole="image"
                  accessibilityLabel={'Wearing ' + bossName(crest).replace(/^The /, 'the ') + '’s crest'}
                  style={{ position: 'absolute', right: -6, bottom: -6, width: 34, height: 34, borderRadius: t.radius.full, backgroundColor: crestLook(crest).tint, borderWidth: 2, borderColor: t.colors.surface, boxShadow: t.elevation.raised, alignItems: 'center', justifyContent: 'center' }}
                >
                  <BossGlyph k={crest} fill={crestLook(crest).deep} size={22} solid />
                </View>
              ) : (
                <View style={{ position: 'absolute', right: -2, bottom: -2, width: 28, height: 28, borderRadius: t.radius.full, backgroundColor: t.colors.surface, boxShadow: t.elevation.raised, alignItems: 'center', justifyContent: 'center' }}>
                  <Gem color={v.rank.color === 'gem' ? t.colors.accent : look.gem} />
                </View>
              )}
            </View>
            <View style={{ flex: 1, minWidth: 200 }}>
              <Text accessibilityRole="header" style={{ color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>
                {name}
              </Text>
              {v.since ? <Text style={{ color: t.colors.muted, fontSize: t.text.base, marginTop: t.space[1] }}>{v.since}</Text> : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={v.rank.name + ', see all ' + v.rank.count + ' ranks'}
                onPress={() => setRanks(true)}
                style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: t.space[2], marginTop: t.space[2], minHeight: 44, paddingHorizontal: t.space[4], paddingLeft: t.space[3], borderRadius: t.radius.full, backgroundColor: look.fill }}
              >
                <Gem color={look.gem} />
                <Text style={{ color: look.ink, fontSize: t.text.base, fontWeight: t.weight.bold }}>{v.rank.name}</Text>
                <Text style={{ color: look.ink, fontSize: t.text.sm, opacity: 0.8 }}>›</Text>
              </Pressable>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space[2], marginTop: t.space[4] }}>
                <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: v.barPct }} style={{ flexGrow: 1, flexBasis: 180, maxWidth: 260, height: 8, borderRadius: t.radius.full, backgroundColor: t.colors.mist, overflow: 'hidden' }}>
                  <View style={{ width: v.barPct + '%', height: '100%', backgroundColor: t.colors.accent, borderRadius: t.radius.full }} />
                </View>
                <Text style={{ flexShrink: 1, color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{v.line}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="How XP works" accessibilityState={{ expanded: xpInfo }} onPress={() => setXpInfo((x) => !x)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={t.colors.muted} strokeWidth={2} strokeLinecap="round">
                    <Circle cx="12" cy="12" r="10" />
                    <Path d="M12 16v-4M12 8h.01" />
                  </Svg>
                </Pressable>
              </View>
              {xpInfo ? (
                <View style={{ marginTop: t.space[2], padding: t.space[3], borderRadius: t.radius.md, backgroundColor: t.colors.canvas, borderWidth: 1, borderColor: t.colors.line }}>
                  <Text style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>How progress works</Text>
                  <Text style={{ color: t.colors.ink, fontSize: t.text.base, marginTop: t.space[2], lineHeight: t.lineHeight(t.text.base) }}>
                    Each exercise you complete earns 10 XP, and finishing a whole workout earns 50 XP on top. Ranks unlock at fixed XP totals.
                  </Text>
                  <Text style={{ color: t.colors.accentDeep, fontSize: t.text.lg, fontWeight: t.weight.bold, marginTop: t.space[3] }}>{v.xpLine}</Text>
                </View>
              ) : null}
            </View>
          </View>
        ) : null}

        {v ? (
          <>
            {section('This week')}
            {rows(thisWeek)}
            {section('Collections')}
            {rows(collections)}
          </>
        ) : null}
      </ScrollView>
      <TabBar current="profile" />
      {v ? <RanksSheet open={ranks} onClose={() => setRanks(false)} current={v.rank.index} xp={v.xp} /> : null}
    </SafeAreaView>
  );
}

/** The Ranks dialog: the whole ladder, the current rank in its own colors, the ones reached on canvas, the rest quiet. */
function RanksSheet({ open, onClose, current, xp }: { open: boolean; onClose: () => void; current: number; xp: number }) {
  const t = useTheme();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close" onPress={onClose} style={{ flex: 1, backgroundColor: t.colors.scrim }} />
      <View style={{ maxHeight: '85%', backgroundColor: t.colors.surface, borderTopLeftRadius: t.radius.xl, borderTopRightRadius: t.radius.xl, padding: t.space[5], paddingBottom: t.space[7] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text accessibilityRole="header" style={{ flex: 1, color: t.colors.ink, fontSize: t.text.xl, fontWeight: t.weight.bold }}>
            Ranks
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: t.colors.muted, fontSize: t.text.xl }}>×</Text>
          </Pressable>
        </View>
        <Text style={{ color: t.colors.slate, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>
          {'Rank ' + (current + 1) + ' of ' + RANK_LADDER.length + ' · ' + xp.toLocaleString('en-US') + ' XP'}
        </Text>
        <Text style={{ color: t.colors.slate, fontSize: t.text.base, marginTop: t.space[2], lineHeight: t.lineHeight(t.text.base) }}>
          Earned with experience — 10 XP per exercise completed, 50 XP per workout finished.
        </Text>
        <FlatList
          style={{ marginTop: t.space[4] }}
          data={RANK_LADDER}
          keyExtractor={(r) => r.name}
          initialScrollIndex={Math.max(0, current - 3)}
          getItemLayout={(_, i) => ({ length: 48, offset: 52 * i, index: i })}
          ItemSeparatorComponent={() => <View style={{ height: 4 }} />}
          renderItem={({ item: r, index: i }) => {
            const cur = i === current;
            const reached = i < current;
            const look = rankLook(t, r.color);
            return (
              <View style={{ height: 48, flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingHorizontal: t.space[3], borderRadius: t.radius.md, backgroundColor: cur ? look.fill : reached ? t.colors.canvas : 'transparent' }}>
                <Gem color={r.color === 'gem' ? t.colors.accent : look.gem} faded={!cur && !reached} />
                <Text style={{ flex: 1, color: cur ? look.ink : reached ? t.colors.slate : t.colors.muted, fontSize: t.text.base, fontWeight: cur ? t.weight.bold : t.weight.medium }}>{r.name}</Text>
                <Text style={{ color: cur ? look.ink : reached ? t.colors.slate : t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{i === 0 ? 'Start' : RANK_XP[i - 1].toLocaleString('en-US') + ' XP'}</Text>
              </View>
            );
          }}
        />
      </View>
    </Modal>
  );
}
