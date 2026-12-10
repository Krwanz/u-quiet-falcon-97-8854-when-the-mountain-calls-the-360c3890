// Every tuning number, name and colour for When the Mountain Calls, in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

// The ASCII map: 58 columns by 26 rows, drawn on the left of the screen.
export const MAP = { cols: 58, rows: 26, cellW: 15, cellH: 18, originX: 16, originY: 64 };

// The side panel starts here (the map ends at 16 + 58*15 = 886).
export const PANEL = { x: 908, width: 356 };

export const PLAYER_MAX_HP = 10;

export const REGION_NAMES = [
  'Trailhead',
  'Pinewood',
  'Goat Track',
  'Old Shrine',
  'Icefall',
  'Windy Ledge',
  'Dark Hollow',
  'Storm Shelf',
  'The Summit',
];

export const REGION_BLURBS = [
  'Where the path begins.',
  'Tall pines, soft ground.',
  'Narrow ledges, loose stone.',
  'A shrine older than the road.',
  'Blue ice. Mind your footing.',
  'The wind never stops here.',
  'Light dies in the hollow.',
  'Snow stings like thrown sand.',
  'The top of the world.',
];

// One quest per seed: 0 relic, 1 curse, 2 beast.
export const QUESTS = [
  {
    kind: 0,
    name: 'Recover the Sun Relic',
    short: 'RELIC',
    goal: 'Carry the Sun Relic down to the Trailhead.',
    targetTile: '%',
    targetName: 'the Sun Relic',
    summitTitle: 'THE SUN RELIC',
    summitText: 'A small sun of hammered gold rests in the cairn, warm as a held coal.',
  },
  {
    kind: 1,
    name: 'Break the Curse of the White Peak',
    short: 'CURSE',
    goal: 'Break the curse-stone, then walk down alive.',
    targetTile: '%',
    targetName: 'the curse-stone',
    summitTitle: 'THE CURSE-STONE',
    summitText: 'A black stone hums with old cold. It has kept this mountain cruel for a hundred years.',
  },
  {
    kind: 2,
    name: 'Drive Out the Beast of the Pass',
    short: 'BEAST',
    goal: 'Drive the beast from its lair, then walk down alive.',
    targetTile: '%',
    targetName: 'the beast’s lair',
    summitTitle: 'THE BEAST’S LAIR',
    summitText: 'Something huge breathes in the dark of the lair, and the whole summit smells of it.',
  },
];

// The true clue, found at the shrine in region 4. One line per quest.
export const CLUES = [
  'TRUE CLUE: the relic sleeps in the summit cairn — but the Icefall bars all but the crampon-shod, and the storm above bites the uncloaked.',
  'TRUE CLUE: only the Ember Charm, hidden deep in the pass, can crack the curse-stone — and the Dark Hollow swallows the lanternless.',
  'TRUE CLUE: the beast fears the Iron Horn and the light — sound the horn, or face it with the clue of its blind left side.',
];

export const GEAR = {
  rope: { name: 'Rope', glyph: '*', blurb: 'Climb around trouble.' },
  crampons: { name: 'Crampons', glyph: '*', blurb: 'Grip the ice of regions 5-6.' },
  lantern: { name: 'Lantern', glyph: '*', blurb: 'Light the Dark Hollow (region 7).' },
  cloak: { name: 'Warm Cloak', glyph: '*', blurb: 'Shrug off the storm of regions 8-9.' },
  rations: { name: 'Rations', glyph: '*', blurb: 'Food to trade, or to throw.' },
  charm: { name: 'Ember Charm', glyph: '*', blurb: 'Cracks the curse-stone.' },
  horn: { name: 'Iron Horn', glyph: '*', blurb: 'Drives the beast from its lair.' },
};

// Where each piece of gear waits, by region number (1-9).
export const GEAR_PLACEMENT = [
  { gear: 'rope', region: 2 },
  { gear: 'crampons', region: 3 },
  { gear: 'lantern', region: 5 },
  { gear: 'cloak', region: 6 },
  { gear: 'rations', region: 2 },
  { gear: 'rations', region: 4 },
  { gear: 'rations', region: 8 },
  { gear: 'charm', region: 7 },
  { gear: 'horn', region: 8 },
];

// Creatures that block the pass. `glyph` is the map letter.
export const CREATURES = {
  goat: { name: 'mountain goat', glyph: 'g', hp: 0 },
  wolf: { name: 'grey wolf', glyph: 'w', hp: 0 },
  troll: { name: 'rock troll', glyph: 't', hp: 0 },
  hermit: { name: 'old hermit', glyph: 'h', hp: 0 },
};

export const PALETTE = {
  backdrop: '#0d1117',
  panel: '#151b24',
  panelEdge: '#2a3342',
  text: '#e8e4d8',
  muted: '#8b93a3',
  dim: '#5a6270',
  accent: '#f2c94c',
  player: '#ffd94d',
  wall: '#7d8590',
  floor: '#4a5261',
  scree: '#3a4150',
  pine: '#4f9d69',
  hazard: '#e5534b',
  snow: '#b8c7d9',
  shrine: '#c792ea',
  gear: '#f2c94c',
  target: '#ff9d5c',
  creature: '#ff7b72',
  good: '#7ee787',
  bad: '#ff7b72',
  banner: '#ffd94d',
};

export const FONT = '"IBM Plex Mono", "DejaVu Sans Mono", "Courier New", monospace';

/** The seed the screenshots stage with, so the cover is always the same run. */
export const SHOT_SEED = 20261211;

/** Region index of the Dark Hollow: without a Lantern, sight shrinks to a few tiles. */
export const DARK_REGION = 6;

/** Regions whose ice bites the cramponless, and whose storm bites the uncloaked. */
export const ICE_REGIONS = [4, 5];
export const STORM_REGIONS = [7, 8];
