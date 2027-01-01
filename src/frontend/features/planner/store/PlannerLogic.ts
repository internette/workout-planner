import { setupVals } from '@/frontend/features/setup/model';
import { DCLogic } from './dcLogic';
import * as db from '@/frontend/data/plannerData';
import { isSignedOut } from '@/frontend/data/session';
import { readPlan, savePlan } from '@/frontend/data/offlinePlan';
import { mergeWaiting, withWaiting, type Waiting } from './waiting';
import { isUnreachable, retryDelay, showsOffline } from '@moonshot/core/offline/connection';
import type { Model, SetLog } from '@/frontend/data/plannerData';
import { HOME_OF, MONTHS } from '@/frontend/shared/constants';
import { monthPatch, noticePatch } from '@/frontend/shared/helpers';
import type { Viewport } from '../useViewport';
import type { Account } from '@/shared/auth';
import { buildContext } from './context';
import type { HistoryEntry, PlannerState, Screen } from './state';
import { chromeVals } from '../chrome.model';
import { calendarVals } from '@/frontend/features/calendar/model';
import { workoutVals } from '@/frontend/features/session/model';
import { editVals } from '@/frontend/features/editor/model';
import { diaryVals } from '@/frontend/features/chronicle/model';
import { arsenalVals } from '@/frontend/features/spellbook/model';
import { programVals } from '@/frontend/features/programs/model';
import { scanVals } from '@/frontend/features/programs/scan.model';
import { historyVals } from '@/frontend/features/programs/history.model';
import { progressVals } from '@/frontend/features/progress/model';
import { bossVals } from '@/frontend/features/boss/model';
import { achievementVals } from '@/frontend/features/achievements/model';
import { coachVals } from '@/frontend/features/coach/model';
import { exportVals } from '@/frontend/features/export/model';
import { moonwalkVals } from '@/frontend/features/moonwalk/model';
import { charmVals } from '@/frontend/features/moonwalk/charmModel';
import { liveVals } from '@/frontend/features/live/model';
import { restVals } from '@/frontend/features/session/sets';
import { swapVals } from '@/frontend/features/session/swap';

import { CALENDAR_KEY, NOTICE_KEY } from '@/frontend/shared/handoff';

export { CALENDAR_KEY };

// The phone itself says it has no connection. With a weak signal (a bar or two) it says it has one.
const phoneOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;
// A request that didn't reach the server (no signal, or the connection dropped), or went while signed out, as against
// one the server refused. See connection.ts.
const unreachable = (e: unknown) => isUnreachable(e, { signedOut: isSignedOut(), phoneOffline: phoneOffline() });

// Dialogs that start a save and wait on it: how to save a change, finishing a workout, moving a session or a program,
// starting a program, adding a workout to a program's day, "Pick up where you left off?".
const SAVE_DIALOGS_CLOSED: Partial<PlannerState> = {
  tplConfirm: null,
  finish: null,
  sessionMove: null,
  programMove: null,
  programPush: null,
  weekPush: null,
  programStart: null,
  programPick: null,
  lastAsk: null,
};

/** The notice after a change kept on the phone hasn't reached the server yet (see saveOnPhone). */
export const PHONE_SAVED = 'Saved on your phone. It’ll sync when you have signal.';

export class PlannerLogic extends DCLogic<PlannerState> {
  /** Which layout the window calls for. The host component keeps it current. */
  viewport: Viewport = 'wide';
  /** Who is signed in (null when nobody is, or sign-in is off), and how to sign out. The host component keeps it current. */
  auth: { account: Account | null; signOut: () => void } = { account: null, signOut: () => undefined };
  model: Model | null = null;
  /** Opened from the "Today" app shortcut: the first load goes to today's next session, or the calendar on today. */
  openToday = false;
  status: 'loading' | 'error' | 'ready' = 'loading';
  loadError = '';
  state: PlannerState = { screen:'day', day: new Date().getDate(), seg:'Day', monthOpen:false, month: MONTHS[new Date().getMonth()], yOff: 0,
    repeat:false, mood:null, rpe:null, done: {}, rideDone: {} };

  // Fetches everything from Supabase and resets the ticks to what the database says.
  async load(patch: any = {}) {
    try {
      const first = this.status !== 'ready';
      const { model, savedAt } = await this.readModel(first);
      this.offlineAt = savedAt;
      this.model = model;
      this.status = 'ready';
      const ids = new Set(model.entries.map((x) => x.av.id));
      // Timers only for sessions that still exist: a deleted session's clock doesn't keep ticking somewhere unseen.
      const timers = this.state.workoutTimer || {};
      const workoutTimer = Object.keys(timers).some((k) => !ids.has(k))
        ? Object.fromEntries(Object.entries(timers).filter(([k]) => ids.has(k)))
        : timers;
      // Opened at a session's own address (a reload, or a link): its day, or the calendar if it's gone.
      const opened: any = {};
      if (first && this.state.screen === 'detail' && this.state.entryId) Object.assign(opened, this.placeFor({ screen: 'detail', entryId: this.state.entryId }));
      // A reload on the calendar comes back to the view and day it was on (kept for this tab, for an hour).
      if (first && this.state.screen === 'day' && !this.openToday) {
        try {
          const kept = JSON.parse(window.sessionStorage.getItem(CALENDAR_KEY) || 'null');
          // Only a recent visit: coming back hours later starts on today again.
          const recent = kept && Date.now() - Number(kept.at || 0) < 60 * 60 * 1000;
          if (recent && ['Day', 'Week', 'Month'].includes(kept.seg) && MONTHS.includes(kept.month))
            Object.assign(opened, { seg: kept.seg, month: kept.month, yOff: Number(kept.yOff) || 0, day: Number(kept.day) || 1 });
        } catch {
          // Storage can be off (private windows, blocked site data): start on today, as before.
        }
      }
      // A notice another page left for the planner (a shared program just copied), shown once.
      if (first) {
        try {
          const kept = JSON.parse(window.sessionStorage.getItem(NOTICE_KEY) || 'null');
          window.sessionStorage.removeItem(NOTICE_KEY);
          if (kept && typeof kept.text === 'string' && (kept.screen === 'day' || kept.screen === 'arsenal' || kept.screen === 'program'))
            Object.assign(opened, noticePatch(kept.text.slice(0, 300), kept.screen));
        } catch {
          // No storage: no notice.
        }
      }
      // Sets done only for sessions still on the clock: a finished one's are done with.
      const setsDone = Object.fromEntries(Object.entries(this.state.setsDone || {}).filter(([k]) => workoutTimer[k]));
      // The same for what the exercise sheet changed for today (session + '|' + exercise).
      const onClock = ([k]: [string, unknown]) => !!workoutTimer[k.slice(0, k.indexOf('|'))];
      const setSaved = Object.fromEntries(Object.entries(this.state.setSaved || {}).filter(onClock));
      const liveEx = Object.fromEntries(Object.entries(this.state.liveEx || {}).filter(onClock));
      // Ticks still waiting to be saved stay ticked: the database doesn't have them yet.
      const done = { ...model.done, ...Object.fromEntries(Object.entries(this.unsaved).map(([k, t]) => [k, t.names])) };
      // What each set was, the same way: what's saved, with what's still waiting on top. Before the set log migration
      // nothing is saved, so the sets logged on this visit stay as they are.
      const setLog = model.setLogReady
        ? { ...model.setLog, ...Object.fromEntries(Object.entries(this.unsaved).filter(([, t]) => t.log).map(([k, t]) => [k, t.log!])) }
        : this.state.setLog || {};
      // The plan kept on this device may be out of date: it's read again when the connection is back.
      this.stale = this.offlineAt != null;
      // Signed in again (in another tab, say): the note that it had ended goes.
      const back = this.state.signedOut && !isSignedOut() ? { signedOut: false, signedOutOpen: false } : {};
      this.setState({ done, rideDone: model.rideDone, setLog, workoutTimer, setsDone, setSaved, liveEx, ...opened, ...back, ...patch });
      // Changes kept from a visit that lost its connection: saved now the plan has loaded.
      if (first && this.waitingCount) void this.save(() => this.flushWaiting(), {}, true);
      this.keepTrying();
      // The "Today" shortcut: today's first session not yet done, as its card on the calendar opens it. With none left
      // today, the calendar stays on today.
      if (first && this.openToday) {
        this.openToday = false;
        const up = buildContext(this).nextUp;
        const now = new Date();
        if (up && up.m === now.getMonth() && up.d === now.getDate())
          this.setState({ screen: 'detail', seg: 'Day', creating: false, ...monthPatch(up.m), day: up.d, entryId: up.id });
      }
    } catch (e) {
      // Once the plan is on screen, a reload that fails (a weak signal mid-workout) keeps it there, with a note that it
      // may be out of date, rather than swapping the whole app for the error page. What follows a save that landed
      // still happens. Only the first load, with nothing to show yet, ends on the error page.
      if (this.status === 'ready') {
        this.stale = true;
        this.setState(patch);
        this.keepTrying();
        return;
      }
      this.status = 'error';
      this.loadError = e instanceof Error ? e.message : String(e);
      this.forceUpdate();
    }
  }

  /** The last reload didn't go through, so what's on screen may be out of date. */
  stale = false;
  /** On screen is the plan kept on this device, from this time (ms), as the database couldn't be reached. */
  offlineAt: number | null = null;

  // Where the plan is kept on this device, per account (set by the host component). See offlinePlan.ts.
  planKey = '';
  // How long the first load may take before the plan kept on this device is shown instead (a weak signal).
  static SAVED_AFTER_MS = 6000;

  // The plan from the database, kept on this device for next time, with the changes still waiting to be saved laid
  // over it. With no connection (or, on opening, one too slow to wait for), the plan kept from last time stands in,
  // marked stale so it's read again when the connection is back; a read that comes in late still loads.
  private async readModel(first: boolean): Promise<{ model: Model; savedAt: number | null }> {
    // The phone knows it has no connection: not even tried (each read would only fail, after a few tries).
    const noSignal = phoneOffline();
    const fresh = noSignal ? Promise.reject(new TypeError('Offline')) : db.fetchPlanRows();
    const key = this.planKey;
    void fresh.then((rows) => savePlan(key, rows), () => undefined);
    const build = (rows: db.PlanRows, savedAt: number | null) => {
      this.rows = rows;
      return { model: db.buildModel(withWaiting(rows, this.unsaved, this.waiting), new Date(), savedAt == null), savedAt };
    };
    const kept = () => readPlan<db.PlanRows>(key);
    // Already known to be offline (the phone says so, or the last read didn't get through): no point waiting, as the
    // database client tries a failed read again a few times. Opening waits a few seconds; a reload, until it fails.
    // A read that was only slow doesn't count: the next one is waited for, so a change just saved shows.
    const offline = noSignal || this.readFailed;
    const wait = offline ? 0 : first ? PlannerLogic.SAVED_AFTER_MS : null;
    let slow: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<'slow'>((resolve) => {
      if (wait != null) slow = setTimeout(() => resolve('slow'), wait);
    });
    // The rows come first, and the plan is built from them after: a mistake building it is an error, not "offline".
    let rows: db.PlanRows;
    let savedAt: number | null = null;
    try {
      const got = await Promise.race([fresh, late]);
      if (got !== 'slow') {
        rows = got;
        this.readFailed = false;
      } else {
        const saved = await kept();
        if (!saved) rows = await fresh;
        else {
          // Slow (a weak signal): shown from the device for now, and the real plan replaces it once it arrives (read
          // again, now that the connection is known to work, so waited for). Only if it doesn't get through at all is
          // that "Offline".
          this.readPending = true;
          void fresh.then(
            () => {
              this.readPending = false;
              this.readFailed = false;
              // After this load has put the device's plan on screen, even if the read beat it there.
              setTimeout(() => {
                if (this.offlineAt == null) return;
                this.offlineAt = null;
                void this.resync();
              }, 0);
            },
            (e) => {
              this.readPending = false;
              if (unreachable(e)) this.readFailed = true;
              this.keepTrying();
              this.forceUpdate();
            },
          );
          rows = saved.rows;
          savedAt = saved.at;
        }
      }
    } catch (e) {
      if (!unreachable(e)) throw e;
      const saved = await kept();
      if (!saved) throw e;
      this.readFailed = true;
      rows = saved.rows;
      savedAt = saved.at;
    } finally {
      clearTimeout(slow);
    }
    return build(rows, savedAt);
  }
  /** The last read of the plan didn't get through (as against one that was only slow). */
  private readFailed = false;
  /** The plan on screen is from the device because the read was slow, and that read is still on its way. */
  readPending = false;

  // While something couldn't get through but the phone says it has a connection (a weak signal), it's tried again on
  // its own, sooner at first, so "Offline" goes as soon as a request gets through, without waiting for the phone to
  // come back online or the app to come back into view.
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private retries = 0;
  private keepTrying() {
    if (!this.offline || phoneOffline() || this.state.signedOut) {
      clearTimeout(this.retryTimer);
      this.retryTimer = undefined;
      if (!this.offline) this.retries = 0;
      return;
    }
    if (this.retryTimer) return;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = undefined;
      this.retries++;
      void this.resync();
    }, retryDelay(this.retries));
  }

  // The rows the plan on screen was built from, so a change waiting to be saved can show at once (see applyWaiting).
  private rows: db.PlanRows | null = null;
  /** Builds the plan again from the rows it was last built from, with what's waiting laid over them: a swap shows at
   * once, before (or without) the save and the reload that follow it. */
  applyWaiting() {
    if (!this.rows) return;
    this.model = db.buildModel(withWaiting(this.rows, this.unsaved, this.waiting), new Date(), false);
    this.forceUpdate();
  }

  // Ticks not saved yet, per session: the whole list of exercises done, and whether that completes it. They're kept in
  // this browser, per account (`ticksKey`, set by the host component), so a tick made with no signal survives a
  // reload, and they're saved again when the connection is back. A session's done list is written whole, so saving
  // the latest one again is always right.
  ticksKey = '';
  private unsaved: Record<string, { names: string[]; completed: boolean; log?: SetLog }> = {};
  // The rest of a workout done with no signal, per session, kept the same way (`waitingKey`): a ride marked done or
  // not, the finish (its time), and the Chronicle entry. Each is written whole too, so the latest one wins.
  waitingKey = '';
  private waiting: Record<string, Waiting> = {};
  /** Some ticks haven't been saved yet. */
  get ticksWaiting() {
    return Object.keys(this.unsaved).length > 0;
  }
  /** How many changes are waiting to be saved: a session's ticks count as one, as do its finish and its entry. */
  get waitingCount() {
    return (
      Object.keys(this.unsaved).length +
      Object.values(this.waiting).reduce((n, w) => n + (w.swap || w.patch || w.template ? 1 : 0) + (w.spread?.length || 0) + (w.rideDone != null ? 1 : 0) + (w.finish ? 1 : 0) + (w.diary ? 1 : 0), 0)
    );
  }
  // A save of them didn't reach the database. Until then a change that's simply on its way isn't "waiting": every
  // tick is unsaved for the moment its save takes, and that's no reason to say the connection is gone.
  private ticksStuck = false;
  /** Changes are waiting because a save of them couldn't get through, so say so. */
  get ticksOffline() {
    return this.ticksStuck && this.waitingCount > 0;
  }
  /** No connection: the phone says so, or a read or a save couldn't get through. A slow read isn't (see readPending). */
  get offline() {
    return showsOffline({ phoneOffline: phoneOffline(), readFailed: this.readFailed, writesStuck: this.ticksOffline });
  }
  /** When the changes made offline were last all saved: the header says "Saved" for a moment. */
  savedAt = 0;
  restoreTicks(key: string, waitingKey: string) {
    this.ticksKey = key;
    this.waitingKey = waitingKey;
    try {
      const kept = JSON.parse(window.localStorage.getItem(key) || 'null');
      if (kept && typeof kept === 'object') this.unsaved = kept;
      const rest = JSON.parse(window.localStorage.getItem(waitingKey) || 'null');
      if (rest && typeof rest === 'object') this.waiting = rest;
    } catch {
      // No storage: nothing was kept.
    }
  }
  private keepTicks() {
    try {
      if (this.ticksWaiting) window.localStorage.setItem(this.ticksKey, JSON.stringify(this.unsaved));
      else window.localStorage.removeItem(this.ticksKey);
      if (Object.keys(this.waiting).length) window.localStorage.setItem(this.waitingKey, JSON.stringify(this.waiting));
      else window.localStorage.removeItem(this.waitingKey);
    } catch {
      // No storage: they're kept for this visit only.
    }
  }
  // A change the database refused (rather than one lost on the way): saving it again won't help. It stops waiting and
  // the error shows; the reload puts that session back to what was saved.
  private refused(e: unknown, made: boolean) {
    this.refusedCount++;
    if (!made) return this.fail(e);
    this.setState({
      saveError:
        'A change made offline couldn’t be saved, so it was left out. That workout may have been removed or changed on another device.',
      ...SAVE_DIALOGS_CLOSED,
    });
  }
  private async flushTicks() {
    for (const [id, t] of Object.entries(this.unsaved)) {
      try {
        await db.setExercisesDone(id, t.names, t.completed, this.model?.setLogReady ? t.log : undefined);
      } catch (e) {
        if (!unreachable(e)) {
          const { [id]: _refused, ...rest } = this.unsaved;
          this.unsaved = rest;
          this.keepTicks();
          this.refused(e, this.ticksStuck);
        } else this.ticksStuck = true;
        throw e;
      }
      // A newer tick on the same session while this one was saving goes on waiting.
      if (this.unsaved[id] === t) {
        const { [id]: _saved, ...rest } = this.unsaved;
        this.unsaved = rest;
        this.keepTicks();
      }
    }
  }
  /** How many waiting changes the database has refused, so a save can tell whether its own was. */
  private refusedCount = 0;
  // The rest, after the ticks, in the order they happen: a swap (or an edit's exercises), the edit's other changes, a
  // ride done, its finish, then its entry.
  private async flushRest() {
    for (const id of Object.keys(this.waiting)) {
      for (const part of ['swap', 'patch', 'template', 'spread', 'rideDone', 'finish', 'diary'] as const) {
        const w = this.waiting[id];
        if (!w || w[part] == null) continue;
        if (part === 'spread') {
          await this.sendSpreads(id);
          continue;
        }
        const value = w[part];
        try {
          if (part === 'swap') await db.setSessionExercises(id, value as NonNullable<Waiting['swap']>);
          else if (part === 'patch') await db.patchSession(id, value as NonNullable<Waiting['patch']>);
          else if (part === 'template') {
            const t = value as NonNullable<Waiting['template']>;
            await db.updateWorkoutTemplate(t.edit, { mode: 'update', updateUpcoming: true, todayIso: t.todayIso });
          }
          else if (part === 'rideDone') await db.setRideDone(id, !!value);
          else if (part === 'finish') await db.finishSession(id, value as NonNullable<Waiting['finish']>);
          else await db.saveDiary(id, value as NonNullable<Waiting['diary']>);
        } catch (e) {
          if (unreachable(e)) {
            this.ticksStuck = true;
            throw e;
          }
          this.refused(e, this.ticksStuck);
        }
        // Saved (or refused): it stops waiting, unless it changed while it was on its way.
        const now = this.waiting[id];
        if (now && now[part] === value) {
          const { [part]: _done, ...left } = now;
          if (Object.keys(left).length) this.waiting = { ...this.waiting, [id]: left };
          else {
            const { [id]: _gone, ...rest } = this.waiting;
            this.waiting = rest;
          }
          this.keepTicks();
        }
      }
    }
  }
  // A session's carries to its program's later sessions, one at a time, in order. Each first works out the numbers it
  // makes of each later session and keeps them with it, then gives them: so a carry cut off halfway, sent again, lands
  // on the same numbers rather than moving them twice.
  private async sendSpreads(id: string) {
    for (;;) {
      const first = this.waiting[id]?.spread?.[0];
      if (!first) return;
      let sent = first;
      try {
        if (!sent.targets) {
          const targets = sent.sets
            ? await db.planSetTargets(sent.runId, sent.entryId, sent.todayIso, sent.sets)
            : await db.planWeightTargets(sent.runId, sent.entryId, sent.todayIso, sent.weights || []);
          sent = { ...first, targets };
          const now = this.waiting[id];
          if (now?.spread?.[0] === first) {
            this.waiting = { ...this.waiting, [id]: { ...now, spread: [sent, ...now.spread.slice(1)] } };
            this.keepTicks();
          }
        }
        await db.spreadPlanTargets(sent.runId, sent.entryId, sent.todayIso, sent.targets!);
      } catch (e) {
        if (unreachable(e)) {
          this.ticksStuck = true;
          throw e;
        }
        this.refused(e, this.ticksStuck);
      }
      const now = this.waiting[id];
      if (!now?.spread || (now.spread[0] !== sent && now.spread[0] !== first)) return;
      const spread = now.spread.slice(1);
      const { spread: _was, ...rest } = now;
      const left = spread.length ? { ...rest, spread } : rest;
      if (Object.keys(left).length) this.waiting = { ...this.waiting, [id]: left };
      else {
        const { [id]: _gone, ...others } = this.waiting;
        this.waiting = others;
      }
      this.keepTicks();
    }
  }
  /** Saves everything waiting. With no connection it all goes on waiting, and that isn't an error: this resolves
   * either way. A change the database refused shows the error. */
  async flushWaiting() {
    const was = this.ticksStuck;
    try {
      await this.flushTicks();
      await this.flushRest();
      this.ticksStuck = false;
      // Back from offline with everything saved: the header says so for a moment.
      if (was) {
        this.savedAt = Date.now();
        setTimeout(() => this.forceUpdate(), PlannerLogic.SAVED_FOR_MS + 50);
      }
    } catch (e) {
      if (!unreachable(e)) throw e;
      this.ticksStuck = true;
    } finally {
      this.keepTrying();
    }
  }
  static SAVED_FOR_MS = 3000;
  /** Everything was just saved after being offline. */
  get justSaved() {
    return Date.now() - this.savedAt < PlannerLogic.SAVED_FOR_MS;
  }
  /** What's waiting to be saved, a line each, by workout: "Ticks on Pull day", "Finish of Pull day". */
  waitingList(): string[] {
    const name = (id: string) => this.model?.entries.find((x) => x.av.id === id)?.av.name || 'a workout';
    const lines: string[] = [];
    Object.keys(this.unsaved).forEach((id) => lines.push('Sets and ticks on ' + name(id)));
    Object.entries(this.waiting).forEach(([id, w]) => {
      if (w.patch || w.template) lines.push('Changes to ' + name(id));
      else if (w.swap) lines.push('Exercises swapped on ' + name(id));
      (w.spread || []).forEach(() => lines.push('Later workouts after ' + name(id)));
      if (w.rideDone != null) lines.push((w.rideDone ? 'Marking ' : 'Unmarking ') + name(id) + ' done');
      if (w.finish) lines.push('Finishing ' + name(id));
      if (w.diary) lines.push('Chronicle entry for ' + name(id));
    });
    return lines;
  }
  /** Queues part of a workout to be saved (see `waiting`), without saving it yet: the write that called this saves it
   * with flushWaiting. Ticks too (`ticks`), the same as saveTicks. */
  queueWaiting(id: string, w: Waiting & { ticks?: { names: string[]; completed: boolean } }) {
    const { ticks, ...rest } = w;
    if (ticks) this.unsaved = { ...this.unsaved, [id]: { ...this.unsaved[id], ...ticks } };
    if (Object.keys(rest).length) this.waiting = { ...this.waiting, [id]: mergeWaiting(this.waiting[id], rest) };
    this.keepTicks();
  }
  /** How long a change kept on the phone may take to reach the server before the screen moves on and says it'll sync
   * later (a weak signal). */
  static PHONE_AFTER_MS = 4000;
  /** Saves a change to one session (`id`) the way a workout's own changes are saved: kept on the phone first and shown
   * at once (see queueWaiting), then sent. `patch` is where the screen goes once it's saved; if it hasn't reached the
   * server within a few seconds the screen goes there anyway, its notice saying it's saved on the phone. A change the
   * database refuses stays where it was, with the error. Ignored while the same `key` is still saving. */
  async saveOnPhone(key: string, id: string, w: Waiting & { ticks?: { names: string[]; completed: boolean } }, patch: any) {
    if (this.inFlight.has(key)) return;
    this.inFlight.add(key);
    this.forceUpdate();
    const refusedBefore = this.refusedCount;
    this.queueWaiting(id, w);
    this.applyWaiting();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sent = this.save(() => this.flushWaiting(), {}, true).then(() => 'sent' as const);
    const slow = new Promise<'slow'>((resolve) => (timer = setTimeout(() => resolve('slow'), PlannerLogic.PHONE_AFTER_MS)));
    const got = await Promise.race([sent, slow]);
    clearTimeout(timer);
    this.inFlight.delete(key);
    if (this.refusedCount !== refusedBefore || !patch) return this.forceUpdate();
    const left = this.waiting[id];
    const through =
      got === 'sent' && !this.ticksStuck && !left?.swap && !left?.patch && !left?.template && !left?.spread && !(w.ticks && this.unsaved[id]);
    this.setState(through || !patch?.notice ? patch : { ...patch, ...noticePatch(PHONE_SAVED, patch.notice.screen) });
  }
  /** Saves a session's ticks: `names` done, and whether that completes it, with what each set was (`log`) once the
   * set log migration has run. Left out, the log still waiting from an earlier tick goes with it. One that doesn't go
   * through is kept and shown as waiting, not as an error, and saved again with the next tick or when the connection
   * is back. */
  saveTicks(entryId: string, names: string[], completed: boolean, log?: SetLog) {
    const kept = log !== undefined && this.model?.setLogReady ? log : this.unsaved[entryId]?.log;
    this.unsaved = { ...this.unsaved, [entryId]: { names, completed, ...(kept ? { log: kept } : {}) } };
    this.keepTicks();
    return this.save(() => this.flushWaiting(), {}, true);
  }
  /** Back online, or back to the app: saves what's waiting, and reloads a plan that may be out of date (or one signed
   * out of, in case the person has signed in again elsewhere). */
  resync() {
    if (this.waitingCount) return this.save(() => this.flushWaiting(), {}, true);
    if (this.stale || this.state.signedOut) return this.load();
  }

  /** A session's address opens that session on its own day (month and day with it), or the calendar if it's gone.
   * Anything else opens as the address says. */
  placeFor(opens: any): any {
    if (opens.screen !== 'detail' || !opens.entryId || !this.model) return opens;
    const hit = this.model.entries.find((x) => x.av.id === opens.entryId);
    return hit ? { ...opens, ...monthPatch(hit.m), day: hit.d } : { ...opens, screen: 'day', entryId: null };
  }

  private queue: Promise<unknown> = Promise.resolve();
  private pending = 0;
  private pendingPatch: any = {};

  // Queues a database write; when the queue drains the model is reloaded and `patch` applied to the
  // UI state. `patch` is what follows a save that landed (the next screen, a notice, a form cleared), so it applies
  // only when the write succeeds: a failed one leaves the person where they were, with what they typed, and shows the
  // error banner, and the reload puts the UI back in sync with what was saved.
  // `patch` may be a function of what the write returned, for state that depends on rows it created.
  // Resolves, once the reload is done, to whether this write landed.
  // `quiet`: a failure isn't shown as an error (ticks, which say they're waiting instead).
  save(write: () => Promise<any>, patch: any = {}, quiet = false): Promise<boolean> {
    this.pending++;
    let ok = false;
    this.queue = this.queue
      .then(async () => {
        const result = await write();
        ok = true;
        // It got through, so the connection works: the reload that follows waits for the real plan rather than
        // showing the one kept on this device, which doesn't have this change yet.
        if (!this.ticksStuck) this.readFailed = false;
        this.pendingPatch = { ...this.pendingPatch, ...(typeof patch === 'function' ? patch(result) : patch) };
      })
      .catch((e) => (quiet ? this.forceUpdate() : this.fail(e)))
      .then(() => {
        if (--this.pending > 0) return;
        const p = this.pendingPatch;
        this.pendingPatch = {};
        return this.load(p);
      });
    return this.queue.then(() => ok);
  }

  // Saves that make something new (a workout, a session, an exercise) or finish a form. A second press while the
  // first is still on its way — a double tap on Save — is ignored rather than saving a second copy. `busy` is what
  // a screen reads to show its button as working until the save has landed and the screen has moved on.
  private inFlight = new Set<string>();
  busy(key: string) {
    return this.inFlight.has(key);
  }
  saveOnce(key: string, write: () => Promise<any>, patch: any = {}): Promise<boolean> | undefined {
    if (this.inFlight.has(key)) return;
    this.inFlight.add(key);
    this.forceUpdate();
    return this.save(write, patch).finally(() => {
      this.inFlight.delete(key);
      this.forceUpdate();
    });
  }

  // Where keyboard focus was when each screen in the history was opened, so Back can put it back there (the host
  // component does the focusing once the screen is drawn). Matched by accessible name, since the element itself is
  // redrawn in between.
  private openers: (string | null)[] = [];
  focusBack: string | null = null;
  private focusedName() {
    if (typeof document === 'undefined') return null;
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return null;
    return el.getAttribute('aria-label') || (el.textContent || '').trim().slice(0, 80) || null;
  }

  /** Carries a set's change to the program's later sessions (Save set's "Use in later workouts too", or its Undo):
   * kept on the phone and sent, like the set itself. */
  carryLater(runId: string, entryId: string, todayIso: string, sets: db.SetChange[]) {
    if (!sets.length) return;
    this.queueWaiting(entryId, { spread: [{ runId, entryId, todayIso, sets }] });
    void this.save(() => this.flushWaiting(), {}, true);
  }
  /** The session has a change waiting that shows it on a list of its own (a swap or an edit), which only exists on
   * this phone until it's sent. */
  hasWaitingList(id: string) {
    const w = this.waiting[id];
    return !!(w?.swap || w?.template);
  }
  /** The request didn't reach the server (no signal, or a weak one), as against one the server refused. */
  isUnreachable(e: unknown) {
    return unreachable(e);
  }

  /** Shows what went wrong with a save in the error banner. */
  fail(e: unknown) {
    // The dialog the save was started from closes, so the banner isn't hidden behind it. What it was saving stays:
    // the editor's draft, the session's clock.
    // No connection: only a workout's own changes wait to be saved (ticks, finish, entry). Anything else says so
    // plainly, not with the browser's "Failed to fetch".
    // With a weak signal (the phone says it's online) it's the connection dropping for a moment, so say that instead.
    const message =
      unreachable(e) && !isSignedOut()
        ? phoneOffline()
          ? 'This needs a connection, so nothing was changed. Try again once you’re back online.'
          : 'Your signal dropped before this could save. Try again in a moment.'
        : e instanceof Error
          ? e.message
          : String(e);
    this.setState({ saveError: message, ...SAVE_DIALOGS_CLOSED });
  }

  s(p: Partial<PlannerState>) {
    this.setState(p);
  }
  nav(p: Partial<PlannerState>) {
    this.openers = this.openers.concat([this.focusedName()]);
    const st = this.state;
    const snap: HistoryEntry = { screen:st.screen, month:st.month, yOff:st.yOff, day:st.day, seg:st.seg,
      diaryFrom:st.diaryFrom, diaryEdit:st.diaryEdit, creating:st.creating };
    this.setState(Object.assign({ hist: (st.hist || []).concat([snap]), notice: null, seriesOpen: false }, p));
  }
  /** Opens a session's page: the session `entryId` on month `m` (counted from this January), day `d`. */
  openSession(m: number, d: number, entryId: string, extra: any = {}) {
    this.nav({ screen: 'detail', creating: false, ...monthPatch(m), day: d, entryId, ...extra });
  }
  /** Opens the calendar on month `m`, day `d`, in the Day, Week or Month view. */
  openDay(m: number, d: number, seg: 'Day' | 'Week' | 'Month' = 'Day') {
    this.nav({ screen: 'day', seg, monthOpen: false, ...monthPatch(m), day: d, entryId: null });
  }
  back(){
    const st = this.state;
    const h = st.hist || [];
    this.focusBack = this.openers.length ? this.openers[this.openers.length - 1] : null;
    this.openers = this.openers.slice(0, -1);
    // Nothing before this screen (it was opened from a link): up to its section's own page.
    if (!h.length) {
      const home = HOME_OF[st.screen];
      if (home) return this.setState({ screen: home, monthOpen:false, seriesOpen:false, creating:false });
      return this.setState({ screen:'day', monthOpen:false, seriesOpen:false, seg:'Day', creating:false });
    }
    const prev = h[h.length - 1];
    this.setState(Object.assign({}, prev, { hist: h.slice(0, -1), monthOpen:false, seriesOpen:false }));
  }
  /** History without its last screen, for a screen that replaces the one it was opened from (a new Chronicle entry,
   * once saved, stands in for the picker it was started from). */
  histWithoutLast(){
    this.openers = this.openers.slice(0, -1);
    return (this.state.hist || []).slice(0, -1);
  }
  // Like back(), but all the way to the most recent visit to `screen`, skipping whatever was opened on the way
  // (the Spellbook, then an exercise's details, then back to the workout that was being built).
  backTo(screen: Screen, patch: Partial<PlannerState> = {}) {
    const h = this.state.hist || [];
    const i = h.map((x) => x.screen).lastIndexOf(screen);
    if (i < 0) return this.back();
    this.focusBack = this.openers[i] ?? null;
    this.openers = this.openers.slice(0, i);
    this.setState(Object.assign({}, h[i], { hist: h.slice(0, i), monthOpen:false, seriesOpen:false }, patch));
  }
  renderVals() {
    const ctx = buildContext(this);
    return {
      ...chromeVals(ctx),
      ...calendarVals(ctx),
      ...workoutVals(ctx),
      ...editVals(ctx),
      ...diaryVals(ctx),
      ...arsenalVals(ctx),
      ...programVals(ctx),
      ...scanVals(ctx),
      ...historyVals(ctx),
      ...progressVals(ctx),
      ...bossVals(ctx),
      ...achievementVals(ctx),
      ...coachVals(ctx),
      ...exportVals(ctx),
      ...moonwalkVals(ctx),
      ...charmVals(ctx),
      ...liveVals(ctx),
      ...restVals(ctx),
      ...swapVals(ctx),
      ...setupVals(ctx),
    };
  }
}
