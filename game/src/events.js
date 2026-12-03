// Glowcap Hollow — events.js
// One job: the things that happen to the colony. The spore storm that
// blights groves and farms, the wandering trader, the winter cold snap,
// and the newcomers who walk in when there is room for them.

import { COLS, TILE, BUILDINGS, EVENTS, NEWCOMER_NAMES, NEWCOMER_COLORS } from './config.js';
import { CENTER, tileCenter, popCap, addAlert, addLog, addColonist } from './world.js';

// The magenta front sweeps west to east, blighting groves and farms it
// passes. Blight halves yield until a colonist clears it.
export function updateStorm(world, h) {
  const s = world.event.storm;
  if (!s.active) return;
  s.frontX += (COLS * TILE * h) / (EVENTS.stormLengthDays * 24);
  for (const b of world.buildings) {
    if (b.built && (b.kind === 'grove' || b.kind === 'farm') && !b.blighted) {
      const p = tileCenter(b.x, b.y);
      if (p.x < s.frontX && world.rng.chance(h * 0.25)) {
        b.blighted = true;
        addAlert(world, `Spore storm blighted the ${b.name}! Clear it before harvest.`, 'bad');
      }
    }
  }
  s.dayLeft -= h / 24;
  if (s.dayLeft <= 0) {
    s.active = false;
    addAlert(world, 'The spore storm has passed.', 'good');
    addLog(world, 'spore storm ended');
  }
}

// Dawn scheduling: warnings go out a day before the storm and the cold
// snap, so a failure is always one the player could see coming.
export function scheduleEvents(world) {
  // One-time picks, rolled on day 1.
  if (world.stormDay === -1) {
    world.stormDay = world.rng.int(EVENTS.stormEarliestDay, EVENTS.stormLatestDay);
  }
  const s = world.event.storm;
  if (!s.active && !s.warned && world.day === world.stormDay - 1) {
    s.warned = true;
    addAlert(world, 'Spore storm coming tomorrow — harvest your groves now!', 'warn');
  }
  if (!s.active && world.day === world.stormDay) {
    s.active = true;
    s.dayLeft = EVENTS.stormLengthDays;
    s.frontX = 0;
    addAlert(world, 'A magenta spore storm rolls into the valley!', 'bad');
    addLog(world, 'spore storm arrived');
  }
  // Wandering trader.
  const t = world.event.trader;
  if (EVENTS.traderDays.includes(world.day) && world.lastTraderDay !== world.day) {
    world.lastTraderDay = world.day;
    t.active = true;
    t.dayLeft = 1;
    t.announced = false;
    addAlert(world, 'A wandering trader has set up by the Great Glowcap!', 'good');
    addLog(world, 'trader arrived');
    const trader = world.colonists[0];
    if (trader) {
      trader.state = 'toTrade';
      const p = tileCenter(CENTER.x + 2, CENTER.y);
      trader.tx = p.x;
      trader.ty = p.y;
    }
  } else if (t.active) {
    t.dayLeft -= 1;
    if (t.dayLeft <= 0) t.active = false;
  }
  // Cold snap: the last trial of winter.
  const cs = world.event.coldSnap;
  if (!cs.warned && world.day === EVENTS.coldSnapDay - 1) {
    cs.warned = true;
    addAlert(world, 'Cold snap tomorrow night — heating will burn double Wood!', 'warn');
  }
  if (!cs.active && world.day === EVENTS.coldSnapDay) {
    cs.active = true;
    cs.dayLeft = EVENTS.coldSnapLengthDays;
    addAlert(world, 'Cold snap! The valley freezes — keep the fires fed.', 'bad');
  } else if (cs.active) {
    cs.dayLeft -= 1;
    if (cs.dayLeft <= 0) cs.active = false;
  }
}

// Every fifth dawn, a newcomer walks in — if a house has room for them.
export function maybeNewcomer(world) {
  if (world.day % 5 !== 1 || world.day <= 1) return;
  if (world.colonists.length >= popCap(world)) return;
  if (world.newcomerIndex >= NEWCOMER_NAMES.length) return;
  const name = NEWCOMER_NAMES[world.newcomerIndex];
  const color = NEWCOMER_COLORS[world.newcomerIndex];
  world.newcomerIndex++;
  // Newcomers take the job the colony needs most: a built building with a
  // free staff slot. Only when every building is staffed do they cycle.
  const needy = ['hut', 'quarry', 'farm', 'grove', 'mine', 'kitchen'].filter((kind) =>
    world.buildings.some((b) => b.kind === kind && b.built && b.staff.length < (BUILDINGS[kind].staff || 1)),
  );
  const jobs = ['hut', 'quarry', 'farm', 'grove', 'mine', 'kitchen'];
  const job = needy.length > 0
    ? needy[world.rng.int(0, needy.length - 1)]
    : jobs[world.colonists.length % jobs.length];
  addColonist(world, name, color, job);
  world.stats.colonistsJoined++;
  addAlert(world, `${name} joined the Hollow as a ${BUILDINGS[job].short.toLowerCase()}!`, 'good');
  addLog(world, `${name} arrived`);
}
