'use client';

import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { CALENDAR_KEY, PlannerLogic } from './store/PlannerLogic';
import { useViewport } from './useViewport';
import { pathForState, stateForPath } from './routes';
import { exerciseDraftDirty, noticePatch, workoutDraftDirty } from '@/frontend/shared/helpers';
import { draftToKeep, draftToRestore } from '../editor/draftKeep';
import { DRAFT_BACK } from '@moonshot/core/editor/keepDraft';
import type { Account } from '@/shared/auth';
import { logoutUrl } from '../auth/links';
import { forgetPlan, keepBuildFiles } from '@/frontend/data/offlinePlan';
import { SignedOutDialog } from '../auth/SignedOutDialog';
import { onSignedOut, welcomeHere } from '@/frontend/data/session';
import { useWindowEvent } from '@moonshot/design-system/utils';
import { PlannerView } from './PlannerView';
import { PlannerStatus } from './PlannerStatus';
import { InstallPrompt } from '../install/InstallPrompt';
import { useInstallPrompt } from '../install/useInstallPrompt';
import { useWorkoutClock } from '../live/useWorkoutClock';
import { useWakeLock } from '../live/useWakeLock';
import { leaveChoice } from '../live/settings';
import { Celebration } from '@moonshot/design-system/celebration';
import { BossBattle } from '../boss/BossBattle';
import type { PlannerVals } from './store/types';
import { AchievementUnlock } from '../achievements/AchievementUnlock';
import { PouchDialog } from '../moonwalk/PouchDialog';
import { ceremoniesWait as waitForCeremonies, ceremonyPlays, earnedRows, type Earned } from '@moonshot/core/ceremonies';
import { useBossLoot, useMoonwalk } from '../moonwalk/useMoonwalk';
import { CharmPicker } from '../moonwalk/CharmPicker';
import { setMoonwalkAccount, tracksKey } from '../moonwalk/storage';
import { Tour } from '../tour/Tour';
import { markTourSeen, tourSeen } from '../tour/seen';
import { isFirstRun } from '@moonshot/core/tour/stops';
import { Setup } from '../setup/Setup';
import { signInName } from '@/shared/auth';

// How long the plan may take before the loading screen says so.
const SLOW_AFTER_MS = 8000;

export default function Planner({ account = null }: { account?: Account | null }) {
  const pathname = usePathname();
  const [logic] = useState(() => {
    const l = new PlannerLogic();
    // Open on the screen the address names, such as /spellbook or /spellbook/workouts/<id>. The calendar address
    // opens on today's Day view.
    const opens = stateForPath(pathname);
    if (opens) l.state = { ...l.state, ...opens };
    // The "Today" app shortcut (see app/manifest.ts) is the calendar's address with ?open=today.
    if (opens?.screen === 'day' && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('open') === 'today')
      l.openToday = true;
    return l;
  });
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  logic.viewport = useViewport();
  // Signing out is a trip to the server's logout route, which ends the session and returns to the front door.
  // The plan kept on this device for opening with no connection (see offlinePlan.ts), per account. Signing out
  // removes it, and the page the service worker kept, before leaving.
  const planKey = 'plan.' + (account?.email || 'local');
  logic.planKey = planKey;
  logic.auth = {
    account,
    signOut: () => {
      const leave = () => window.location.assign(logoutUrl());
      // Not held up for long by a slow device.
      void Promise.race([forgetPlan(planKey), new Promise((r) => setTimeout(r, 800))]).then(leave, leave);
    },
  };

  // Back from the logout trip can restore this page as it was left, mid sign-out. Put the dialog away.
  useWindowEvent('pageshow', (e) => {
    if (e.persisted) logic.setState({ signOutOpen: false, signingOut: false });
  });

  // Workout timers are kept in this browser, per account, so a reload (or the phone dropping the page) picks up where
  // the clock was. A running one is stored by when it started, so it has kept counting in the meantime.
  const timersKey = 'moonshot.timers.' + (account?.email || 'local');
  setMoonwalkAccount(account?.email);
  const setsKey = 'moonshot.sets.' + (account?.email || 'local');
  // Ticks not saved yet (made with no signal), kept the same way, so a reload doesn't lose them.
  const ticksKey = 'moonshot.unsavedTicks.' + (account?.email || 'local');
  // The rest of a workout done offline (a finish, a Chronicle entry), the same way.
  const waitingKey = 'moonshot.waiting.' + (account?.email || 'local');

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(timersKey) || 'null');
      if (saved && typeof saved === 'object') logic.setState({ workoutTimer: saved });
      // Sets done and a rest or timed set counting down are kept the same way, beside it.
      const sets = JSON.parse(window.localStorage.getItem(setsKey) || 'null');
      if (sets && typeof sets === 'object') logic.setState({ setsDone: sets.setsDone || {}, rest: sets.rest || null, hold: sets.hold || null, justDone: sets.justDone || null, setSaved: sets.setSaved || {}, liveEx: sets.liveEx || {} });
      // Sessions Moonwalk is following, kept the same way.
      const walks = JSON.parse(window.localStorage.getItem(tracksKey()) || 'null');
      if (walks && typeof walks === 'object') logic.setState({ moonwalk: walks });
    } catch {
      // Unreadable or unavailable storage: start without saved timers.
    }
    logic.restoreTicks(ticksKey, waitingKey);
  }, [logic, timersKey, setsKey, ticksKey, waitingKey]);

  // The session ending while the page is open is said here, in a dialog, so a workout or a draft isn't left behind.
  // Before the plan has loaded there's nothing to keep, so it's the front door, which comes back here.
  useEffect(
    () =>
      onSignedOut(() => {
        if (logic.status === 'ready') logic.setState({ signedOut: true, signedOutOpen: true });
        else window.location.assign(welcomeHere());
      }),
    [logic],
  );

  // The connection back, or the app back in view: ticks still waiting are saved, and a plan that couldn't be refreshed
  // is reloaded.
  useWindowEvent('online', () => {
    if (logic.status === 'ready') void logic.resync();
    logic.forceUpdate();
  });
  // The connection gone: the header says so (see SyncPill).
  useWindowEvent('offline', () => logic.forceUpdate());
  useEffect(() => {
    const onShow = () => {
      if (document.visibilityState === 'visible' && logic.status === 'ready') void logic.resync();
    };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [logic]);

  // The logic object owns the state; it asks this component to re-render whenever that changes.
  useEffect(() => {
    logic.__host = { forceUpdate: rerender };
    logic.load();
    return () => {
      logic.__host = undefined;
    };
  }, [logic]);

  // Browser history follows the planner's own. Every screen opened with logic.nav() — a session, an editor, a Spellbook
  // page, the Chronicle's entry form — is a browser history entry, stamped with how deep it is (the length of the
  // planner's history). Browser Back and Forward then step through the same screens as the app's Back arrow, and an
  // editor with unsaved changes asks first, the same "Keep your changes?", instead of losing them.
  // A browser move the planner asked for itself (history.go) is in flight until this time. Browsers don't always
  // report one with a popstate (not one started from inside another popstate), so it's a short time, not an event.
  const movingUntil = useRef(0);
  const go = (n: number) => {
    movingUntil.current = Date.now() + 400;
    window.history.go(n);
    window.setTimeout(() => {
      movingUntil.current = 0;
      logic.forceUpdate();
    }, 420);
  };
  const stampOf = () => (window.history.state && window.history.state.moonshot) || 0;
  const depthOf = () => (logic.state.hist || []).length;
  // The address the planner last put in the bar. Anything else there is the browser's doing (Back, Forward), which the
  // popstate handler deals with; until it has, the screen isn't pushed back over it.
  const lastPath = useRef('');
  const stamp = () => {
    const path = pathForState(logic.state) || window.location.pathname;
    window.history.replaceState({ ...window.history.state, moonshot: depthOf() }, '', path);
    lastPath.current = path;
  };
  const push = (path: string) => {
    window.history.pushState({ moonshot: depthOf() }, '', path);
    lastPath.current = path;
  };
  // This page load starts the planner's history afresh; whatever the browser kept from before is just earlier pages.
  useEffect(() => {
    stamp();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Remembers where the calendar was, so a reload can come back to it.
  useEffect(() => {
    const st = logic.state;
    if (logic.status !== 'ready' || st.screen !== 'day') return;
    try {
      window.sessionStorage.setItem(
        CALENDAR_KEY,
        JSON.stringify({ seg: st.seg, month: st.month, yOff: st.yOff || 0, day: st.day, at: Date.now() }),
      );
    } catch {
      // No storage: a reload just starts on today.
    }
  });
  const viewRef = useRef<any>(null);
  // The tab's title follows the screen: its section, and on an inner screen what it's about ("Leg Day — Spellbook").
  useEffect(() => {
    if (logic.status !== 'ready') return;
    const st = logic.state;
    const sections: Record<string, string> = {
      calendar: 'Calendar',
      chronicle: 'Chronicle',
      spellbook: 'Spellbook',
      progress: 'Progress',
      profile: 'Profile',
    };
    const section = sections[(window.location.pathname.split('/')[1] || '')] || '';
    // This render's values (set below, before effects run), so they aren't built twice.
    const v = viewRef.current || logic.renderVals();
    const inner =
      st.screen === 'edit'
        ? st.creating
          ? 'New workout'
          : 'Editing ' + (v.eName || 'workout')
        : st.screen === 'detail'
          ? v.eName
          : st.screen === 'template'
            ? v.template?.name
            : st.screen === 'exercise'
              ? v.exercise?.name
              : st.screen === 'exerciseEdit'
                ? 'Editing ' + (v.exerciseEdit?.name || v.exercise?.name || 'exercise')
              : st.screen === 'diary'
                ? (v.diaryTitle ? v.diaryTitle + ' entry' : 'Entry')
                : st.screen === 'newEntry'
                  ? 'New entry'
                  : st.screen === 'settings'
                    ? 'Settings'
                    : '';
    const title = [inner, section, 'Moonshot'].filter(Boolean).join(' — ');
    if (document.title !== title) document.title = title;
  });

  // After every change: a deeper history pushes an entry, a shallower one (the app's Back) steps the browser back to
  // match, and the same depth keeps the address in step with the screen.
  useEffect(() => {
    if (Date.now() < movingUntil.current || window.location.pathname !== lastPath.current) return;
    const depth = depthOf();
    const cur = stampOf();
    const path = pathForState(logic.state) || window.location.pathname;
    // Moving to another tab (a different first part of the address) is an entry of its own too, so Back returns to
    // the tab you came from; within a tab the address just follows the screen.
    const section = (p: string) => p.split('/')[1] || '';
    if (depth > cur) push(path);
    else if (depth < cur) go(depth - cur);
    else if (path !== window.location.pathname) {
      if (section(path) !== section(window.location.pathname)) push(path);
      else stamp();
    }
  });
  useWindowEvent('popstate', (e) => {
    // The planner's own step back (after its Back, or a delete) lands on an entry that may still hold a screen that's
    // gone; the planner is already where it should be, so that entry just takes its address.
    const ours = Date.now() < movingUntil.current;
    movingUntil.current = 0;
    const target = (e.state && e.state.moonshot) || 0;
    const st = logic.state;
    const cur = depthOf();
    // Landed where the planner already is: the browser catching up with the app's own Back, or going forward again
    // after a Back that asked first.
    if (target === cur) {
      const opens = stateForPath(window.location.pathname);
      if (!ours && opens && pathForState(st) && pathForState(st) !== window.location.pathname) logic.setState({ ...logic.placeFor(opens), monthOpen: false });
      stamp();
      return;
    }
    if (target < cur) {
      // Back. Unsaved changes ask first; the browser goes forward again meanwhile, so nothing has moved yet.
      const dirtyWorkout = st.screen === 'edit' && workoutDraftDirty(st);
      const dirtyExercise = exerciseDraftDirty(st);
      const vals = logic.renderVals();
      // Leaving a session with its clock running asks first, as the screen's own Back arrow does, unless an answer was
      // given once (session/leave): then it pauses or not, and goes back.
      const choice = vals.timerRunningHere ? leaveChoice() : 'ask';
      if (vals.timerRunningHere && choice === 'pause') vals.pauseClockHere();
      if (vals.timerRunningHere && choice === 'ask') {
        const steps = cur - target;
        go(steps);
        logic.setState({
          pausePrompt: {
            proceed: () => {
              for (let i = 0; i < steps; i++) logic.back();
            },
          },
        });
        return;
      }
      if (dirtyWorkout || dirtyExercise || vals.entryDirty) {
        go(cur - target);
        if (dirtyWorkout) logic.setState({ leaveOpen: true, pendingNav: null });
        else if (vals.entryDirty) vals.leaveEntry();
        else
          logic.setState({
            confirm: {
              kind: 'leaveExercise',
              title: 'Discard your changes?',
              body: 'You’ve edited this exercise. Leaving now throws those changes away.',
              label: 'Discard changes',
            },
          });
        return;
      }
      for (let i = cur; i > target; i--) logic.back();
    } else {
      // Forward: the screen that address belongs to.
      const opens = stateForPath(window.location.pathname);
      if (opens) logic.nav({ ...logic.placeFor(opens), monthOpen: false });
    }
    stamp();
  });
  // Closing or reloading the tab with unsaved changes asks the browser's own "Leave site?".
  // A workout, exercise or Chronicle entry with changes not yet saved.
  const draftDirty = () => {
    const st = logic.state;
    return (st.screen === 'edit' && workoutDraftDirty(st)) || exerciseDraftDirty(st) || !!logic.renderVals().entryDirty;
  };
  useWindowEvent('beforeunload', (e) => {
    if (draftDirty()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  // A new screen opens at its top. Without this the window keeps the last screen's scroll, and you can land in
  // the middle of a long list with its heading (and anything it says about where you are) out of view.
  // Focus moves with it, so keyboard and screen-reader users land on the new screen rather than on the page behind:
  // back to the control that opened this screen when returning with Back, otherwise to the screen's heading.
  const screen = logic.state.screen;
  // Choosing Lifting or Cycling swaps the whole editor in without changing the screen, so it counts as a new one.
  const screenKey = screen + '|' + (screen === 'edit' ? logic.state.newType || '' : '');
  const firstScreen = useRef(true);
  useEffect(() => {
    window.scrollTo(0, 0);
    // A confirmation belongs to the screen it was shown on: leaving that screen ends it.
    const notice = logic.state.notice;
    if (notice && notice.screen !== screen) logic.setState({ notice: null });
    if (firstScreen.current) {
      firstScreen.current = false;
      return;
    }
    const wanted = logic.focusBack;
    logic.focusBack = null;
    const id = requestAnimationFrame(() => {
      if (document.querySelector('dialog[open]')) return;
      const nameOf = (el: Element) => el.getAttribute('aria-label') || (el.textContent || '').trim().slice(0, 80);
      const opener = wanted
        ? Array.from(document.querySelectorAll<HTMLElement>('main button, main a, nav a, nav button')).find(
            (el) => nameOf(el) === wanted,
          )
        : null;
      if (opener) return opener.focus();
      const heading = document.querySelector<HTMLElement>('main h1');
      if (!heading) return;
      if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
      heading.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(id);
  }, [screenKey, screen, logic]);

  // Keyboard focus never sits hidden under the phone tab bar: whatever takes focus behind it is scrolled up clear of
  // it. (Browsers scroll a focused element into the window, but not out from under something fixed on top of it.)
  useWindowEvent('focusin', (e) => {
    const bar = document.querySelector<HTMLElement>('[data-tabbar]');
    const el = e.target as HTMLElement | null;
    if (!bar || !el || bar.contains(el) || bar.offsetHeight === 0 || !el.getBoundingClientRect) return;
    // After the browser's own scroll-into-view, which runs once this event has been handled.
    requestAnimationFrame(() => {
      const limit = bar.getBoundingClientRect().top - 12;
      const r = el.getBoundingClientRect();
      if (r.bottom > limit) window.scrollBy({ top: Math.min(r.bottom - limit, r.top - 16), behavior: 'instant' });
    });
  });

  // Escape on a full-screen view does what its Back button does, unless something on top of it (a dialog, a popover,
  // the exercise picker) or a text field has the key.
  useWindowEvent('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    // The Spellbook's New exercise form closes, as Cancel does, and focus goes back to "New".
    if (logic.state.arsenalAdd && document.querySelector('[data-arsenal-add]') && !document.querySelector('dialog[open]')) {
      e.preventDefault();
      logic.renderVals().closeArsenalAdd();
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-arsenal-new]')?.focus());
      return;
    }
    if (!(logic.state.hist || []).length) return;
    if (document.querySelector('dialog[open]')) return;
    try {
      if (document.querySelector(':popover-open')) return;
    } catch {
      // A browser without the popover API has no open popovers to worry about.
    }
    // The editor's exercise picker closes first, even from its search field, and focus goes back to "Add exercise".
    if (logic.state.addOpen && document.querySelector('[data-add-exercise-panel]')) {
      e.preventDefault();
      logic.setState({ addOpen: false });
      document.querySelector<HTMLElement>('[data-add-exercise]')?.focus();
      return;
    }
    const t = e.target as HTMLElement | null;
    if (t && (t.closest('input, textarea, select, [contenteditable="true"]'))) return;
    const back = document.querySelector<HTMLButtonElement>('main [data-back]');
    if (back) {
      e.preventDefault();
      back.click();
    }
  });

  const { status, loadError } = logic;
  const [slow, setSlow] = useState(false);
  // A load that has not finished after a while says so, and offers to try again.
  useEffect(() => {
    if (status !== 'loading') return setSlow(false);
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [status]);

  // Offers to install the app on a phone, once the plan has loaded.
  const installPrompt = useInstallPrompt(status === 'ready');
  // Once the planner is up, every file it needs to open offline has loaded: the service worker keeps those and drops
  // older builds' files.
  const keptFiles = useRef(false);
  useEffect(() => {
    if (status !== 'ready' || keptFiles.current) return;
    keptFiles.current = true;
    keepBuildFiles();
  }, [status]);

  const timers = logic.state.workoutTimer;
  useEffect(() => {
    try {
      if (timers && Object.keys(timers).length) window.localStorage.setItem(timersKey, JSON.stringify(timers));
      else window.localStorage.removeItem(timersKey);
    } catch {
      // Storage can be unavailable (private windows, blocked site data); the timer then lasts until a reload.
    }
  }, [timers, timersKey]);
  const { setsDone, rest, hold, justDone, setSaved, liveEx } = logic.state;
  useEffect(() => {
    try {
      if ((setsDone && Object.keys(setsDone).length) || rest || hold)
        window.localStorage.setItem(setsKey, JSON.stringify({ setsDone, rest, hold, justDone, setSaved, liveEx }));
      else window.localStorage.removeItem(setsKey);
    } catch {
      // Storage unavailable: sets done last until a reload, like the timer.
    }
  }, [setsDone, rest, hold, justDone, setSaved, liveEx, setsKey]);
  // Edit's draft for a workout on the calendar, kept on the phone as it's made (workout editor spec, rule 40): if the
  // app was closed before Save, opening it again goes back to Edit with the changes. Checked once the plan has loaded
  // (the session must still exist), and only when the app opened on the calendar or a workout, not another page.
  const draftKey = 'moonshot.editDraft.' + (account?.email || 'local');
  const draftChecked = useRef(false);
  const draftKept = useRef('');
  useEffect(() => {
    if (logic.status !== 'ready' || draftChecked.current) return;
    draftChecked.current = true;
    const at = logic.state.screen;
    try {
      const kept = JSON.parse(window.localStorage.getItem(draftKey) || 'null');
      const back =
        at === 'day' || at === 'detail'
          ? draftToRestore(kept, Date.now(), (id) => {
              const place = logic.placeFor({ screen: 'detail', entryId: id });
              if (place.screen !== 'detail') return null;
              const { screen: _s, entryId: _e, ...day } = place;
              return day;
            })
          : null;
      if (!back) {
        if (kept && at !== 'day' && at !== 'detail') return; // opened on another page: offered next time instead
        window.localStorage.removeItem(draftKey);
        return;
      }
      logic.setState(back.detail);
      logic.nav({ ...back.edit, ...noticePatch(DRAFT_BACK, 'edit') });
    } catch {
      // Unreadable or unavailable storage: nothing to bring back.
    }
  }, [logic, logic.status, draftKey]);
  useEffect(() => {
    if (!draftChecked.current) return;
    const keep = draftToKeep(logic.state, Date.now());
    const same = keep ? JSON.stringify({ ...keep, at: 0 }) : '';
    if (same === draftKept.current) return;
    draftKept.current = same;
    try {
      if (keep) window.localStorage.setItem(draftKey, JSON.stringify(keep));
      else window.localStorage.removeItem(draftKey);
    } catch {
      // Storage unavailable: the draft lasts until the app is closed, as before.
    }
  });
  const walks = logic.state.moonwalk;
  useEffect(() => {
    try {
      if (walks && Object.keys(walks).length) window.localStorage.setItem(tracksKey(), JSON.stringify(walks));
      else window.localStorage.removeItem(tracksKey());
    } catch {
      // Storage unavailable: the walk's count lasts until a reload, like the timer.
    }
  }, [walks]);


  // The rank-up transformation plays the first time a new rank is reached. The highest rank already celebrated is
  // kept per account in this browser. With nothing kept yet (a first visit, another device) the current rank is
  // recorded quietly rather than celebrated, and a rank that drops and is earned back doesn't play again.
  const view = status === 'ready' ? logic.renderVals() : null;
  viewRef.current = view;
  // A running workout stopwatch (or a rest counting down) needs the screen to tick even though nothing else in state is changing.
  const anyTimerRunning =
    Object.values(logic.state.workoutTimer || {}).some((t) => t && t.runningSince) ||
    !!(logic.state.rest && !logic.state.rest.pausedAt) ||
    !!(logic.state.hold && !logic.state.hold.pausedAt);
  useWorkoutClock(logic, view, anyTimerRunning);
  // The screen stays on from Start until the workout is finished, paused or not (unless turned off in Settings).
  useWakeLock(!!view?.liveActivity);
  // Moonwalk follows GPS for the Run/Walk or Cycling session it's collecting on, while its clock runs.
  useMoonwalk(logic, view ? view.mwWatch : null);
  // A boss beaten drops its Lunar into the satchel, saved once.
  useBossLoot(view ? view.charmLootKey : '', () => view?.charmLootSave());
  // Ceremonies (a new rank, a boss, achievements) wait for the workout to be over (ranks-and-rewards spec, rule 21b):
  // while one is under way (its clock running or paused, a rest or timed set counting down, the Finish sheet open) and
  // on the writing page after Finish, so they play on Workout sealed rather than over the set card.
  const ceremoniesWait = waitForCeremonies({ timerRunning: anyTimerRunning, workoutLive: !!view?.liveActivity, screen: logic.state.screen });
  // On Workout sealed, right after a workout, a boss and new achievements are listed under What you earned instead of
  // opening on their own (rule 21c); a new rank still plays, and is listed too. The list is cleared on leaving it.
  const onSealed = !!view?.savedFinish;
  const [earned, setEarned] = useState<Earned>({});
  useEffect(() => {
    if (!onSealed) setEarned({});
  }, [onSealed]);
  const rank: number | null = view ? view.rankIndex : null;
  const [rankUp, setRankUp] = useState<number | null>(null);
  useEffect(() => {
    if (rank == null || ceremoniesWait) return;
    const key = 'moonshot.rankSeen.' + (account?.email || 'local');
    try {
      const seen = window.localStorage.getItem(key);
      if (seen != null && rank <= Number(seen)) return;
      window.localStorage.setItem(key, String(rank));
      if (seen != null) {
        setRankUp(rank);
        if (onSealed) setEarned((e) => ({ ...e, rank: true }));
      }
    } catch {
      // Storage can be unavailable (private windows, blocked site data); then there's just no celebration.
    }
  }, [rank, account?.email, ceremoniesWait, onSealed]);

  // A boss's ceremonies play once each: when it first appears, and when it falls (the win first, if both are new). The
  // last of each already shown is kept per account in this browser; with nothing kept yet, the current ones are
  // recorded quietly, as the rank is.
  const bossAppearKey: number | null = view ? view.bossAppearKey : null;
  const bossWinKey: number | null = view ? view.bossWinKey : null;
  const [bossShow, setBossShow] = useState<'appear' | 'won' | null>(null);
  useEffect(() => {
    // Closing one checks again, so a new boss can follow the win that let it appear.
    if (!view || bossShow || ceremoniesWait) return;
    const key = 'moonshot.bossSeen.' + (account?.email || 'local');
    try {
      const raw = window.localStorage.getItem(key);
      const seen: { a: number; w: number } | null = raw ? JSON.parse(raw) : null;
      const next = { a: bossAppearKey ?? seen?.a ?? -1, w: bossWinKey ?? seen?.w ?? -1 };
      if (!seen) return window.localStorage.setItem(key, JSON.stringify(next));
      if (bossWinKey != null && bossWinKey > seen.w) {
        window.localStorage.setItem(key, JSON.stringify({ ...seen, w: bossWinKey }));
        if (ceremonyPlays('boss', onSealed)) setBossShow('won');
        else setEarned((e) => ({ ...e, boss: 'won' }));
      } else if (bossAppearKey != null && bossAppearKey > seen.a) {
        window.localStorage.setItem(key, JSON.stringify({ ...seen, a: bossAppearKey }));
        if (ceremonyPlays('boss', onSealed)) setBossShow('appear');
        else setEarned((e) => ({ ...e, boss: e.boss === 'won' ? 'won' : 'appear' }));
      }
    } catch {
      // Storage can be unavailable; then the boss just shows up on its card.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bossAppearKey, bossWinKey, account?.email, !!view, bossShow, ceremoniesWait, onSealed]);

  // Achievements earned since the last ones shown, on a card of their own. The count already shown is kept per account
  // in this browser; with nothing kept yet, the current count is recorded quietly, so the ones earned before don't all
  // pop up at once. During a workout they wait, as the other ceremonies do, and show together once it's over.
  const achCount: number | null = view ? view.achCount : null;
  const [achShow, setAchShow] = useState<ReturnType<PlannerVals['achSince']> | null>(null);
  useEffect(() => {
    if (achCount == null || achShow || ceremoniesWait) return;
    const key = 'moonshot.achSeen.' + (account?.email || 'local');
    try {
      const raw = window.localStorage.getItem(key);
      if (raw != null && achCount > Number(raw)) {
        const rows = viewRef.current?.achSince(Number(raw)) ?? null;
        if (ceremonyPlays('achievements', onSealed)) setAchShow(rows);
        else if (rows) setEarned((e) => ({ ...e, achievements: [...(e.achievements ?? []), ...rows] }));
      }
      if (raw == null || achCount !== Number(raw)) window.localStorage.setItem(key, String(achCount));
    } catch {
      // Storage can be unavailable; then they're just on Profile.
    }
  }, [achCount, account?.email, achShow, ceremoniesWait, onSealed]);

  // A new account (nothing planned, nothing saved) is welcomed once, the first time it opens on the calendar: customize,
  // take the tour, or neither.
  const firstRun = !!view && isFirstRun(logic.model);
  useEffect(() => {
    if (firstRun && logic.state.screen === 'day' && logic.state.tour == null && !logic.state.setup && !tourSeen()) logic.s({ tour: 0 });
  }, [firstRun, logic]);
  const endTour = useCallback(() => {
    markTourSeen();
    logic.s({ tour: null });
  }, [logic]);
  // Once they've chosen the tour, the welcome doesn't come back, even if they leave half way round.
  const setTourStep = useCallback(
    (n: number) => {
      if (n >= 1) markTourSeen();
      logic.s({ tour: n });
    },
    [logic],
  );

  const retry = () => {
    logic.status = 'loading';
    setSlow(false);
    rerender();
    logic.load();
  };

  if (status === 'loading') return <PlannerStatus kind={slow ? 'slow' : 'loading'} onRetry={retry} />;
  if (status === 'error') {
    return <PlannerStatus kind="error" detail={loadError} onRetry={retry} onSignOut={account ? logic.auth.signOut : undefined} />;
  }
  return (
    <>
      <PlannerView
        v={view ?? logic.renderVals()}
        earned={earnedRows(earned, { rank: view?.rankName ?? '', nextRank: view?.rankNext ?? '', boss: (earned.boss === 'won' ? view?.bossWon?.name : view?.bossAppear?.name) ?? '' }).map((r) => ({
          ...r,
          open:
            r.key === 'rank'
              ? () => view?.openRanks()
              : r.key === 'boss'
                ? () => setBossShow(earned.boss ?? null)
                : () => setAchShow((earned.achievements as ReturnType<PlannerVals['achSince']>) ?? null),
        }))}
      />
      <SignedOutDialog
        open={!!logic.state.signedOutOpen}
        onClose={() => logic.s({ signedOutOpen: false })}
        unsaved={draftDirty()}
      />
      <Tour
        step={view?.tourStep ?? null}
        // Their first name: the one they chose, else sign-in's (when it gave one, not just their email).
        name={(logic.model?.profile?.name || signInName(account)).split(/\s+/)[0]}
        onStep={setTourStep}
        onEnd={endTour}
        onCustomize={() => {
          markTourSeen();
          view?.startSetup();
        }}
        fresh={firstRun}
        onPlan={() => {
          endTour();
          view?.goNewWorkout();
        }}
      />
      <Setup s={view?.setup ?? null} />
      <BossBattle
        v={view}
        show={bossShow}
        onClose={() => setBossShow(null)}
      />
      <PouchDialog v={view} />
      <CharmPicker v={view} />
      <AchievementUnlock
        rows={!bossShow && !(rankUp != null && rankUp === rank) ? achShow : null}
        onClose={() => setAchShow(null)}
        onSeeAll={() => {
          setAchShow(null);
          view?.goAchievements();
        }}
      />
      <Celebration
        open={rankUp != null && rankUp === rank && !bossShow}
        eyebrow="New rank"
        title={view?.rankName ?? ''}
        detail={`${view?.rankStepLabel ?? ''} · On to ${view?.rankNext ?? ''}.`}
        emblem={view?.rankGemFill ?? 'var(--gradient-gem)'}
        onClose={() => setRankUp(null)}
      />
      <InstallPrompt
        open={installPrompt.open}
        notice={installPrompt.notice}
        kind={installPrompt.kind}
        onInstall={installPrompt.install}
        onNotNow={installPrompt.notNow}
      />
    </>
  );
}
