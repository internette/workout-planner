// Moonshot's fixed words and numbers: month and day names, how long a workout runs by default, the quests, the
// workout icons' names, and the rank ladder with the XP each rank is reached at. Plain data, shared by every app.

export const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
export const MON3 = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
// How long a workout is when nothing says otherwise.
export const LIFT_MINUTES = 50;
export const RIDE_MINUTES = 45;
export const DOW1 = ['S','M','T','W','T','F','S'];
export const DOW3 = ['SUN','MON','TUE','WED','THU','FRI','SAT'];
export const DOWFULL = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
// The body regions, and what an exercise can need.
export { EQUIPMENT, EQUIPMENT_GROUPS, TARGET_AREAS } from './equipmentList';

export const QUESTS = [
  { title:'Hold the barrier', note:'Hold your ground to the very end. Nothing gets past you.',
    done:'The barrier held. Nothing got through.' },
  { title:'Drive back the shadow', note:'Each push drives it further out of the city.',
    done:'The shadow is out of the city.' },
  { title:'Reach the next gate', note:'It only opens for someone who finishes what they started.',
    done:'You reached the gate. The way is open.' },
  { title:'Answer the call', note:'Someone out there is counting on you showing up.',
    done:'You answered. They\'re safe because you showed up.' },
  { title:'Restore the broken sigil', note:'Everything you finish sets a shard back in place. See it through.',
    done:'Another piece of the sigil is whole again.' },
  { title:'Escort the light home', note:'It\'s a long road. Stay with it to the end and the light gets home.',
    done:'The light made it home.' },
  { title:'Break the illusion', note:'The hardest part is the one telling you it\'s impossible.',
    done:'The illusion broke. It was never impossible.' },
  { title:'Wake the sleeping ally', note:'They\'re listening for you. Don\'t stop halfway.',
    done:'Your ally is awake and back at your side.' },
  { title:'Climb toward the palace', note:'One finished session, one more floor behind you.',
    done:'Another floor cleared. The palace is closer.' },
  { title:'Seal the rift', note:'Close it the only way it closes: finish everything on the plan.',
    done:'The rift is sealed.' },
];
// What the icon and color choices are called, for screen readers.
export const ICON_COLOR_NAMES = ['Pink', 'Periwinkle', 'Teal', 'Slate', 'Peach'];
export const ICON_NAMES: Record<string, string> = {
  h: 'Dumbbell',
  v: 'Upright dumbbell',
  d: 'Small dumbbell',
  bike: 'Bike',
  flower: 'Lotus flower',
  lunge: 'Lunge',
  run: 'Runner',
};
// The XP each rank after the first is reached at, the last being the top rank's own bar. Each step costs a fixed share
// more than the one before (exponential): the first 300 XP (about three sessions), each next one RANK_GROWTH times
// the last through the first nineteen steps (up to 46,400 XP, where the old twenty-rank ladder topped out), then
// RANK_GROWTH_LATE times the last, so the 180 ranks above keep getting steeper without running off to the trillions.
// Rounded to 50.
export const RANK_GROWTH = 1.2;
export const RANK_GROWTH_LATE = 1.01;
const RANK_STEP = (k: number) => (k < 19 ? 300 * RANK_GROWTH ** k : 300 * RANK_GROWTH ** 18 * RANK_GROWTH_LATE ** (k - 18));
// Above Celestial champion, 180 more ranks before Eternal sovereign, in tiers of five that share a title. The tiers walk
// every brand color in turn (pink, periwinkle, teal, peach, gold, then slate), six times round. Each name's first word is
// what the rank before it calls it in "On to …".
const RANK_TIER_COLORS: RankColor[] = ['accent', 'periwinkle', 'teal', 'peach', 'gold', 'slate'];
const RANK_TIER_TITLES = [
  'herald', 'sentinel', 'vanguard', 'ranger', 'oracle', 'mystic',
  'conjurer', 'luminary', 'templar', 'oathkeeper', 'paladin', 'crusader',
  'seer', 'marshal', 'sage', 'arbiter', 'magus', 'archon',
  'seraph', 'lancer', 'valkyrie', 'hierophant', 'archmage', 'elder',
  'virtuoso', 'exemplar', 'avatar', 'hero', 'legend', 'regent',
  'monarch', 'titan', 'ascendant', 'demigod', 'immortal', 'sovereign',
];
const RANK_TIER_NAMES = [
  'Crescent', 'Dewdrop', 'Petal', 'Ribbon', 'Lantern',
  'Moonbeam', 'Bluebell', 'Glimmer', 'Wishing', 'Nightjar',
  'Seafoam', 'Riverglass', 'Frostfern', 'Mistral', 'Brightwater',
  'Sunpetal', 'Coral', 'Apricot', 'Hearthglow', 'Kindled',
  'Goldleaf', 'Honeycomb', 'Marigold', 'Gilded', 'Sunspire',
  'Duskwind', 'Ironbloom', 'Stoneheart', 'Moonstone', 'Ashen',
  'Blossom', 'Cherrybrook', 'Rosewind', 'Heartsong', 'Peony',
  'Skyward', 'Lavender', 'Nightingale', 'Starwell', 'Bluemoon',
  'Tidewater', 'Lagoon', 'Glacier', 'Seaglass', 'Pearlshell',
  'Sunset', 'Flamelily', 'Rosegold', 'Duskfire', 'Bonfire',
  'Sunburst', 'Goldcrest', 'Saffron', 'Lionheart', 'Crowned',
  'Granite', 'Thunder', 'Cloudpiercer', 'Obsidian', 'Ravenwing',
  'Camellia', 'Sweetbriar', 'Lovebird', 'Rosethorn', 'Wildrose',
  'Starfall', 'Moonwell', 'Dreamweave', 'Skylark', 'Nightsong',
  'Coralreef', 'Wavecrest', 'Rainfall', 'Moonpool', 'Icebound',
  'Embertide', 'Amberfall', 'Sunkissed', 'Firefly', 'Hearthstone',
  'Sunfire', 'Goldenhour', 'Brightcrown', 'Honeylight', 'Dawnfire',
  'Stormcloud', 'Ironclad', 'Shadowmere', 'Flint', 'Galeforce',
  'Rosefall', 'Cherryfire', 'Heartlight', 'Rosemoon', 'Petalstorm',
  'Lunaris', 'Moonrise', 'Starlight', 'Nebula', 'Dreamshore',
  'Abyssal', 'Riptide', 'Frostfire', 'Tidebound', 'Maelstrom',
  'Sunflare', 'Kindlewing', 'Apricity', 'Phoenix', 'Wildfire',
  'Solaris', 'Goldenstar', 'Sunforged', 'Gildwing', 'Lionsmane',
  'Thundercrown', 'Stormforged', 'Silverstorm', 'Steelheart', 'Moonshadow',
  'Roseheart', 'Starblossom', 'Lovesong', 'Heartflame', 'Rosecrown',
  'Moonsong', 'Stardust', 'Skyforged', 'Constellation', 'Moonveil',
  'Starsea', 'Oceanheart', 'Glacial', 'Tidecrown', 'Deepwater',
  'Sunrise', 'Embercrown', 'Flameheart', 'Sunwake', 'Dawnstar',
  'Goldenheart', 'Sunlit', 'Starforged', 'Goldwing', 'Sunshard',
  'Tempest', 'Stormbringer', 'Cragborn', 'Nightfall', 'Ironstar',
  'Lovelight', 'Rosestar', 'Heartbound', 'Sakura', 'Rosedawn',
  'Starcrown', 'Moonheart', 'Starhaven', 'Starward', 'Nightcrown',
  'Tidesong', 'Seaborn', 'Aquamarine', 'Wavebreaker', 'Oceancrown',
  'Sunsoul', 'Firecrown', 'Brightflame', 'Sunheart', 'Phoenixfire',
  'Goldsoul', 'Suncrown', 'Starcrest', 'Aureate', 'Sunthrone',
  'Moonlord', 'Stormcrown', 'Evernight', 'Everlight', 'Ageless',
].map((word, i) => word + ' ' + RANK_TIER_TITLES[Math.floor(i / 5)]);
/** A rank's color: one of the brand colors (their tint, deep shade and own color draw its badge and gem), or the gem
 * gradient for the top rank. Each app turns it into its own look. */
export type RankColor = 'accent' | 'periwinkle' | 'teal' | 'peach' | 'gold' | 'slate' | 'gem';
export type RankStep = { name: string; next: string; color: RankColor };
/** The rank ladder, first rank first: each rank's name, what it calls the next one in "On to …", and its color. */
export const RANK_LADDER: RankStep[] = [
  { name: 'First spark', next: 'Novice', color: 'accent' },
  { name: 'Novice guardian', next: 'Moonlit', color: 'accent' },
  { name: 'Moonlit apprentice', next: 'Starlit', color: 'accent' },
  { name: 'Starlit apprentice', next: 'Dawn', color: 'accent' },
  { name: 'Dawn guardian', next: 'Twilight', color: 'accent' },
  { name: 'Twilight guardian', next: 'Prism', color: 'periwinkle' },
  { name: 'Prism adept', next: 'Tidecaller', color: 'periwinkle' },
  { name: 'Tidecaller adept', next: 'Emberwing', color: 'periwinkle' },
  { name: 'Emberwing adept', next: 'Stormveil', color: 'periwinkle' },
  { name: 'Stormveil knight', next: 'Auroral', color: 'periwinkle' },
  { name: 'Auroral knight', next: 'Solstice', color: 'teal' },
  { name: 'Solstice knight', next: 'Mirrorheart', color: 'teal' },
  { name: 'Mirrorheart warden', next: 'Nightbloom', color: 'teal' },
  { name: 'Nightbloom warden', next: 'Cometfall', color: 'teal' },
  { name: 'Cometfall warden', next: 'Eclipse', color: 'teal' },
  { name: 'Eclipse paragon', next: 'Halcyon', color: 'slate' },
  { name: 'Halcyon paragon', next: 'Radiant', color: 'slate' },
  { name: 'Radiant paragon', next: 'Celestial', color: 'slate' },
  { name: 'Celestial champion', next: 'Crescent', color: 'slate' },
  ...RANK_TIER_NAMES.map((name, i) => ({
    name,
    next: (RANK_TIER_NAMES[i + 1] ?? 'Eternal').split(' ')[0],
    color: RANK_TIER_COLORS[Math.floor(i / 5) % RANK_TIER_COLORS.length],
  })),
  { name: 'Eternal sovereign', next: 'the next season', color: 'gem' },
];
export const RANK_XP = RANK_LADDER.map((_, i) =>
  Math.round(Array.from({ length: i + 1 }, (_, k) => RANK_STEP(k)).reduce((a, b) => a + b, 0) / 50) * 50,
);

/** Every workout icon's key, in the order they're offered. */
export const ICON_KEYS = Object.keys(ICON_NAMES);
