import type { DiaryEntry, Entry, Exercise, Model } from '@/frontend/data/plannerData';
import { backupJson, doneSessions, exportName, workoutsCsv, type ExportInput } from './exportData';

// docs/specs/profile-and-settings.md rule 11, Your data: a Spreadsheet (one row per set of every workout done) and a
// Backup (everything, done or planned), named like "moonshot-workouts-2026-12-10.csv".

const ex = (name: string, sets = '3 × 8', weight = '40 lb'): Exercise => ({ name, sets, weight, rest: '60 sec', i: '', areas: [] });
const entry = (id: string, name: string, extra: Partial<Entry> = {}) => ({ id, name, exKey: name, ...extra }) as Entry;

function input(over: Partial<ExportInput> = {}): ExportInput {
  const lists: Record<string, Exercise[]> = {
    Legs: [ex('Squat'), ex('Lunge · Left', '2 × 10', '20 lb'), ex('Plank', '2 × 45 sec', 'body')],
  };
  const model = {
    entries: [
      { m: 11, d: 1, iso: '2026-12-01', av: entry('a', 'Legs') },
      { m: 11, d: 3, iso: '2026-12-03', av: entry('b', 'Evening ride', { ride: { dist: '10', hrs: '', mins: '', elev: '', zone: '' } }) },
      { m: 11, d: 5, iso: '2026-12-05', av: entry('c', 'Legs') },
      { m: 11, d: 20, iso: '2026-12-20', av: entry('d', 'Legs') },
    ],
    workouts: [],
    EX: {},
    programs: [],
    programRuns: [],
    library: [],
    found: [],
    charms: [],
    profile: null,
  } as unknown as Model;
  const diary: Record<string, DiaryEntry> = { a: { m: 11, d: 1, mood: 'Happy', rpe: 3, note: 'Felt "strong", legs ok', workout: 'Legs' } };
  return {
    model,
    todayIso: '2026-12-11',
    exercisesOf: (av) => lists[av.exKey] || [],
    done: { a: ['Squat', 'Plank'] },
    setLog: { a: { Squat: [{ w: 45, r: 8 }, { w: 45, r: 6 }] } },
    diary,
    isDone: (av) => av.id === 'a' || av.id === 'b',
    minutesOf: (av) => (av.id === 'a' ? 50 : av.id === 'b' ? 40 : 0),
    distanceOf: () => '10.2',
    nameOf: (n) => n,
    effortWords: ['Easy', 'Steady', 'Solid', 'Hard', 'All out'],
    bests: { Squat: 45 },
    ...over,
  };
}

describe('doneSessions', () => {
  it('lists the sessions done or started, up to today, newest first', () => {
    expect(doneSessions(input()).map((s) => s.av.id)).toEqual(['b', 'a']);
  });

  it('counts a session with only a tick as started', () => {
    expect(doneSessions(input({ done: { c: ['Squat'] } })).map((s) => s.av.id)).toEqual(['c', 'b', 'a']);
  });
});

describe('workoutsCsv', () => {
  const lines = () => workoutsCsv(input()).replace(/^﻿/, '').trim().split('\r\n');

  it('starts with a byte-order mark and the header', () => {
    const csv = workoutsCsv(input());
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(lines()[0]).toBe('Date,Workout,Exercise,Side,Set,Weight (lb),Reps,Seconds,From,Minutes,Distance (mi),Effort,Mood,Notes');
  });

  it('has a row per set logged, marked Logged', () => {
    const squat = lines().filter((l) => l.includes(',Squat,'));
    expect(squat).toEqual([
      '2026-12-01,Legs,Squat,,1,45,8,,Logged,50,,Solid,Happy,"Felt ""strong"", legs ok"',
      '2026-12-01,Legs,Squat,,2,45,6,,Logged,50,,Solid,Happy,"Felt ""strong"", legs ok"',
    ]);
  });

  it('has the planned sets of an exercise ticked without logging, marked Planned, with seconds for a hold', () => {
    const plank = lines().filter((l) => l.includes(',Plank,'));
    expect(plank).toHaveLength(2);
    expect(plank[0]).toMatch(/^2026-12-01,Legs,Plank,,1,,,45,Planned,50,/);
  });

  it('leaves out exercises not done', () => {
    expect(lines().some((l) => l.includes('Lunge'))).toBe(false);
  });

  it('gives a ride one row, with its distance', () => {
    expect(lines().find((l) => l.includes('Evening ride'))).toBe('2026-12-03,Evening ride,,,,,,,Logged,40,10.2,,,');
  });

  it('splits the side into its own column', () => {
    const csv = workoutsCsv(input({ done: { a: ['Lunge · Left'] }, setLog: {} }));
    expect(csv).toContain('2026-12-01,Legs,Lunge,Left,1,20,10,,Planned');
  });

  it('keeps a cell starting with = + - or @ as text, not a formula', () => {
    const csv = workoutsCsv(input({ nameOf: (n) => (n === 'Legs' ? '=HYPERLINK("x")' : n) }));
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
  });
});

describe('backupJson', () => {
  const data = () => JSON.parse(backupJson(input(), new Date('2026-12-11T10:00:00Z')));

  it('says what it is', () => {
    const d = data();
    expect(d.app).toBe('Moonshot');
    expect(d.version).toBe(1);
    expect(d.exportedAt).toBe('2026-12-11T10:00:00.000Z');
    expect(d.units).toEqual({ weight: 'lb', distance: 'mi' });
  });

  it('has every session, done, not done or planned', () => {
    expect(data().sessions.map((s: { id: string; status: string }) => [s.id, s.status])).toEqual([
      ['a', 'done'],
      ['b', 'done'],
      ['c', 'not done'],
      ['d', 'planned'],
    ]);
  });

  it("keeps each session's exercises, ticks, sets and Chronicle entry", () => {
    const a = data().sessions[0];
    expect(a.kind).toBe('lifting');
    expect(a.exercises[0]).toEqual({ name: 'Squat', planned: { sets: '3 × 8', weight: '40 lb', rest: '60 sec' }, done: true, sets: [{ w: 45, r: 8 }, { w: 45, r: 6 }] });
    expect(a.chronicle).toEqual({ mood: 'Happy', effort: 3, note: 'Felt "strong", legs ok' });
    expect(data().sessions[1].kind).toBe('ride');
  });

  it('lists personal bests', () => {
    expect(data().personalBests).toEqual([{ exercise: 'Squat', pounds: 45 }]);
  });
});

describe('exportName', () => {
  it('names the files by the day', () => {
    expect(exportName('workouts', '2026-12-10')).toBe('moonshot-workouts-2026-12-10.csv');
    expect(exportName('backup', '2026-12-10')).toBe('moonshot-backup-2026-12-10.json');
  });
});
