// Glowcap Hollow — config.js
// One job: every tunable number, building definition, name and palette
// in one place, so balancing never means hunting through the sim.

export const TILE = 40;
export const COLS = 27;
export const ROWS = 16;
export const MAP_W = COLS * TILE; // 1080
export const MAP_H = ROWS * TILE; // 640

export const DAYS_PER_SEASON = 10;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const GOAL_DAY = 40; // survive 4 seasons to win
export const HOURS_PER_DAY = 24;

// Game speed: game-hours advanced per real second at each speed step.
export const SPEED_HOURS_PER_SEC = [0, 0.9, 2.2, 4.5];

export const SEASON_COLORS = {
  Spring: { grass: '#2a6355', grass2: '#306d5d', tint: 'rgba(120,220,170,0.05)' },
  Summer: { grass: '#346b41', grass2: '#3b7748', tint: 'rgba(255,230,120,0.04)' },
  Autumn: { grass: '#615c36', grass2: '#6b653d', tint: 'rgba(255,170,80,0.06)' },
  Winter: { grass: '#54626f', grass2: '#5d6d7b', tint: 'rgba(200,225,255,0.10)' },
};

export const PALETTE = {
  glowCyan: '#4de8d2',
  glowMagenta: '#e86fd8',
  lantern: '#ffc46b',
  wood: '#b07a3e',
  stone: '#9aa3ad',
  food: '#8fce5a',
  crystal: '#7fd4ff',
  gold: '#f2c14e',
  ink: '#0d1b26',
  panel: 'rgba(13, 27, 38, 0.88)',
  panelEdge: '#2c4a5e',
};

// Buildings: kind -> definition. cost is paid in resources, yield is the
// resource a staffed building produces per game-day, staff is how many
// colonists the building can employ at once.
export const BUILDINGS = {
  house: {
    name: 'Mushroom House', short: 'House', cost: { wood: 10, stone: 5 },
    desc: 'Home for 2 colonists. Warm in winter.',
    upkeep: 'Upkeep: 2 Wood each winter night',
    pop: 2, color: '#e8a34c', roof: '#c96f3a',
  },
  hut: {
    name: 'Woodcutter Hut', short: 'Woodcutter', cost: { wood: 8 },
    desc: 'Cuts valley timber into Wood.',
    upkeep: 'Needs 1 worker',
    yield: { wood: 6 }, staff: 1, color: '#b07a3e',
  },
  quarry: {
    name: 'Stone Quarry', short: 'Quarry', cost: { wood: 8, stone: 6 },
    desc: 'Breaks pale rock into Stone.',
    upkeep: 'Needs 1 worker',
    yield: { stone: 5 }, staff: 1, color: '#9aa3ad',
  },
  farm: {
    name: 'Fern Farm', short: 'Farm', cost: { wood: 6 },
    desc: 'Grows Food. Dormant in Winter.',
    upkeep: 'Needs 1 worker · no yield in Winter',
    yield: { food: 6 }, staff: 1, color: '#8fce5a',
  },
  grove: {
    name: 'Glowcap Grove', short: 'Grove', cost: { wood: 4 },
    desc: 'Tends glowcaps for Glowcap spores.',
    upkeep: 'Needs 1 worker',
    yield: { glowcap: 5 }, staff: 1, color: '#4de8d2',
  },
  mine: {
    name: 'Crystal Mine', short: 'Mine', cost: { wood: 10, stone: 8 },
    desc: 'Digs Crystal from the dark edge.',
    upkeep: 'Needs 1 worker · dark at night',
    yield: { crystal: 3 }, staff: 1, color: '#7fd4ff',
  },
  kitchen: {
    name: 'Ember Kitchen', short: 'Kitchen', cost: { wood: 8, stone: 6 },
    desc: 'Cooks 2 Food + 1 Wood into 2 Meals. Meals feed better.',
    upkeep: 'Eats 2 Food + 1 Wood a day',
    yield: { meals: 2 }, eats: { food: 2, wood: 1 }, staff: 1, color: '#e86f6f',
  },
  lightpost: {
    name: 'Light Post', short: 'Light Post', cost: { wood: 3, crystal: 2 },
    desc: 'Burns 1 Crystal a night. Holds back the dark.',
    upkeep: 'Burns 1 Crystal every night',
    staff: 0, color: '#ffc46b',
  },
};

export const BUILD_ORDER = ['house', 'hut', 'quarry', 'farm', 'grove', 'mine', 'kitchen', 'lightpost'];

// The six founders. Each has a colour, a starting job and a one-line
// personality the colonist panel can show.
export const FOUNDERS = [
  { name: 'Mira', color: '#ff8fa3', job: 'hut', quirk: 'Sings to the timber.' },
  { name: 'Bram', color: '#8fb8ff', job: 'quarry', quirk: 'Counts every stone twice.' },
  { name: 'Sef', color: '#ffd166', job: 'farm', quirk: 'Talks to the ferns.' },
  { name: 'Liora', color: '#c9a7ff', job: 'grove', quirk: 'Reads spores like weather.' },
  { name: 'Tam', color: '#7be0a3', job: 'mine', quirk: 'Afraid of the dark. Mines anyway.' },
  { name: 'Odo', color: '#ffab6e', job: 'kitchen', quirk: 'Burns the first batch daily.' },
];

export const NEWCOMER_NAMES = ['Pip', 'Nessa', 'Oren', 'Wren', 'Kip', 'Sable', 'Fern', 'Ash'];
export const NEWCOMER_COLORS = ['#9df2c8', '#f2a0d8', '#a0c8f2', '#f2d38a', '#d8b4fe', '#8ad8f2', '#f2b8a0', '#b8f28a'];

// Daily upkeep, in resources per colonist / per building.
export const UPKEEP = {
  foodPerColonistPerDay: 1,
  woodPerHousePerWinterNight: 2,
  crystalPerLightPostPerNight: 1,
};

// Light: the mycelium network. A lit tile keeps colonists' morale up at
// night; the dark drains it. Light posts and the Great Glowcap shine.
export const LIGHT = {
  glowcapRadius: 5.2, // tiles around the Great Glowcap, always lit
  lightPostRadius: 2.6,
  nightMoraleDrainPerHour: 0.9,
  litMoraleGainPerHour: 0.25,
};

// Events.
export const EVENTS = {
  stormEarliestDay: 12,
  stormLatestDay: 19,
  stormLengthDays: 2,
  traderDays: [15, 30],
  coldSnapDay: 33,
  coldSnapLengthDays: 3,
};

export const OBJECTIVES = [
  { id: 'house8', text: 'House 8 colonists', target: 8, kind: 'pop' },
  { id: 'food100', text: 'Stockpile 100 Food before Winter', target: 100, kind: 'food' },
  { id: 'survive', text: 'Survive to Day 40', target: 40, kind: 'day' },
];

export function seasonOf(day) {
  return SEASONS[Math.min(3, Math.floor((day - 1) / DAYS_PER_SEASON))];
}

export function isWinter(day) {
  return seasonOf(day) === 'Winter';
}

export function isNight(hour) {
  return hour < 6 || hour >= 19;
}
