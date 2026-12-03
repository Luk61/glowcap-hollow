// Glowcap Hollow — world.js
// One job: the world itself. Creates the valley, its terrain, the Great
// Glowcap at the centre, the founders, and every building or colonist the
// game adds later. No ticking happens here — see sim.js.

import { COLS, ROWS, TILE, FOUNDERS, NEWCOMER_NAMES, NEWCOMER_COLORS, BUILDINGS, OBJECTIVES } from './config.js';
import { makeRng } from './random.js';

export const CENTER = { x: 13, y: 8 }; // the Great Glowcap, 2x2 tiles

export function tileCenter(tx, ty) {
  return { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
}

export function createWorld(seed = 1) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    day: 1,
    hour: 7,
    speed: 1,
    paused: false,
    muted: false,
    resources: { wood: 34, stone: 22, food: 30, meals: 0, glowcap: 12, crystal: 9, gold: 24 },
    morale: 72,
    score: 0,
    tiles: [],
    buildings: [],
    colonists: [],
    particles: [],
    alerts: [],
    log: [],
    objectives: OBJECTIVES.map((o) => ({ ...o, progress: 0, done: false })),
    event: {
      storm: { active: false, dayLeft: 0, frontX: 0, day: 0, warned: false },
      trader: { active: false, dayLeft: 0, day: 0, announced: false },
      coldSnap: { active: false, dayLeft: 0, warned: false },
    },
    stats: { built: 0, harvested: 0, cleared: 0, traded: 0, colonistsJoined: 0 },
    gameOver: null, // 'win' | 'fail' | null
    failReason: '',
    selected: null, // {type:'building'|'colonist', ref}
    placing: null, // building kind being placed, or null
    buildMenuOpen: false,
    newcomerIndex: 0,
    lastTraderDay: -1,
    stormDay: -1,
    time: 0, // accumulated real seconds, drives animation
  };
  generateTerrain(world);
  placeFounders(world);
  return world;
}

function generateTerrain(world) {
  const { rng } = world;
  for (let y = 0; y < ROWS; y++) {
    const row = [];
    for (let x = 0; x < COLS; x++) {
      const tile = { kind: 'grass', shade: rng.next(), decor: null, building: null };
      // A still pond in the north-west corner, small and round.
      if ((x - 3) * (x - 3) + (y - 2) * (y - 2) < 3.2) tile.kind = 'pond';
      // The Great Glowcap clearing: bare pale ground at the centre.
      if (Math.abs(x - CENTER.x) <= 1 && Math.abs(y - CENTER.y) <= 1) tile.kind = 'clearing';
      row.push(tile);
    }
    world.tiles.push(row);
  }
  // Scatter harvestable timber and pale rock, away from the centre.
  let trees = 0;
  while (trees < 26) {
    const x = rng.int(0, COLS - 1);
    const y = rng.int(0, ROWS - 1);
    const t = world.tiles[y][x];
    if (t.kind === 'grass' && !t.building && farFromCenter(x, y, 3)) {
      t.kind = 'tree';
      t.hp = 3;
      trees++;
    }
  }
  let rocks = 0;
  while (rocks < 14) {
    const x = rng.int(0, COLS - 1);
    const y = rng.int(0, ROWS - 1);
    const t = world.tiles[y][x];
    if (t.kind === 'grass' && !t.building && farFromCenter(x, y, 3)) {
      t.kind = 'rock';
      t.hp = 3;
      rocks++;
    }
  }
  // Wild glowcaps and ferns as decoration.
  for (let i = 0; i < 46; i++) {
    const x = rng.int(0, COLS - 1);
    const y = rng.int(0, ROWS - 1);
    const t = world.tiles[y][x];
    if (t.kind === 'grass' && !t.decor) {
      t.decor = rng.chance(0.45) ? 'shroom' : rng.chance(0.5) ? 'fern' : 'pebble';
    }
  }
}

function farFromCenter(x, y, d) {
  return Math.abs(x - CENTER.x) > d || Math.abs(y - CENTER.y) > d;
}

export function tileAt(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return null;
  return world.tiles[ty][tx];
}

export function isFreeTile(world, tx, ty) {
  const t = tileAt(world, tx, ty);
  if (!t) return false;
  if (t.kind !== 'grass') return false;
  if (t.building) return false;
  if (Math.abs(tx - CENTER.x) <= 1 && Math.abs(ty - CENTER.y) <= 1) return false;
  return true;
}

export function placeBuilding(world, kind, tx, ty, opts = {}) {
  const def = BUILDINGS[kind];
  if (!def) return null;
  const tile = tileAt(world, tx, ty);
  if (!tile || tile.building) return null;
  const building = {
    id: world.buildings.length + 1,
    kind,
    name: def.name,
    x: tx,
    y: ty,
    progress: opts.built ? 1 : 0,
    built: !!opts.built,
    blighted: false,
    staff: [],
    work: 0, // 0..1 progress of the current work cycle
    lit: kind === 'lightpost',
    glow: kind === 'lightpost' || kind === 'grove',
  };
  tile.building = building;
  tile.kind = 'grass';
  world.buildings.push(building);
  if (building.built) world.stats.built++;
  return building;
}

export function removeBuilding(world, building) {
  const tile = tileAt(world, building.x, building.y);
  if (tile && tile.building === building) tile.building = null;
  world.buildings = world.buildings.filter((b) => b !== building);
  for (const c of world.colonists) {
    if (c.jobBuilding === building) c.jobBuilding = null;
    if (c.targetBuilding === building) c.targetBuilding = null;
  }
}

export function buildingAt(world, tx, ty) {
  const t = tileAt(world, tx, ty);
  return t ? t.building : null;
}

export function popCap(world) {
  let cap = 6;
  for (const b of world.buildings) {
    if (b.kind === 'house' && b.built) cap += 2;
  }
  return cap;
}

export function addColonist(world, name, color, jobKind) {
  const c = tileCenter(CENTER.x, CENTER.y);
  const colonist = {
    id: world.colonists.length + 1,
    name,
    color,
    x: c.x + world.rng.range(-30, 30),
    y: c.y + world.rng.range(-20, 20),
    tx: c.x,
    ty: c.y,
    state: 'idle', // idle | toWork | working | toCenter | carrying | building | clearing | toTrade
    task: 'Settling in',
    jobBuilding: null,
    targetBuilding: null,
    workTimer: 0,
    carry: null, // {resource, amount}
    speed: 140, // px per game-hour
    health: 100,
    hunger: 0,
    phase: world.rng.next() * Math.PI * 2,
  };
  world.colonists.push(colonist);
  assignJob(world, colonist, jobKind);
  return colonist;
}

function placeFounders(world) {
  for (const f of FOUNDERS) {
    addColonist(world, f.name, f.color, f.job);
  }
}

export function assignJob(world, colonist, jobKind) {
  colonist.jobKind = jobKind;
  if (!jobKind) {
    colonist.jobBuilding = null;
    colonist.task = 'Resting';
    return;
  }
  // Prefer a built building of that kind with a free staff slot.
  const def = BUILDINGS[jobKind];
  const free = world.buildings.filter(
    (b) => b.kind === jobKind && b.built && b.staff.length < (def.staff || 1),
  );
  if (free.length > 0) {
    const b = free[0];
    b.staff.push(colonist);
    colonist.jobBuilding = b;
    colonist.task = `Heading to ${def.short}`;
    colonist.state = 'toWork';
    const p = tileCenter(b.x, b.y);
    colonist.tx = p.x;
    colonist.ty = p.y;
    return;
  }
  // No building yet: wait near the centre until one is built.
  colonist.jobBuilding = null;
  colonist.task = `Waiting for a ${def.short}`;
  colonist.state = 'idle';
}

export function findJoblessBuilding(world, kind) {
  return world.buildings.find((b) => b.kind === kind && b.built);
}

// Move a colonist to a new job: leave the old work site, then take the
// first free slot at a building of the new kind.
export function setColonistJob(world, colonist, jobKind) {
  if (colonist.jobBuilding) {
    colonist.jobBuilding.staff = colonist.jobBuilding.staff.filter((c) => c !== colonist);
    colonist.jobBuilding = null;
  }
  colonist.state = 'idle';
  colonist.workTimer = 0;
  assignJob(world, colonist, jobKind);
}

export function addAlert(world, text, kind = 'info') {
  world.alerts.unshift({ text, kind, day: world.day, hour: Math.floor(world.hour) });
  if (world.alerts.length > 6) world.alerts.pop();
}

export function addLog(world, text) {
  world.log.unshift(`Day ${world.day} — ${text}`);
  if (world.log.length > 8) world.log.pop();
}
