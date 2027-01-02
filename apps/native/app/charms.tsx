import { Redirect } from 'expo-router';
import { useMemo, useState } from 'react';
import { AccessibilityInfo, Text, View } from 'react-native';
import { isoOf } from '@moonshot/core/helpers';
import { bossStage } from '@moonshot/core/boss/derive';
import { replayFrom } from '@moonshot/core/profile/summary';
import { charmByKey } from '@moonshot/core/moonwalk/charms';
import { CHARM_TABLE_TITLE, PICK_INTRO, charmTable, madeText, pickedText } from '@moonshot/core/moonwalk/charmTable';
import { todayNum, usesByDay } from '@moonshot/core/moonwalk/effects';
import { usePlanContext } from '../src/data/PlanContext';
import { rarityLook } from '../src/moonwalk/MoonwalkCard';
import { CharmGlyph, lookOf } from '../src/moonwalk/TodayCharm';
import { Card, Notice, SpellbookPage } from '../src/spellbook/Page';
import { Button } from '../src/ui/Button';
import { Sheet } from '../src/ui/Sheet';
import { useTheme } from '../src/ui/theme';
import { Body } from '../src/ui/Type';

const OFFLINE = 'This needs a connection. Try again when you have signal.';

/**
 * The Charm Table, from Profile's My charms row, as the web app has it (moonwalk spec, rules 11–12): the satchel's
 * Finds by rarity, a Legendary recipe to pick after finishing a Starbook set (it asks first, since a pick is for good),
 * and every recipe by tier, still "???" until found, with Craft for the ones known. The rules are shared (core
 * moonwalk/charmTable.ts); the phone saves through its own database client, as the web's data layer does.
 */
export default function Charms() {
  const t = useTheme();
  const { model, session, db, reload } = usePlanContext();
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);
  const todayIso = isoOf(new Date());
  const v = useMemo(() => {
    if (!model) return null;
    const today = usesByDay(model).get(todayNum());
    return charmTable({
      found: model.found || [],
      charms: model.charms || [],
      bossWins: bossStage(replayFrom(model, todayIso)).bossWins,
      entries: model.entries,
      ready: model.charmsReady && model.moonwalkReady,
      todayName: today ? (charmByKey(today.row.charm)?.name ?? null) : null,
    });
  }, [model, todayIso]);
  if (!session.loading && !session.signedIn) return <Redirect href="/sign-in" />;
  if (!v) {
    return (
      <SpellbookPage eyebrow="" title={CHARM_TABLE_TITLE}>
        <Body tone="muted" style={{ marginTop: t.space[4] }}>
          Loading…
        </Body>
      </SpellbookPage>
    );
  }
  const say = (text: string) => {
    setNotice(text);
    if (text) AccessibilityInfo.announceForAccessibility(text);
  };
  const ok = (r: { error: unknown }) => !r.error;
  const run = async (work: () => Promise<boolean>, text: string) => {
    if (busy) return;
    setBusy(true);
    const done = await work().catch(() => false);
    setBusy(false);
    if (!done) return say(OFFLINE);
    await reload();
    say(text);
  };
  // Craft: spends the satchel Finds and held charms it takes, then adds the charm, as the web's data layer does.
  const craft = (key: string) => {
    const c = charmByKey(key)!;
    const plan = v.craftPlan(key);
    // Pressed while it can't be made: say what's missing.
    if ('why' in plan) return say(plan.why);
    void run(async () => {
      const at = new Date().toISOString();
      if (plan.spend.finds.length && !ok(await db.from('moonwalk_finds').update({ spent_at: at }).in('id', plan.spend.finds).is('spent_at', null))) return false;
      if (plan.spend.charms.length && !ok(await db.from('moonwalk_charms').update({ used_at: at, used_for: 'craft' }).in('id', plan.spend.charms).is('used_at', null))) return false;
      return ok(await db.from('moonwalk_charms').insert([{ kind: 'charm', charm: key }]));
    }, madeText(c.name));
  };
  const pick = (key: string) => {
    const c = charmByKey(key)!;
    setAsking(null);
    void run(async () => ok(await db.from('moonwalk_charms').insert([{ kind: 'recipe', charm: key }])), pickedText(c.name));
  };
  const asked = asking ? v.picks.find((p) => p.key === asking) : null;
  const label = (s: string, aside?: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: t.space[2] }}>
      <Text accessibilityRole="header" style={{ flex: 1, color: t.colors.ink, fontSize: t.text.sm, fontWeight: t.weight.semibold, letterSpacing: 0.6 }}>
        {s.toUpperCase()}
      </Text>
      {aside ? <Text style={{ color: t.colors.accentDeep, fontSize: t.text.sm, fontWeight: t.weight.semibold }}>{aside}</Text> : null}
    </View>
  );
  const box = { backgroundColor: t.colors.surface, borderRadius: t.radius.lg, boxShadow: t.elevation.hairline, padding: t.space[4], marginTop: t.space[4] } as const;
  return (
    <SpellbookPage eyebrow="" title={CHARM_TABLE_TITLE}>
      <Body tone="muted" style={{ marginTop: t.space[1] }}>
        {v.intro}
      </Body>
      <Notice text={notice} />
      <Card title="Satchel">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: t.space[4], rowGap: t.space[2] }}>
          {v.satchel.map((r) => {
            const l = rarityLook(t, r.key);
            return (
              <View key={r.key} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[1] }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: l.fill, borderWidth: 1.5, borderColor: l.deep }} />
                <Body>{r.n + ' ' + r.label}</Body>
              </View>
            );
          })}
        </View>
      </Card>
      {v.picks.length ? (
        <View style={box}>
          {label('Pick a Legendary recipe', v.picksLabel)}
          <Body tone="muted" style={{ marginTop: t.space[1] }}>
            {PICK_INTRO}
          </Body>
          <View style={{ gap: t.space[3], marginTop: t.space[3] }}>
            {v.picks.map((c) => (
              <View key={c.key} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space[3] }}>
                <CharmGlyph look={lookOf(t, c)} size={40} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Body bold>{c.name}</Body>
                  <Body tone="muted">{c.what + ' · ' + c.cost}</Body>
                </View>
                <Button label="Pick" variant="outline" size="sm" a11y={'Pick ' + c.name} onPress={() => setAsking(c.key)} />
              </View>
            ))}
          </View>
        </View>
      ) : null}
      {v.groups.map((g) => (
        <View key={g.key} accessibilityLabel={g.label} style={box}>
          {label(g.label)}
          {g.key === 'legendary' && v.locked ? (
            <Body tone="muted" style={{ marginTop: t.space[1] }}>
              {v.locked}
            </Body>
          ) : null}
          <View style={{ gap: t.space[4], marginTop: g.rows.length ? t.space[3] : 0 }}>
            {g.rows.map((c) => (
              <View key={c.key} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space[3] }}>
                <CharmGlyph look={lookOf(t, c)} size={40} known={c.known} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ color: c.known || c.pages ? t.colors.ink : t.colors.muted, fontSize: t.text.base, fontWeight: t.weight.semibold }}>
                    {c.name}
                    {c.held ? <Text style={{ color: t.colors.muted, fontSize: t.text.sm, fontWeight: t.weight.medium }}>{' · ' + c.held + ' held'}</Text> : null}
                  </Text>
                  <Body tone="muted">{c.what}</Body>
                  {!c.known && c.pages ? (
                    <View accessibilityRole="progressbar" accessibilityLabel={c.name + ' recipe pages'} accessibilityValue={{ min: 0, max: 100, now: Math.round(c.pagePct), text: c.pages + ' of 3 pages' }} style={{ height: 8, maxWidth: 220, borderRadius: 4, backgroundColor: t.colors.mist, marginTop: t.space[2], overflow: 'hidden' }}>
                      <View style={{ width: c.pagePct + '%', height: 8, borderRadius: 4, backgroundColor: t.colors.accent }} />
                    </View>
                  ) : null}
                  {c.known ? <Text style={{ color: t.colors.slate, fontSize: t.text.sm, marginTop: t.space[1] }}>{c.cost + (c.need ? ' · ' + c.need : '')}</Text> : null}
                </View>
                {c.known ? <Button label="Craft" variant="outline" size="sm" a11y={'Craft ' + c.name + '. ' + c.cost + (c.need ? '. ' + c.need : '')} disabled={busy} onPress={() => craft(c.key)} /> : null}
              </View>
            ))}
          </View>
        </View>
      ))}
      {/* A pick is for good, so it asks first; the quiet answer is the main button. */}
      <Sheet open={!!asked} onClose={() => setAsking(null)} title={asked ? asked.ask.title : ''}>
        <Body tone="slate">{asked ? asked.ask.body : ''}</Body>
        <View style={{ flexDirection: 'row', gap: t.space[2], marginTop: t.space[5] }}>
          <View style={{ flex: 1 }}>
            <Button variant="outline" label={asked ? asked.ask.label : ''} onPress={() => asked && pick(asked.key)} busy={busy} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label={asked ? asked.ask.cancelLabel : ''} onPress={() => setAsking(null)} />
          </View>
        </View>
      </Sheet>
    </SpellbookPage>
  );
}
