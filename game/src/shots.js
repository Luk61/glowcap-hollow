// Glowcap Hollow — shots.js
// One job: staged states for screenshots. ?shot=play|night|storm|winter
// &seed=1 jumps the game to a fixed, developed colony so each screenshot
// shows the game at its best — the same code path as real play, with the
// same buildings, colonists and economy, only arranged in advance.

import { tileCenter, placeBuilding, addAlert, addColonist } from './world.js';
import { BUILDINGS } from './config.js';

const LAYOUT = [
  ['house', 11, 6], ['house', 15, 6], ['house', 11, 10], ['house', 15, 10],
  ['hut', 6, 5], ['quarry', 6, 11],
  ['farm', 18, 4], ['farm', 20, 4],
  ['grove', 19, 7], ['grove', 8, 7],
  ['mine', 20, 13],
  ['kitchen', 16, 11],
  ['lightpost', 12, 6], ['lightpost', 14, 10],
];

// Put a colonist to work at a building of their job kind, preferring one
// with a free staff slot so two workers never crowd one building.
function staffAt(world, name, kind, state = 'working') {
  const c = world.colonists.find((x) => x.name === name);
  const def = BUILDINGS[kind];
  const b =
    world.buildings.find((x) => x.kind === kind && x.built && x.staff.length < (def.staff || 1)) ||
    world.buildings.find((x) => x.kind === kind && x.built);
  if (!c || !b) return null;
  const p = tileCenter(b.x, b.y);
  c.x = p.x + 6;
  c.y = p.y + 8;
  c.jobBuilding = b;
  if (!b.staff.includes(c)) b.staff.push(c);
  c.state = state;
  c.workTimer = 1.4;
  c.task = state === 'working' ? `Working at ${BUILDINGS[kind].short}` : c.task;
  b.work = 0.45;
  return c;
}

function buildColony(world, opts = {}) {
  for (const [kind, x, y] of LAYOUT) {
    placeBuilding(world, kind, x, y, { built: true });
  }
  // Two newcomers so the settlement reads as growing.
  addColonist(world, 'Pip', '#9df2c8', 'farm');
  addColonist(world, 'Nessa', '#f2a0d8', 'grove');
  staffAt(world, 'Mira', 'hut');
  staffAt(world, 'Bram', 'quarry');
  staffAt(world, 'Sef', 'farm');
  staffAt(world, 'Liora', 'grove');
  staffAt(world, 'Tam', 'mine');
  staffAt(world, 'Odo', 'kitchen');
  staffAt(world, 'Pip', 'farm');
  staffAt(world, 'Nessa', 'grove');
  if (opts.construction) {
    const site = placeBuilding(world, 'house', 9, 10, { built: false });
    if (site) {
      site.progress = 0.45;
      const builder = world.colonists.find((c) => c.name === 'Nessa');
      if (builder) {
        const p = tileCenter(9, 10);
        builder.x = p.x + 10;
        builder.y = p.y + 12;
        builder.state = 'building';
        builder.targetBuilding = site;
        builder.task = 'Building House';
        builder.jobBuilding = null;
        site.staff = [];
      }
    }
  }
  if (opts.carrier) {
    const carrier = world.colonists.find((c) => c.name === 'Tam');
    if (carrier) {
      carrier.carry = { resource: 'crystal', amount: 3 };
      carrier.state = 'toCenter';
      const p = tileCenter(13, 8);
      carrier.x = p.x + 120;
      carrier.y = p.y + 40;
      carrier.tx = p.x;
      carrier.ty = p.y;
      carrier.task = 'Carrying 3 crystal';
    }
  }
}

export function applyShot(world, name) {
  switch (name) {
    case 'night':
      return shotNight(world);
    case 'storm':
      return shotStorm(world);
    case 'winter':
      return shotWinter(world);
    case 'play':
    default:
      return shotPlay(world);
  }
}

// Objectives are normally advanced by the sim; staged shots are paused,
// so set their progress (and the score) from the staged state directly.
function syncObjectives(world) {
  for (const o of world.objectives) {
    if (o.kind === 'pop') o.progress = world.colonists.length;
    if (o.kind === 'food') o.progress = Math.floor(world.resources.food);
    if (o.kind === 'day') o.progress = world.day;
    if (o.progress >= o.target) o.done = true;
  }
  world.score =
    world.colonists.length * 100 +
    world.day * 10 +
    Math.floor(Object.values(world.resources).reduce((a, b) => a + b, 0) / 2) +
    world.stats.built * 25 +
    world.objectives.filter((o) => o.done).length * 150;
}

function shotPlay(world) {
  buildColony(world, { construction: true, carrier: true });
  // Keep the placement ghost's tile open grass.
  const ghost = world.tiles[12][9];
  ghost.kind = 'grass';
  ghost.building = null;
  ghost.decor = null;
  world.day = 8;
  world.hour = 9;
  world.resources = { wood: 48, stone: 30, food: 86, meals: 6, glowcap: 22, crystal: 14, gold: 30 };
  world.morale = 78;
  world.buildMenuOpen = true;
  world.placing = 'house';
  syncObjectives(world);
  // Nessa is selected, ordered to the construction site: the cover shows
  // a colonist going where she was told, and the sidebar shows her.
  const nessa = world.colonists.find((c) => c.name === 'Nessa');
  if (nessa) {
    world.selected = { type: 'colonist', ref: nessa };
    const flag = tileCenter(9, 10);
    world.orderFlag = { x: flag.x, y: flag.y, name: 'Nessa' };
  }
  world.paused = true;
  addAlert(world, 'House 8 colonists — done! The Hollow grows.', 'good');
}

function shotNight(world) {
  buildColony(world, { carrier: true });
  world.day = 12;
  world.hour = 22;
  world.resources = { wood: 40, stone: 26, food: 70, meals: 4, glowcap: 18, crystal: 12, gold: 26 };
  world.morale = 64;
  // One colonist waits at the dark edge by the mine.
  const tam = world.colonists.find((c) => c.name === 'Tam');
  if (tam) {
    const p = tileCenter(20, 13);
    tam.x = p.x + 30;
    tam.y = p.y + 6;
    tam.state = 'idle';
    tam.task = 'Waiting for light';
    tam.carry = null;
  }
  world.buildMenuOpen = false;
  syncObjectives(world);
  world.paused = true;
  addAlert(world, 'Night falls — the mycelium glows. Light reserve: 2 nights.', 'warn');
}

function shotStorm(world) {
  buildColony(world, {});
  world.day = 18;
  world.hour = 14;
  world.resources = { wood: 52, stone: 34, food: 92, meals: 8, glowcap: 26, crystal: 16, gold: 34 };
  world.morale = 70;
  const s = world.event.storm;
  s.active = true;
  s.dayLeft = 1.4;
  s.frontX = 520;
  const grove = world.buildings.find((b) => b.kind === 'grove' && b.x === 8);
  if (grove) {
    grove.blighted = true;
    world.selected = { type: 'building', ref: grove };
    const liora = world.colonists.find((c) => c.name === 'Liora');
    if (liora) {
      const p = tileCenter(8, 7);
      liora.x = p.x + 8;
      liora.y = p.y + 10;
      liora.state = 'clearing';
      liora.targetBuilding = grove;
      liora.workTimer = 2;
      liora.task = 'Clearing blight';
    }
  }
  world.buildMenuOpen = false;
  syncObjectives(world);
  world.paused = true;
  addAlert(world, 'Spore storm! Blight spreading — harvest now for reduced yield.', 'bad');
}

function shotWinter(world) {
  buildColony(world, { carrier: true });
  world.day = 32;
  world.hour = 11;
  world.resources = { wood: 9, stone: 28, food: 64, meals: 10, glowcap: 14, crystal: 10, gold: 30 };
  world.morale = 58;
  world.event.coldSnap.warned = true;
  const kitchen = world.buildings.find((b) => b.kind === 'kitchen');
  if (kitchen) world.selected = { type: 'building', ref: kitchen };
  const odo = world.colonists.find((c) => c.name === 'Odo');
  if (odo) {
    const p = tileCenter(16, 11);
    odo.x = p.x + 4;
    odo.y = p.y + 10;
    odo.state = 'working';
    odo.task = 'Cooking meals';
  }
  world.buildMenuOpen = false;
  syncObjectives(world);
  world.paused = true;
  addAlert(world, 'Cold snap tonight — heating burns double Wood. Wood: 9!', 'warn');
}
