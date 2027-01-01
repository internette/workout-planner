import { chronicleList, scopeDates } from './list';
import type { DiaryEntry, Entry, Model } from '../types';

// docs/specs/chronicle.md, rules 10–11: the list newest first under its months, and Show entries from.

const TODAY = '2027-01-06'; // a Wednesday
const entry = (m: number, d: number, over: Partial<DiaryEntry> = {}): DiaryEntry => ({ m, d, mood: 'Happy', rpe: 3, note: 'Felt strong', workout: 'Pull day', ...over });
const model = (DIARY: Record<string, DiaryEntry>, avs: Partial<Entry>[] = []) =>
  ({ DIARY, entries: avs.map((av) => ({ m: 0, d: 1, iso: '', av: av as Entry })) }) as unknown as Pick<Model, 'DIARY' | 'entries'>;

describe('the Chronicle list (rule 10)', () => {
  it('lists entries newest first under their months, with the kind and day above the session', () => {
    const v = chronicleList(model({ a: entry(0, 4), b: entry(0, 5, { workout: 'Hip opener' }), c: entry(-1, 28) }, [{ id: 'b', stretch: true, name: 'Hip opener' }]), 'all', '', '', TODAY);
    expect(v.months.map((g) => [g.label, g.note])).toEqual([['January', '2 entries'], ['December 2026', '1 entry']]);
    expect(v.months[0].rows.map((r) => r.eyebrow)).toEqual(['Stretching · Tue, Jan 5', 'Mon, Jan 4']);
    expect(v.months[1].rows[0].eyebrow).toBe('Mon, Dec 28 2026');
    expect(v.count).toBe('3 entries');
  });

  it('keeps an effort-only entry, with no mood', () => {
    const v = chronicleList(model({ a: entry(0, 4, { mood: null, rpe: 4 }) }), 'all', '', '', TODAY);
    expect(v.months[0].rows[0]).toMatchObject({ mood: null, rpe: 4 });
    expect(v.months[0].rows[0].aria).toBe('Mon, Jan 4: Pull day, No mood, effort 4 of 5');
  });

  it('says so when nothing is written yet', () => {
    const v = chronicleList(model({}), 'all', '', '', TODAY);
    expect(v.blank).toBe(true);
  });
});

describe('Show entries from (rule 11)', () => {
  it('covers this week, the last 30 days, or a range', () => {
    expect(scopeDates('week', TODAY)).toEqual({ from: '2027-01-03', to: '2027-01-09' });
    expect(scopeDates('month', TODAY)).toEqual({ from: '2026-12-08', to: TODAY });
    expect(scopeDates('range', TODAY, '2026-12-20', '')).toEqual({ from: '2026-12-20', to: TODAY });
    expect(scopeDates('all', TODAY)).toEqual({ from: '', to: '' });
  });

  it('with a filter on, says how many are showing, and what is empty', () => {
    const m = model({ a: entry(0, 4), c: entry(-1, 1) });
    const { from, to } = scopeDates('week', TODAY);
    const v = chronicleList(m, 'week', from, to, TODAY);
    expect([v.count, v.results]).toEqual(['1 of 2 entries', '1 entry shown.']);
    const none = chronicleList(model({ c: entry(-1, 1) }), 'week', from, to, TODAY);
    expect(none.empty).toBe('Nothing written this week yet.');
  });
});
