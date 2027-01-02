import { isUnreachable, retryDelay } from '@moonshot/core/offline/connection';
import { hasWaitingList } from '@moonshot/core/editor/onPhone';
import { mergeWaiting, type SpreadWaiting, type Waiting } from '@moonshot/core/offline/waiting';
import type { PlanTargets } from '@moonshot/core/plan/planTargets';
import type { SetLog } from '@moonshot/core/types';

// The phone's waiting list (getting-in spec, rules 15–21; phone-app spec, rule 26), as the web's PlannerLogic keeps
// it: a save that can't get through is kept on the phone and shown as waiting, not as an error, and sent again, in
// order, when the connection is back, the app comes back to the front, or on its own after 5 seconds, then 10, 20, 40
// and every minute. A save the database refuses stops waiting and says so. Sending is handed in, so this is testable.

export type Ticks = { names: string[]; completed: boolean; log?: SetLog };
export type Kept = { unsaved: Record<string, Ticks>; waiting: Record<string, Waiting> };
export type Outcome = 'saved' | 'kept' | 'refused';

export interface Senders {
  ticks(id: string, t: Ticks): Promise<void>;
  swap(id: string, list: NonNullable<Waiting['swap']>): Promise<void>;
  /** Edit's change to the session's own columns and, on its own copy, the copy's (workout editor spec, rule 37). */
  patch(id: string, p: NonNullable<Waiting['patch']>): Promise<void>;
  /** Edit's change to the workout itself (rule 38). */
  template(id: string, t: NonNullable<Waiting['template']>): Promise<void>;
  /** A ride or run marked done from its Chronicle entry (chronicle spec, rule 4). */
  rideDone(id: string, completed: boolean): Promise<void>;
  finish(id: string, f: NonNullable<Waiting['finish']>): Promise<void>;
  diary(id: string, d: NonNullable<Waiting['diary']>): Promise<void>;
  /** "Use in later workouts too" (or Edit's weights carried to later workouts), step one: the numbers it makes of each later workout, changing nothing. */
  planSpread(s: SpreadWaiting): Promise<PlanTargets>;
  /** Step two: exactly those numbers. */
  applySpread(s: SpreadWaiting & { targets: PlanTargets }): Promise<void>;
}

export const REFUSED = 'A change made offline couldn’t be saved, so it was left out. That workout may have been removed or changed on another device.';
export const SAVED_FOR_MS = 3000;

/** A save that hasn't answered in a few seconds (a weak signal) is kept on the phone and the screen goes on. */
export const inTime = (p: Promise<Outcome>, ms = 4000): Promise<Outcome> =>
  Promise.race([p, new Promise<Outcome>((done) => setTimeout(() => done('kept'), ms))]);

// In the order they happen, as the web sends them: a swap (or an edit's exercises), the edit's other changes, later
// workouts, a ride marked done, the finish, then its entry.
const PARTS = ['swap', 'patch', 'template', 'spread', 'rideDone', 'finish', 'diary'] as const;

export class SyncQueue {
  unsaved: Record<string, Ticks> = {};
  waiting: Record<string, Waiting> = {};
  /** A save couldn't get through: what's waiting is shown as waiting until one does. */
  stuck = false;
  savedAt = 0;
  private attempts = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running: Promise<void> | null = null;
  private again = false;
  private refusals = 0;

  constructor(
    private send: Senders,
    private o: { keep: (k: Kept) => void; changed: () => void; refused: (message: string) => void; signedOut: () => boolean; landed?: () => void },
  ) {}

  restore(k: Partial<Kept> | null) {
    if (!k) return;
    this.unsaved = k.unsaved && typeof k.unsaved === 'object' ? k.unsaved : {};
    this.waiting = k.waiting && typeof k.waiting === 'object' ? k.waiting : {};
    if (this.count) this.flush();
  }

  /** How many saves are waiting: a workout's ticks count once, an edit (or swap) once, and each other part once. */
  get count() {
    return (
      Object.keys(this.unsaved).length +
      Object.values(this.waiting).reduce((n, w) => n + (w.swap || w.patch || w.template ? 1 : 0) + (w.spread?.length || 0) + (w.rideDone != null ? 1 : 0) + (w.finish ? 1 : 0) + (w.diary ? 1 : 0), 0)
    );
  }
  /** No connection, as the pill says it: something couldn't get through and is still waiting. */
  get offline() {
    return this.stuck && this.count > 0;
  }
  justSaved(now = Date.now()) {
    return now - this.savedAt < SAVED_FOR_MS;
  }

  /** Saves a workout's ticks (and sets): kept first, then sent. */
  saveTicks(id: string, t: Ticks): Promise<Outcome> {
    this.unsaved = { ...this.unsaved, [id]: t };
    return this.sendNow(id, 'ticks');
  }

  /** The session has a change waiting that shows it on a list only this phone has (a swap or an edit). */
  hasWaitingList(id: string) {
    return hasWaitingList(this.waiting[id]);
  }

  /** Saves part of a workout (a swap, an edit, a finish, a Chronicle entry, later workouts): kept first, then sent. */
  queue(id: string, w: Waiting): Promise<Outcome> {
    this.waiting = { ...this.waiting, [id]: mergeWaiting(this.waiting[id], w) };
    return this.sendNow(id, Object.keys(w)[0] as (typeof PARTS)[number]);
  }

  /** Tries what's waiting now: the connection is back, the app is open again, or "Try again". */
  resume() {
    if (this.count) this.flush();
  }

  stop() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /** Signing out: nothing of that account's is kept or sent. */
  clear() {
    this.stop();
    this.unsaved = {};
    this.waiting = {};
    this.stuck = false;
    this.attempts = 0;
  }

  private async sendNow(id: string, part: 'ticks' | (typeof PARTS)[number]): Promise<Outcome> {
    const before = this.refusals;
    this.keep();
    await this.flush();
    if (this.refusals !== before) return 'refused';
    const left = part === 'ticks' ? this.unsaved[id] : this.waiting[id]?.[part];
    return left ? 'kept' : 'saved';
  }

  private keep() {
    this.o.keep({ unsaved: this.unsaved, waiting: this.waiting });
    this.o.changed();
  }

  private unreachable(e: unknown) {
    return isUnreachable(e, { signedOut: this.o.signedOut(), phoneOffline: false });
  }

  /** Sends everything waiting, one at a time and in order; a second call while sending runs once more after. */
  flush(): Promise<void> {
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.stop();
    this.running = this.run().finally(() => {
      this.running = null;
      if (this.again) {
        this.again = false;
        this.flush();
      }
    });
    return this.running;
  }

  private async run() {
    const was = this.stuck;
    try {
      await this.sendTicks();
      await this.sendRest();
      this.stuck = false;
      this.attempts = 0;
      if (was) {
        this.savedAt = Date.now();
        this.o.landed?.();
      }
    } catch (e) {
      if (!this.unreachable(e)) throw e;
      this.stuck = true;
      // Not through yet: on its own again after 5 seconds, then 10, 20, 40, and every minute.
      this.timer = setTimeout(() => this.flush(), retryDelay(this.attempts++));
    } finally {
      this.keep();
    }
  }

  private refuse() {
    this.refusals++;
    this.o.refused(REFUSED);
  }

  private async sendTicks() {
    for (const [id, t] of Object.entries(this.unsaved)) {
      try {
        await this.send.ticks(id, t);
      } catch (e) {
        if (this.unreachable(e)) throw e;
        this.refuse();
      }
      // A newer tick on the same workout while this one was on its way goes on waiting.
      if (this.unsaved[id] === t) {
        const { [id]: _sent, ...rest } = this.unsaved;
        this.unsaved = rest;
      }
    }
  }

  private drop(id: string, part: (typeof PARTS)[number], value: unknown) {
    const now = this.waiting[id];
    if (!now || now[part] !== value) return;
    const { [part]: _sent, ...left } = now;
    if (Object.keys(left).length) this.waiting = { ...this.waiting, [id]: left };
    else {
      const { [id]: _gone, ...rest } = this.waiting;
      this.waiting = rest;
    }
  }

  private async sendRest() {
    for (const id of Object.keys(this.waiting)) {
      for (const part of PARTS) {
        const w = this.waiting[id];
        if (!w || w[part] == null) continue;
        if (part === 'spread') {
          await this.sendSpreads(id);
          continue;
        }
        const value = w[part];
        try {
          if (part === 'swap') await this.send.swap(id, value as NonNullable<Waiting['swap']>);
          else if (part === 'patch') await this.send.patch(id, value as NonNullable<Waiting['patch']>);
          else if (part === 'template') await this.send.template(id, value as NonNullable<Waiting['template']>);
          else if (part === 'rideDone') await this.send.rideDone(id, !!value);
          else if (part === 'finish') await this.send.finish(id, value as NonNullable<Waiting['finish']>);
          else await this.send.diary(id, value as NonNullable<Waiting['diary']>);
        } catch (e) {
          if (this.unreachable(e)) throw e;
          this.refuse();
        }
        this.drop(id, part, value);
      }
    }
  }

  // Each carry to the later workouts first works out its numbers and keeps them with it, then gives exactly those: so
  // one cut off halfway and sent again lands on the same numbers rather than moving them twice.
  private async sendSpreads(id: string) {
    for (;;) {
      const first = this.waiting[id]?.spread?.[0];
      if (!first) return;
      let sent = first;
      try {
        if (!sent.targets) {
          sent = { ...first, targets: await this.send.planSpread(first) };
          const now = this.waiting[id];
          if (now?.spread?.[0] === first) {
            this.waiting = { ...this.waiting, [id]: { ...now, spread: [sent, ...now.spread.slice(1)] } };
            this.keep();
          }
        }
        await this.send.applySpread(sent as SpreadWaiting & { targets: PlanTargets });
      } catch (e) {
        if (this.unreachable(e)) throw e;
        this.refuse();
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
    }
  }
}
