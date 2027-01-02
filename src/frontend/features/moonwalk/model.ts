// Moonwalk on screen: the card on a Run/Walk or Cycling session that tracks it by GPS, the pouch it opens when it's
// finished, and the Starbook on Profile. Only Run/Walk and Cycling sessions collect.
import type { Ctx } from '../planner/store/types';
import type { PlannerLogic } from '../planner/store/PlannerLogic';
import { FINDS, FIND_COUNT, PER_SET, RARITIES, SETS, rarityOf } from '@moonshot/core/moonwalk/catalog';
import { addFix, newTrack, starMiles, starsOf, MAX_STARS, type Fix, type Track } from '@moonshot/core/moonwalk/track';
import { knownCells, rememberCells, takeGlimmer, takenGlimmers } from './storage';
import { glimmerDay } from '@moonshot/core/moonwalk/glimmers';
import { charmNote, collecting, glimmersFor as glimmersAround, glimmersInReach, perStar, pouchOf, pouchStars, pouchWords, stopQuestion } from '@moonshot/core/moonwalk/card';
import { todayEffect } from '@moonshot/core/moonwalk/effects';
import type { Effect } from '@moonshot/core/moonwalk/charms';
import * as db from '@/frontend/data/plannerData';

const look = (rarity: (typeof RARITIES)[number]['key']) => {
  const c = rarityOf(rarity).color;
  return { tint: `var(--color-${c}-tint)`, deep: c === 'slate' ? 'var(--color-slate)' : `var(--color-${c}-deep)`, fill: `var(--color-${c})` };
};

/** One more GPS fix for a session being tracked. Called by useMoonwalk, outside a render. */
export function trackFix(logic: PlannerLogic, id: string, f: Fix) {
  const t = (logic.state.moonwalk || {})[id];
  if (!t) return;
  const known = knownCells();
  const next = addFix(t, f, (c) => known.has(c));
  if (next !== t) logic.s({ moonwalk: { ...logic.state.moonwalk, [id]: next } });
  collectNear(logic, id, next, todayEffect(logic.model));
}

/** The glimmers around the session's last fix that are still there today. */
export const glimmersFor = (t: Track, fx: Effect | null, ring?: number) => glimmersAround(t, fx, takenGlimmers(glimmerDay()), ring);
export { pouchStars };

// Walking within reach of a glimmer picks it up: it's saved to the session, and the card says what it was.
function collectNear(logic: PlannerLogic, id: string, t: Track, fx: Effect | null) {
  const model = logic.model;
  if (!model || !model.moonwalkReady) return;
  const day = glimmerDay();
  glimmersInReach(t, fx, takenGlimmers(day)).forEach((g) => {
      takeGlimmer(day, g.key);
      const isNew = !model.found.some((r) => r.findId === g.findId);
      try {
        navigator.vibrate?.(80);
      } catch {
        // No vibration here: the card still says it.
      }
      logic.s({ mwFound: { findId: g.findId, isNew, at: Date.now() } });
      void logic.save(() => db.saveGlimmer(id, g.findId, g.slot));
    });
}
export function trackError(logic: PlannerLogic, id: string, error: string) {
  const t = (logic.state.moonwalk || {})[id];
  if (t && t.error !== error) logic.s({ moonwalk: { ...logic.state.moonwalk, [id]: { ...t, error } } });
}

export { pouchOf };

/** Saves a finished session's pouch, if it was tracked, and says what's in it. The track goes once it's saved. */
export async function openPouch(logic: PlannerLogic, id: string, bossFight: boolean) {
  const t = (logic.state.moonwalk || {})[id];
  const model = logic.model;
  if (!t || !model || !model.moonwalkReady) return null;
  const finds = pouchOf(id, t, model.found, bossFight, todayEffect(model));
  await db.savePouch(id, finds.map((f) => f.id));
  rememberCells(t.cells);
  return { entryId: id, finds, miles: t.miles, ride: t.ride };
}

export function moonwalkVals(ctx: Ctx) {
  const { logic, st, selAct, selRide, rideDone, timerKey, timerRunning, timerState, bossFight } = ctx;
  const model = logic.model;
  const ready = !!model && model.moonwalkReady;
  const found = (model && model.found) || [];
  const tracks = st.moonwalk || {};
  const fx = todayEffect(model);

  // The session on screen: a Run/Walk or Cycling session today, not done yet.
  const id = selAct ? selAct.id : '';
  const track = id ? tracks[id] || null : null;
  const canCollect = ready && !!selAct && !!selRide && selAct.s === 't' && !rideDone;
  const ride = !!selRide && !selRide.run;
  const card = track
    ? collecting({ track, fx, gone: takenGlimmers(glimmerDay()), clock: !timerState ? 'none' : !timerRunning ? 'paused' : 'running' })
    : null;
  const stars = card ? card.stars : 0;

  // A finished session whose pouch didn't save: it can be opened again.
  const unopened = ready && !!selAct && !!track && rideDone && starsOf(track) > 0;

  // The session being tracked right now, wherever the app is: the one whose clock is running.
  const watching = Object.keys(tracks).find((k) => (st.workoutTimer || {})[k]?.runningSince) || null;

  // The Starbook.
  const copies = new Map<number, number>();
  found.forEach((r) => copies.set(r.findId, (copies.get(r.findId) || 0) + 1));
  const stamped = copies.size;
  const setIx = Math.min(SETS.length - 1, Math.max(0, st.starbookSet ?? 0));
  const setFinds = FINDS.slice(setIx * PER_SET, (setIx + 1) * PER_SET);
  const tile = (fid: number) => {
    const f = FINDS[fid];
    const n = copies.get(fid) || 0;
    return { key: String(fid), name: n ? f.name : 'Not found yet', rarity: f.rarity, rarityLabel: rarityOf(f.rarity).label, found: n > 0, copies: n, ...look(f.rarity) };
  };
  const latest = found
    .slice(-3)
    .reverse()
    .map((r, i) => ({ ...tile(r.findId), key: r.findId + '-' + i, setName: SETS[FINDS[r.findId].set].name }));

  const pouch = st.pouch || null;
  const pouchText = pouch ? pouchWords(pouch) : null;
  const justFound = st.mwFound && Date.now() - st.mwFound.at < 6000 ? st.mwFound : null;
  return {
    mwMap: card ? card.map : null,
    mwNearby: card ? card.nearby : '',
    mwCompass: card ? card.compassLine : '',
    mwCharmNote: charmNote(fx),
    mwJustFound: justFound
      ? { name: FINDS[justFound.findId].name, rarity: FINDS[justFound.findId].rarity, rarityLabel: rarityOf(FINDS[justFound.findId].rarity).label, isNew: justFound.isNew, ...look(FINDS[justFound.findId].rarity) }
      : null,
    // The card on the session.
    mwShow: canCollect || unopened,
    mwOn: !!track,
    mwRide: ride,
    mwStart: () => logic.s({ moonwalk: { ...tracks, [id]: { ...newTrack(ride), boss: !!bossFight } } }),
    // Stopping throws the track away: its miles and the stars in the pouch. With something to lose it asks first,
    // as "Start over" does; Finds already picked up from glimmers are saved and stay either way.
    mwStop: () => {
      const stop = () => logic.s({ moonwalk: dropTrack(logic, id) });
      const q = track ? stopQuestion(track, stars) : null;
      if (!q) return stop();
      logic.s({ confirm: { kind: 'moonwalkStop', ...q, then: stop } });
    },
    mwMiles: card ? card.miles : '0.00',
    mwStars: stars,
    mwMaxStars: MAX_STARS,
    mwNext: card ? card.next : '',
    mwPer: perStar(ride),
    mwNewMiles: card ? card.newMiles : '',
    mwStatus: card ? card.status : '',
    mwError: !!track?.error,
    mwUnopened: unopened,
    mwOpen: () => logic.saveOnce('pouch', () => openPouch(logic, id, !!bossFight), (p: any) => (p ? { pouch: p, moonwalk: dropTrack(logic, id) } : {})),
    // For useMoonwalk: which session to follow.
    mwWatch: watching,
    mwTimerKey: timerKey,
    starMiles: starMiles(ride),

    // The pouch, opened.
    pouchOpen: !!pouch,
    pouchTitle: pouchText ? pouchText.title : '',
    pouchNote: pouchText ? pouchText.note : '',
    pouchFinds: pouch ? pouch.finds.map((f, i) => ({ ...tile(f.id), name: FINDS[f.id].name, key: f.id + '-' + i, isNew: f.isNew })) : [],
    closePouch: () => logic.s({ pouch: null }),
    pouchToStarbook: () => {
      const first = pouch && pouch.finds[0] ? FINDS[pouch.finds[0].id].set : 0;
      logic.s({ pouch: null });
      logic.nav({ screen: 'starbook', starbookSet: first, monthOpen: false });
    },

    // The Starbook.
    moonwalkReady: ready,
    isStarbook: st.screen === 'starbook',
    goStarbook: () => logic.nav({ screen: 'starbook', monthOpen: false }),
    sbLabel: stamped + ' of ' + FIND_COUNT,
    sbFound: stamped,
    sbTotal: FIND_COUNT,
    sbPct: (stamped / FIND_COUNT) * 100,
    sbLatest: latest,
    sbSets: SETS.map((s, k) => {
      const have = FINDS.slice(k * PER_SET, (k + 1) * PER_SET).filter((f) => copies.has(f.id)).length;
      return { key: s.key, label: s.name, on: k === setIx, have, pick: () => logic.s({ starbookSet: k }) };
    }),
    sbSetName: SETS[setIx].name,
    sbSetHint: SETS[setIx].hint,
    sbSetLabel: setFinds.filter((f) => copies.has(f.id)).length + ' of ' + PER_SET,
    sbTiles: setFinds.map((f) => tile(f.id)),
    sbRarities: RARITIES.map((r) => ({ key: r.key, label: r.label, per: r.perSet, ...look(r.key) })),
  };
}

const dropTrack = (logic: PlannerLogic, id: string) => {
  const { [id]: _gone, ...rest } = logic.state.moonwalk || {};
  return rest;
};

export { dropTrack };
