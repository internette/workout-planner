import { sessionsToWrite } from './pick';
import type { DiaryEntry, Entry, Model } from '../types';

// docs/specs/chronicle.md, rule 3: Which session are you writing about?

const TODAY = '2027-01-06'; // a Wednesday; this week starts Sunday Jan 3
const lift = (id: string, name = 'Pull day', over: Partial<Entry> = {}) => ({ id, name, exKey: 'k', time: '~50 min', ...over }) as Entry;
const model = (rows: [string, Entry][], extra: Partial<Model> = {}) =>
  ({
    entries: rows.map(([iso, av]) => ({ m: 0, d: 1, iso, av })),
    DIARY: {},
    EXV: { k: [{ name: 'Row' }, { name: 'Curl' }] },
    done: {},
    rideDone: {},
    ...extra,
  }) as unknown as Model;

describe('Which session are you writing about? (rule 3)', () => {
  it('lists done sessions first, then ones only planned, newest first, grouped by week', () => {
    const m = model(
      [
        ['2027-01-06', lift('today')],
        ['2027-01-05', lift('tue')],
        ['2027-01-04', lift('mon')],
        ['2026-12-30', lift('lastwk')],
        ['2026-12-10', lift('earlier')],
        ['2027-01-08', lift('ahead')],
      ],
      { done: { tue: ['Row', 'Curl'], lastwk: ['Row', 'Curl'], mon: ['Row'] } },
    );
    const v = sessionsToWrite(m, TODAY);
    expect(v.groups.map((g) => [g.label, g.rows.map((r) => r.id)])).toEqual([
      ['This week', ['tue', 'today', 'mon']],
      ['Last week', ['lastwk']],
      ['Earlier', ['earlier']],
    ]);
    const all = v.groups.flatMap((g) => g.rows);
    expect(Object.fromEntries(all.map((r) => [r.id, r.status]))).toEqual({ tue: 'Done', today: 'Planned', mon: 'Partly done', lastwk: 'Done', earlier: 'Missed' });
  });

  it('leaves out sessions with an entry, days ahead, and ones older than 60 days', () => {
    const m = model(
      [
        ['2027-01-05', lift('written')],
        ['2026-11-01', lift('old')],
        ['2027-01-07', lift('ahead')],
      ],
      { DIARY: { written: {} as DiaryEntry } },
    );
    const v = sessionsToWrite(m, TODAY);
    expect(v.groups).toEqual([]);
    expect(v.none).toBe('Every session from the last 60 days already has an entry.');
  });

  it('says how to start when nothing was planned yet', () => {
    expect(sessionsToWrite(model([['2027-01-09', lift('ahead')]]), TODAY).none).toBe('No sessions to write about yet. Plan one, and once its day comes it shows up here.');
  });

  it('shows the day, the time and a ride’s distance, and today’s running workout as in progress', () => {
    const ride = lift('ride', 'Easy spin', { ride: { dist: '12' } as Entry['ride'], time: '~1 hr' });
    const m = model([
      ['2027-01-06', lift('live')],
      ['2026-12-28', ride],
    ]);
    const all = sessionsToWrite(m, TODAY, 'live').groups.flatMap((g) => g.rows);
    expect(all.find((r) => r.id === 'live')).toMatchObject({ status: 'In progress', dayTop: 'WED', dayBottom: '6', meta: '~50 min' });
    expect(all.find((r) => r.id === 'ride')).toMatchObject({ status: 'Missed', dayBottom: 'Dec 28 2026', meta: '12 mi · ~1 hr', ride: true });
  });
});
