import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';
import { bossStage } from '@moonshot/core/boss/derive';
import { replayFrom } from '@moonshot/core/profile/summary';
import { isDone } from '@moonshot/core/streak/now';
import type { Charm } from '@moonshot/core/moonwalk/charms';
import { charmDay, plannedDaysOf, startedToday, type CharmDay, type CharmPick, type CharmSpend } from '@moonshot/core/moonwalk/today';
import { usePlanContext } from '../data/PlanContext';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { useTheme } from '../ui/theme';
import { Body, Micro, Subheading } from '../ui/Type';
import { moonwalkNow } from './tracks';

// Today's charm on the Calendar's Day view, as the web's (moonwalk spec, rules 11–14; calendar spec, rules 1 and 3):
// one row at the foot of the quest (or boss) card with Use and Change, or Pick a charm; the Streak Ward question in a
// card of its own; and the picker. The rules are shared (core moonwalk/today.ts); the phone saves through its own
// database client, as the web's data layer does.

const OFFLINE = 'This needs a connection. Try again when you have signal.';

export type Look = { tint: string; fill: string; deep: string };
export function lookOf(t: ReturnType<typeof useTheme>, c: Pick<Charm, 'color'>): Look {
  const k = t.colors as unknown as Record<string, string>;
  return { tint: k[c.color + 'Tint'], fill: k[c.color], deep: c.color === 'slate' ? t.colors.slate : k[c.color + 'Deep'] };
}

/** A charm's mark until the charms have art of their own: a crescent around a star, in the charm's color on its tint. A
 * recipe not known yet is a dashed ring with a question mark, as on the web's Charm Table. */
export function CharmGlyph({ look, size = 44, known = true }: { look: Look; size?: number; known?: boolean }) {
  const t = useTheme();
  if (!known)
    return (
      <View importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.colors.mist, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24">
          <Circle cx="12" cy="12" r="9" fill="none" stroke={t.colors.outline} strokeWidth={1.6} strokeDasharray="3 3" />
          <SvgText x="12" y="16.5" textAnchor="middle" fontSize="12" fontWeight="700" fill={t.colors.outline}>
            ?
          </SvgText>
        </Svg>
      </View>
    );
  return (
    <View importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: look.tint, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24">
        <Path d="M14 3a9 9 0 1 0 7 14.6A7.5 7.5 0 0 1 14 3z" fill={look.fill} stroke={look.deep} strokeWidth={1.5} strokeLinejoin="round" />
        <Path d="M16.5 7l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z" fill={look.fill} stroke={look.deep} strokeWidth={1.5} strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

/** Today's charm and what its buttons do. `say` shows the page's notice. */
export function useTodayCharm(todayIso: string, on: boolean, say: (text: string) => void) {
  const { model, db, reload, liveOf } = usePlanContext();
  const [pick, setPick] = useState<CharmPick | null>(null);
  const [declined, setDeclined] = useState('');
  const [busy, setBusy] = useState(false);
  const cd: CharmDay | null = useMemo(() => {
    if (!on || !model || !model.charmsReady || !model.moonwalkReady) return null;
    const done = (av: Parameters<typeof isDone>[1]) => isDone(model, av);
    const ctx = replayFrom(model, todayIso);
    const s = bossStage(ctx);
    const todays = model.entries.filter((x) => x.iso === todayIso);
    const started = startedToday(model, todayIso, done) || todays.some((x) => !!liveOf(x.av.id)?.clock || !!moonwalkNow().tracks[x.av.id]);
    return charmDay({
      model,
      todayIso,
      hour: new Date().getHours(),
      fight: s.bossFight,
      todayPlan: s.bossTodayPlan,
      days: plannedDaysOf(model, todayIso, done),
      shielded: ctx.shieldedDays,
      started,
      declinedWard: declined === todayIso,
      pick,
    });
  }, [on, model, todayIso, pick, declined, liveOf]);

  const run = async (work: () => Promise<boolean>, text: string) => {
    if (busy) return;
    setBusy(true);
    const ok = await work().catch(() => false);
    setBusy(false);
    if (!ok) return say(OFFLINE);
    setPick(null);
    await reload();
    if (text) say(text);
  };
  const ok = (r: { error: unknown }) => !r.error;
  const save = (sp: CharmSpend) =>
    run(async () => {
      const at = new Date().toISOString();
      const used = await db.from('moonwalk_charms').update({ used_at: at, used_day: todayIso, used_for: sp.made ? null : sp.usedFor }).eq('id', sp.rowId).is('used_at', null);
      if (!ok(used) || !sp.made) return ok(used);
      if (sp.made.spend.length && !ok(await db.from('moonwalk_finds').update({ spent_at: at }).in('id', sp.made.spend).is('spent_at', null))) return false;
      return ok(await db.from('moonwalk_finds').insert([{ find_id: sp.made.findId, source: sp.made.source, slot: 0 }]));
    }, sp.text);

  return {
    cd,
    busy,
    pick,
    use: () => {
      const r = cd?.useRec();
      if (r && 'open' in r) setPick(r.open);
      else if (r) void save(r.save);
    },
    change: () => {
      const id = cd?.usedRowId;
      const key = cd?.used?.key ?? null;
      if (!id || !cd?.canChange) return;
      void run(async () => ok(await db.from('moonwalk_charms').update({ used_at: null, used_day: null, used_for: null, used_entry: null }).eq('id', id)), '').then(() => setPick({ key, target: null }));
    },
    open: () => setPick({ key: null, target: null }),
    close: () => setPick(null),
    choose: (patch: Partial<CharmPick>) => setPick((p) => ({ ...(p || { key: null }), ...patch })),
    usePicked: () => {
      const key = cd?.picker.key;
      const sp = key && !cd?.picker.why ? cd?.spend(key) : null;
      if (sp) void save(sp);
    },
    wardNo: () => setDeclined(todayIso),
  };
}
export type TodayCharm = ReturnType<typeof useTodayCharm>;

/** A tertiary link: an action inside a row. */
function Link({ label, onPress, a11y }: { label: string; onPress: () => void; a11y?: string }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y ?? label} onPress={onPress} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[2] }}>
      <Text style={{ color: t.colors.accentDeep, fontSize: t.text.base, fontWeight: t.weight.semibold }}>{label}</Text>
    </Pressable>
  );
}

/** The one-row form: the charm, what it is, and Use / Change (or Pick a charm). `inline` sits inside another card, under
 * a line; otherwise it's a card of its own (a rest day). Nothing shows while the Streak Ward question is up. */
export function TodayCharmRow({ c, inline }: { c: TodayCharm; inline?: boolean }) {
  const t = useTheme();
  const v = c.cd;
  if (!v || !v.show || v.ward) return null;
  const shown = v.used || v.rec?.charm || null;
  const label = v.used ? 'Today’s charm' : v.rec ? 'Recommended charm' + (v.rec.count > 1 ? ' · ×' + v.rec.count : '') : 'Today’s charm';
  return (
    <View
      accessibilityLabel="Today’s charm"
      style={[
        { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: t.space[3], rowGap: t.space[2] },
        inline
          ? { marginTop: t.space[3], paddingTop: t.space[3], borderTopWidth: 1, borderTopColor: t.colors.line }
          : { marginTop: t.space[3], padding: t.space[3], borderRadius: t.radius.lg, backgroundColor: t.colors.surface, boxShadow: t.elevation.hairline },
      ]}
    >
      {shown ? <CharmGlyph look={lookOf(t, shown)} size={36} /> : null}
      <View style={{ flexGrow: 1, flexBasis: 128, minWidth: 0 }}>
        <Micro>{label}</Micro>
        {shown ? (
          <Body bold>
            {shown.name}
            {v.used ? <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.regular }}>{v.canChange ? ' · on today' : ' · working today'}</Text> : null}
          </Body>
        ) : (
          <Body tone="muted">{v.rest}</Body>
        )}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1], marginLeft: 'auto' }}>
        {v.used ? (
          v.canChange ? <Link label="Change" a11y="Change today’s charm" onPress={c.change} /> : null
        ) : v.rec ? (
          <>
            <Button label="Use" a11y={'Use ' + v.rec.charm.name + ' today'} variant="outline" size="sm" busy={c.busy} onPress={c.use} />
            <Link label="Change" a11y="Change today’s charm" onPress={c.open} />
          </>
        ) : (
          <Button label="Pick a charm" variant="outline" size="sm" onPress={c.open} />
        )}
      </View>
    </View>
  );
}

/** The Streak Ward question: a card of its own, a one-time choice with a midnight deadline. */
export function StreakWardCard({ c }: { c: TodayCharm }) {
  const t = useTheme();
  const v = c.cd;
  if (!v || !v.show || !v.ward || !v.rec) return null;
  const rec = v.rec;
  return (
    <View accessibilityLabel="Today’s charm" style={{ marginTop: t.space[4], padding: t.space[4], borderRadius: t.radius.lg, backgroundColor: t.colors.surface, boxShadow: t.elevation.hairline }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: t.space[3] }}>
        <Subheading style={{ flex: 1 }}>{'Save your ' + v.ward.streak + '-day streak?'}</Subheading>
        <Text style={{ color: t.colors.muted, fontSize: t.text.sm }}>1 a day</Text>
      </View>
      <Body tone="slate" style={{ marginTop: t.space[1] }}>{rec.reason}</Body>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3], marginTop: t.space[3], padding: t.space[3], borderRadius: t.radius.md, borderWidth: 2, borderColor: t.colors.accent, backgroundColor: t.colors.surface }}>
        <CharmGlyph look={lookOf(t, rec.charm)} />
        <View style={{ flex: 1 }}>
          <Micro>{'Recommended' + (rec.count > 1 ? ' · ×' + rec.count : '')}</Micro>
          <Body bold>{rec.charm.name}</Body>
          <Body tone="muted">{(rec.count === 1 ? '1 held' : rec.count + ' held') + '. It counts as today’s charm.'}</Body>
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2], marginTop: t.space[3] }}>
        <Button label={'Use a ' + rec.charm.name} variant="outline" busy={c.busy} onPress={c.use} />
        <Button label="Let it go, keep today’s charm" variant="quiet" onPress={c.wardNo} />
      </View>
      <Text style={{ color: t.colors.muted, fontSize: t.text.sm, marginTop: t.space[2], lineHeight: t.lineHeight(t.text.sm) }}>
        Pick by midnight to keep your streak. If you don’t, your ward stays saved for another day.
      </Text>
    </View>
  );
}

/** Picks today's charm from the ones held: the recommended one is selected when it opens. */
export function CharmPickerSheet({ c }: { c: TodayCharm }) {
  const t = useTheme();
  const v = c.cd;
  if (!v || !c.pick) return null;
  const p = v.picker;
  const chip = (key: string, label: string, on: boolean, onPress: () => void) => (
    <Pressable
      key={key}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space[3], borderRadius: t.radius.full, borderWidth: 1.5, borderColor: on ? t.colors.accent : t.colors.line, backgroundColor: t.colors.surface }}
    >
      <Text style={{ color: t.colors.ink, fontSize: t.text.sm, fontWeight: on ? t.weight.semibold : t.weight.regular }}>{label}</Text>
    </Pressable>
  );
  return (
    <Sheet open onClose={c.close} title="Today’s charm">
      <Body tone="slate">{p.now ? 'This one works as soon as you use it, so it can’t be changed after.' : 'You can change it until it starts working.'}</Body>
      {p.list.length ? (
        <View accessibilityRole="radiogroup" accessibilityLabel="Charms you hold" style={{ marginTop: t.space[4], gap: t.space[2] }}>
          {p.list.map((x) => (
            <Pressable
              key={x.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: x.selected, disabled: x.disabled }}
              disabled={x.disabled}
              onPress={() => c.choose({ key: x.key, target: null })}
              style={{ padding: t.space[3], borderRadius: t.radius.md, borderWidth: x.selected ? 2 : 1, borderColor: x.selected ? t.colors.accent : t.colors.line, backgroundColor: t.colors.surface, opacity: x.disabled ? 0.55 : 1 }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
                <CharmGlyph look={lookOf(t, x.charm)} size={36} />
                <View style={{ flex: 1 }}>
                  <Body bold>{(x.recommended ? 'Recommended · ' : '') + x.charm.name + ' ×' + x.count}</Body>
                  <Body tone="muted">{x.charm.what + '. ' + x.note}</Body>
                </View>
              </View>
              {x.selected && p.targetLabel ? (
                <View style={{ marginTop: t.space[2], gap: t.space[2] }}>
                  {p.wishSets.length ? (
                    <View accessibilityRole="radiogroup" accessibilityLabel="Set" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
                      {p.wishSets.map((s) => chip(s.key, s.label, s.on, () => c.choose({ set: s.set, target: null })))}
                    </View>
                  ) : null}
                  <View accessibilityRole="radiogroup" accessibilityLabel={p.targetLabel} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space[2] }}>
                    {p.targets.map((x2) => chip(x2.key, x2.label, x2.on, () => c.choose({ target: x2.key })))}
                  </View>
                </View>
              ) : null}
            </Pressable>
          ))}
        </View>
      ) : (
        <Body tone="muted" style={{ marginTop: t.space[4] }}>You don’t hold any charms yet. Craft one at the Charm Table, under Profile.</Body>
      )}
      {p.list.length && p.why ? <Body tone="muted" style={{ marginTop: t.space[3] }}>{p.why}</Body> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: t.space[2], marginTop: t.space[4] }}>
        <Button label="Cancel" variant="quiet" onPress={c.close} />
        <Button label={p.name ? 'Use ' + p.name + ' today' : 'Use today'} busy={c.busy} disabled={!!p.why} onPress={c.usePicked} />
      </View>
    </Sheet>
  );
}
