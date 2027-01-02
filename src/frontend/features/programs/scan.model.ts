// Turning what's left of the calendar's weekly repeats into a program: the Programs tab's card, what the scan found
// (its weeks, and ticking workouts in or out), then naming it and choosing what happens to the sessions already there.
// The words and what's saved are shared with the phone (spellbook/programScan.ts); this adds the icons and the saving.
import { isoOf, noticePatch, nextSunday } from '@/frontend/shared/helpers';
import { iconSvg } from '@/frontend/shared/icons';
import { canMakeProgram, scanCard, scanDoneText, scanFound, scanNaming, scanNothing, scanOf, scanSave, type ScanIcon } from '@moonshot/core/spellbook/programScan';
import * as db from '@/frontend/data/plannerData';
import type { Ctx } from '../planner/store/types';

const DISMISSED_KEY = 'moonshot.scanDismissed';

const readDismissed = () => {
  try {
    return typeof window === 'undefined' ? null : window.localStorage.getItem(DISMISSED_KEY);
  } catch {
    return null;
  }
};

export function scanVals(ctx: Ctx) {
  const { logic, st } = ctx;
  const model = logic.model;
  const today = new Date();
  const todayIso = isoOf(today);
  const all = scanOf(model, todayIso)?.all ?? null;
  const open = () => {
    logic.nav({
      screen: 'programScan',
      programScan: { step: all ? 'found' : 'none', id: null, off: [], name: null, blockNames: null, keep: true, endSeries: true, date: isoOf(nextSunday(today)) },
    });
  };
  const svgOf = (i: ScanIcon | null) => (i ? iconSvg(i.icon, i.color || undefined) : undefined);

  // ---- The Programs tab's card, unless it was put aside.
  const card = scanCard(model, todayIso, [st.scanHidden, readDismissed()]);
  const scanCardVals = card
    ? {
        title: card.title,
        body: card.body,
        go: open,
        notNow: () => {
          try {
            window.localStorage.setItem(DISMISSED_KEY, card.key);
          } catch {
            // No storage: hidden until the page reloads.
          }
          logic.s({ scanHidden: card.key });
        },
      }
    : null;

  // ---- The flow
  const f = st.programScan || null;
  const choices = f ? { off: f.off || [], name: f.name, blockNames: f.blockNames, keep: f.keep, date: f.date, endSeries: f.endSeries } : null;
  const set = (patch: Partial<NonNullable<typeof f>>) => f && logic.s({ programScan: { ...f, ...patch } });
  const off = new Set(f?.off || []);
  const toggle = (name: string) => () => set({ off: off.has(name) ? [...off].filter((n) => n !== name) : [...off, name] });
  const rowVals = (r: { name: string; meta: string; icon: string; color: string | null; on: boolean }) => ({
    key: r.name,
    name: r.name,
    meta: r.meta,
    svg: svgOf(r),
    on: r.on,
    toggle: toggle(r.name),
  });

  const sf = f && f.step === 'found' && choices ? scanFound(model, todayIso, choices) : null;
  const found = sf
    ? {
        ...sf,
        blocks: sf.blocks.map((b, i) => ({
          key: String(i),
          title: b.title,
          strip: b.strip.map((d) => ({ letter: d.letter, label: d.label, icon: svgOf(d.icon) })),
          change: b.change,
          workouts: b.workouts.map(rowVals),
        })),
        leftOut: sf.leftOut.map(rowVals),
        next: () => set({ step: 'name' }),
      }
    : null;

  const sn = f && f.step === 'name' && choices ? scanNaming(model, todayIso, choices) : null;
  const naming =
    sn && f && choices
      ? {
          name: sn.name,
          setName: (e) => set({ name: e.target.value }),
          blocks: sn.blockNames.map((n, i) => ({
            key: String(i),
            label: 'Block ' + (i + 1),
            value: n,
            set: (e) => set({ blockNames: sn.blockNames.map((x, j) => (j === i ? e.target.value : x)) }),
          })),
          keep: f.keep,
          setKeep: (v: string) => set({ keep: v === 'keep' }),
          keepNote: sn.keepNote,
          freshNote: sn.freshNote,
          date: sn.date,
          min: todayIso,
          setDate: (e) => set({ date: e.target.value || todayIso }),
          endSeries: f.endSeries,
          setEndSeries: (on: boolean) => set({ endSeries: on }),
          back: () => set({ step: 'found' }),
          busy: logic.busy('scanProgram'),
          canMake: sn.canMake,
          make: () => {
            const save = scanSave(model, todayIso, choices);
            if (!save) return;
            logic.saveOnce(
              'scanProgram',
              () => {
                const blocks = save.blocks.map((b) => ({ name: b.name, weeks: b.weeks, workouts: b.workouts.map((w) => ({ days: w.days, workout: db.entryCopy(model, w.latest) })) }));
                return db.programFromCalendar({ ...save, blocks, snapshot: db.copiesSnapshot(blocks) });
              },
              (r: { programId: string; count: number; first: string | null }) => ({
                screen: 'program',
                programId: r.programId,
                programScan: null,
                programOpenBlocks: {},
                programStart: null,
                programShareOpen: false,
                // Back from the program goes where the scan was opened from, unless that was a session starting afresh
                // took off the calendar: then up to the Spellbook.
                ...(f.keep ? {} : { hist: [] }),
                ...noticePatch(scanDoneText(save.name, f.keep, r.count, save.end, r.first, save.freshStart), 'program'),
              }),
            );
          },
        }
      : null;

  const nothing =
    f && (f.step === 'none' || !all)
      ? {
          title: scanNothing.title,
          body: scanNothing.body,
          saveWeek: () =>
            logic.s({
              screen: 'day',
              seg: 'Week',
              programScan: null,
              hist: [],
              ...noticePatch(scanNothing.notice, 'day'),
            }),
        }
      : null;

  return {
    scanCard: scanCardVals,
    // A session in a weekly series that no program put there can start the scan from its page.
    makeProgram: (() => {
      const e = st.screen === 'detail' && st.entryId ? model.entries.find((x) => x.av.id === st.entryId) : null;
      return canMakeProgram(model, e?.av) ? open : null;
    })(),
    isProgramScan: st.screen === 'programScan',
    scanFound: found,
    scanNaming: naming,
    scanNothing: nothing,
  };
}
