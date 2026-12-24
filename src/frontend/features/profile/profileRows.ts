// The lines on Profile's rows (docs/specs/profile-and-settings.md, rules 2–4). Pure, so they're tested on their own.
import { plural } from '@/frontend/shared/helpers';

/** The header card's line: how far to the next rank, then where the next boss is or which one is being fought. */
export function rankLine(rankProgress: string, boss: { fighting: boolean; name: string; away: string } | null): string {
  if (!boss || rankProgress.startsWith('Beat ')) return rankProgress;
  const base = rankProgress.replace(/\.$/, '');
  return base + (boss.fighting ? ' · fighting ' + boss.name.replace(/^The /, 'the ') + ' now' : ' · next boss ' + boss.away);
}

/** The Quests row: this week's quests, then all time once there's been one. */
export function questsMeta(x: { weekLabel: string; weekHas: boolean; allTimeLabel: string; allTimeHas: boolean }): string {
  const week = x.weekHas ? x.weekLabel : 'None this week';
  return x.allTimeHas ? week + ' · ' + x.allTimeLabel + ' all time' : week;
}

/** The program row's line: where you are in the program, and the next workout in it. */
export function programMeta(place: string, next: string): string {
  // The place starts the line, so it starts with a capital ("Week 4 of 4").
  const at = place.charAt(0).toUpperCase() + place.slice(1);
  return next ? at + ' · next: ' + next : at;
}

/** The Bosses row: how many are beaten, and the fight going on. */
export function bossesMeta(beaten: string, fighting: string | null): string {
  return fighting ? beaten + ' · fighting ' + fighting.replace(/^The /, 'the ') : beaten;
}

/** The Achievements row: how many, then the latest and when. */
export function achievementsMeta(count: string, latest: { name: string; when: string } | null): string {
  // "Today" and "Yesterday" sit mid-line here, so they're lower case.
  const when = /^(Today|Yesterday)$/.test(latest?.when ?? '') ? latest!.when.toLowerCase() : latest?.when;
  return latest ? count + ' · ' + latest.name + ', ' + when : count;
}

/** The All your programs row: how many, or "1 running" while one is. */
export function programsMeta(count: number, running: boolean): string {
  return running ? '1 running' : plural(count, 'program');
}

export type MoonwalkRow = { key: 'moonwalk' | 'starbook' | 'charms'; title: string; meta: string };

/** Moonwalk's rows: one while nothing is found and no charm held, then the Starbook and My charms. */
export function moonwalkRows(x: { found: number; total: number; held: number; recipes: string; charmsReady: boolean }): MoonwalkRow[] {
  const charms = plural(x.held, 'charm');
  if (!x.found && !x.held)
    return [{ key: 'moonwalk', title: 'Moonwalk', meta: 'Starbook ' + x.found + ' of ' + x.total + (x.charmsReady ? ' · ' + charms : '') }];
  const rows: MoonwalkRow[] = [{ key: 'starbook', title: 'Starbook', meta: x.found + ' of ' + x.total + ' found' }];
  if (x.charmsReady) rows.push({ key: 'charms', title: 'My charms', meta: x.held + ' held · ' + x.recipes });
  return rows;
}
