// Programs on the Profile: the one running (or the last one run), the list of every program run, and each run's page,
// with the program as it was when it ran. From there it can be shared, or added to the person's programs again.
import { isoOf, noticePatch, plural, dayAbbr, fromIso, isoDay, nextSunday } from '@/frontend/shared/helpers';
import { iconSvg } from '@/frontend/shared/icons';
import { keptRuns, programRunPage, programRunsPage, runAddedText } from '@moonshot/core/profile/runs';
import type { SharedProgram } from '@moonshot/core/sharedProgram';
import { displayName } from '@/shared/auth';
import * as db from '@/frontend/data/plannerData';
import type { ProgramRun } from '@moonshot/core/types';
import type { Ctx } from '../planner/store/types';

export function historyVals(ctx: Ctx) {
  const { logic, st } = ctx;
  const model = logic.model;
  const today = new Date();
  const todayIso = isoOf(today);
  const k = keptRuns(model, todayIso);
  const { runs, doneOf, totalOf, running, where, statusOf, endOf, sessionsOf, programById } = k;
  const byId = (id: string) => programById.get(id) || null;

  // A running one opens its program (where it can be moved or ended); one that's done, its own page.
  const openRun = (r: ProgramRun) => () =>
    k.opensProgram(r)
      ? logic.nav({ screen: 'program', programId: r.programId!, programOpenBlocks: {}, programStart: null, programShareOpen: false })
      : logic.nav({ screen: 'programRun', runId: r.id, runShareOpen: false, runOpen: {} });
  const openAll = () => logic.nav({ screen: 'programRuns' });

  // ---- The Profile's card
  const live = runs.filter(({ r }) => running(r)).sort((a, b) => (a.r.start < b.r.start ? -1 : 1));
  const current = live.find(({ r }) => r.start <= todayIso) || live[0] || null;
  const last = runs.filter(({ r }) => !running(r)).sort((a, b) => (endOf(a.r) < endOf(b.r) ? 1 : -1))[0] || null;
  // Copying the program as it ran into the person's own, then going on with what was asked on the copy.
  const addCopy = (r: ProgramRun, p: SharedProgram, then: Record<string, unknown>, notice: string) =>
    logic.saveOnce('addRun', () => db.copySharedProgram(r.name, p), (id: string) => ({
      screen: 'program',
      programId: id,
      programOpenBlocks: {},
      programShareOpen: false,
      programStart: null,
      ...then,
      ...noticePatch(notice, 'program'),
    }));
  const profileProgram = current
    ? (() => {
        const { r, shown } = current;
        const done = doneOf(r.id);
        const total = totalOf(r, shown);
        const next = sessionsOf(r.id).find((e) => e.iso >= todayIso && e.av.s !== 'c');
        return {
          running: true as const,
          name: r.name,
          place: where(r, shown),
          open: openRun(r),
          done,
          total,
          pct: total ? Math.round((done / total) * 100) : 0,
          nextLine: next ? next.av.name + ', ' + dayAbbr(fromIso(next.iso).getDay()) + ' ' + isoDay(next.iso) : '',
          next: next ? 'Sessions done · next: ' + next.av.name + ', ' + dayAbbr(fromIso(next.iso).getDay()) + ' ' + isoDay(next.iso) : 'Sessions done',
          count: runs.length,
          openAll,
        };
      })()
    : last
      ? (() => {
          const { r, shown } = last;
          const own = r.programId ? byId(r.programId) : null;
          return {
            running: false as const,
            open: openRun(r),
            lastLine:
              'Last: ' +
              r.name +
              ', ' +
              (statusOf(r, shown) === 'finished' ? 'finished ' : 'ended ') +
              isoDay(endOf(r)) +
              ' (' +
              doneOf(r.id) +
              ' of ' +
              plural(totalOf(r, shown), 'session') +
              ').',
            // Again: its Start sheet, on the program if it's still there, else on a copy of it as it ran.
            runAgain: own
              ? () => logic.nav({ screen: 'program', programId: own.id, programOpenBlocks: {}, programShareOpen: false, programStart: { date: isoOf(nextSunday(today)), block: 0 } })
              : () => addCopy(r, shown, { programStart: { date: isoOf(nextSunday(today)), block: 0 } }, '“' + r.name + '” is in your programs again. Pick when it starts.'),
            busy: logic.busy('addRun'),
            find: () => logic.nav({ screen: 'arsenal', arsenalView: 'programs' }),
            count: runs.length,
            openAll,
          };
        })()
      : null;

  // ---- Every program run (words from core, icons drawn here)
  const runOf = (id: string) => runs.find(({ r }) => r.id === id)!.r;
  const list = programRunsPage(model, todayIso);
  const withOpen = (x: (typeof list.running)[number]) => ({ ...x, svg: iconSvg(x.icon, x.iconColor || undefined), open: openRun(runOf(x.key)) });
  const programRuns = { summary: list.summary, running: list.running.map(withOpen), done: list.done.map(withOpen), empty: list.empty };

  // ---- A run's page: the program as it ran
  const page = st.runId ? runs.find(({ r }) => r.id === st.runId) || null : null;
  const openWorkouts = st.runOpen || {};
  const pv = page ? programRunPage(model, page.r.id, todayIso) : null;
  const programRun =
    page && pv
      ? {
          ...pv,
          add: () => addCopy(page.r, page.shown, {}, runAddedText(page.r.name)),
          adding: logic.busy('addRun'),
          share: () => logic.s({ runShareOpen: true }),
          blocks: pv.blocks.map((b) => ({
            ...b,
            strip: b.strip.map((d) => ({ letter: d.letter, label: d.label, icon: d.icon ? iconSvg(d.icon, d.iconColor || undefined) : undefined })),
            workouts: b.workouts.map((w) => {
              const isOpen = !!openWorkouts[w.key];
              return { ...w, svg: iconSvg(w.icon, w.iconColor || undefined), open: isOpen, toggle: () => logic.s({ runOpen: { ...openWorkouts, [w.key]: !isOpen } }) };
            }),
          })),
        }
      : null;

  const runShare = page
    ? {
        open: !!st.runShareOpen,
        close: () => logic.s({ runShareOpen: false }),
        target: { runId: page.r.id } as db.ShareTarget,
        asRan: true,
        name: page.r.name,
        snapshot: (o: { notes: boolean; showName: boolean }) => ({
          ...page.shown,
          by: o.showName ? displayName(logic.auth.account, logic.model.profile?.name) : null,
          workouts: o.notes ? page.shown.workouts : page.shown.workouts.map((w) => ({ ...w, notes: '' })),
        }),
        canShowName: !!logic.auth.account,
      }
    : null;

  return {
    profileProgram,
    isProgramRuns: st.screen === 'programRuns',
    programRuns,
    isProgramRun: st.screen === 'programRun',
    programRun,
    runShare,
  };
}
