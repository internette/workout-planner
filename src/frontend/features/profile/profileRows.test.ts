// Profile's row lines, against docs/specs/profile-and-settings.md rules 2–4.
import { achievementsMeta, bossesMeta, moonwalkRows, programMeta, programsMeta, questsMeta, rankLine } from './profileRows';

describe('rankLine (rule 2)', () => {
  it('adds where the next boss is', () => {
    expect(rankLine('18% to Dawn guardian', { fighting: false, name: 'Rank 10 · Dawn guardian', away: '1 rank away' })).toBe(
      '18% to Dawn guardian · next boss 1 rank away',
    );
  });
  it('names the boss being fought', () => {
    expect(rankLine('40% to Dawn guardian', { fighting: true, name: 'The Storm Wyrm', away: '' })).toBe('40% to Dawn guardian · fighting the Storm Wyrm now');
  });
  it('drops a closing full stop before adding', () => {
    expect(rankLine('New rank: Starlit apprentice. On to Dawn guardian.', { fighting: false, name: 'x', away: '2 ranks away' })).toBe(
      'New rank: Starlit apprentice. On to Dawn guardian · next boss 2 ranks away',
    );
  });
  it('adds nothing once every boss is beaten', () => {
    expect(rankLine('5% to Moon empress', null)).toBe('5% to Moon empress');
  });
  it('adds nothing when the line already names the boss to beat', () => {
    expect(rankLine('Beat Hollow Moon to reach Dawn guardian', { fighting: true, name: 'Hollow Moon', away: '' })).toBe('Beat Hollow Moon to reach Dawn guardian');
  });
});

describe('questsMeta (rule 3)', () => {
  it('gives this week, then all time', () => {
    expect(questsMeta({ weekLabel: '1 of 4 cleared', weekHas: true, allTimeLabel: '12 of 15', allTimeHas: true })).toBe('1 of 4 cleared · 12 of 15 all time');
  });
  it('says none this week when the week has no quests', () => {
    expect(questsMeta({ weekLabel: '0 of 0 cleared', weekHas: false, allTimeLabel: '12 of 15', allTimeHas: true })).toBe('None this week · 12 of 15 all time');
  });
  it('leaves out all time before the first quest', () => {
    expect(questsMeta({ weekLabel: '0 of 0 cleared', weekHas: false, allTimeLabel: '0 of 0', allTimeHas: false })).toBe('None this week');
  });
});

describe('programMeta (rule 3)', () => {
  it('gives where you are and what is next', () => {
    expect(programMeta('Week 4 of 4', 'Pull Day, Fri 26')).toBe('Week 4 of 4 · next: Pull Day, Fri 26');
  });
  it('starts with a capital', () => {
    expect(programMeta('week 4 of 4', 'Pull Day, Fri 26')).toBe('Week 4 of 4 · next: Pull Day, Fri 26');
  });
  it('gives only where you are with nothing left', () => {
    expect(programMeta('Week 4 of 4', '')).toBe('Week 4 of 4');
  });
});

describe('Collections lines (rule 4)', () => {
  it('Bosses: how many beaten, and the fight going on', () => {
    expect(bossesMeta('0 of 40 beaten', null)).toBe('0 of 40 beaten');
    expect(bossesMeta('2 of 40 beaten', 'The Storm Wyrm')).toBe('2 of 40 beaten · fighting the Storm Wyrm');
  });
  it('Achievements: how many, then the latest and when', () => {
    expect(achievementsMeta('188 of 2,000', { name: 'Big month 12', when: 'yesterday' })).toBe('188 of 2,000 · Big month 12, yesterday');
    expect(achievementsMeta('0 of 2,000', null)).toBe('0 of 2,000');
    expect(achievementsMeta('188 of 2,000', { name: 'Big month 12', when: 'Yesterday' })).toBe('188 of 2,000 · Big month 12, yesterday');
    expect(achievementsMeta('188 of 2,000', { name: 'Big month 12', when: 'Dec 20' })).toBe('188 of 2,000 · Big month 12, Dec 20');
  });
  it('All your programs: "1 running" while one is, else how many', () => {
    expect(programsMeta(3, true)).toBe('1 running');
    expect(programsMeta(1, false)).toBe('1 program');
    expect(programsMeta(3, false)).toBe('3 programs');
  });
});

describe('moonwalkRows (rule 4)', () => {
  it('is one Moonwalk row while nothing is found and no charm held', () => {
    expect(moonwalkRows({ found: 0, total: 324, held: 0, recipes: '0 of 20 recipes', charmsReady: true })).toEqual([
      { key: 'moonwalk', title: 'Moonwalk', meta: 'Starbook 0 of 324 · 0 charms' },
    ]);
  });
  it('leaves charms out of it before charms are set up', () => {
    expect(moonwalkRows({ found: 0, total: 324, held: 0, recipes: '', charmsReady: false })[0].meta).toBe('Starbook 0 of 324');
  });
  it('splits into Starbook and My charms after the first Find', () => {
    expect(moonwalkRows({ found: 12, total: 324, held: 3, recipes: '4 of 20 recipes', charmsReady: true })).toEqual([
      { key: 'starbook', title: 'Starbook', meta: '12 of 324 found' },
      { key: 'charms', title: 'My charms', meta: '3 held · 4 of 20 recipes' },
    ]);
  });
  it('shows only the Starbook when charms are not set up', () => {
    expect(moonwalkRows({ found: 5, total: 324, held: 0, recipes: '', charmsReady: false }).map((r) => r.key)).toEqual(['starbook']);
  });
});
