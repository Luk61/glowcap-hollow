// Glowcap Hollow — sim.js
// One job: the clock. Advances hours and days, calls the economy, the
// colonists and the events in the right order, tracks morale and light,
// and decides when the colony wins or fails. The details live in
// economy.js, colonists.js and events.js.

import { TILE, GOAL_DAY, LIGHT, isNight, isWinter } from './config.js';
import { CENTER, tileCenter } from './world.js';
import { produce, feedColonists, heatHomes, lightTheNight, clamp } from './economy.js';
import { updateColonists } from './colonists.js';
import { updateStorm, scheduleEvents, maybeNewcomer } from './events.js';

export function tick(world, dtHours) {
  if (world.gameOver) return;
  world.time += dtHours;
  let hoursLeft = dtHours;
  while (hoursLeft > 0) {
    const step = Math.min(hoursLeft, 1);
    advanceHour(world, step);
    hoursLeft -= step;
  }
  updateObjectives(world);
  checkEndings(world);
}

function advanceHour(world, h) {
  const prevHour = world.hour;
  world.hour += h;
  if (world.hour >= 24) {
    world.hour -= 24;
    world.day += 1;
    onNewDay(world);
  }
  // Dusk: light posts burn crystal for the night.
  if (prevHour < 19 && world.hour >= 19) {
    lightTheNight(world);
  }
  produce(world, h);
  updateColonists(world, h);
  updateMorale(world, h);
  updateStorm(world, h);
}

function onNewDay(world) {
  feedColonists(world);
  if (isWinter(world.day)) heatHomes(world);
  // Starvation watch: three dawns in a row with no food at all ends it.
  if (world.resources.food <= 0 && world.resources.meals <= 0 && world.day > 5) {
    world.starveDays = (world.starveDays || 0) + 1;
  } else {
    world.starveDays = 0;
  }
  scheduleEvents(world);
  maybeNewcomer(world);
  if (world.day === GOAL_DAY) {
    world.alerts.unshift({ text: 'Last day of the fourth season — hold the Hollow!', kind: 'good', day: world.day, hour: 0 });
  }
}

// Night splits the valley into lit ground and hungry dark. Colonists in
// the dark lose morale; colonists in the light gain a little back.
function updateMorale(world, h) {
  if (!isNight(world.hour)) {
    world.morale = clamp(world.morale + LIGHT.litMoraleGainPerHour * h, 0, 100);
    return;
  }
  let lit = 0;
  let dark = 0;
  for (const c of world.colonists) {
    if (isLit(world, c.x, c.y)) lit++;
    else dark++;
  }
  world.morale = clamp(
    world.morale + (lit * LIGHT.litMoraleGainPerHour - dark * LIGHT.nightMoraleDrainPerHour) * h,
    0,
    100,
  );
}

// Lit by the Great Glowcap's own shine or by a burning Light Post.
export function isLit(world, px, py) {
  const cx = CENTER.x * TILE + TILE;
  const cy = CENTER.y * TILE + TILE;
  if (Math.hypot(px - cx, py - cy) <= LIGHT.glowcapRadius * TILE) return true;
  for (const b of world.buildings) {
    if (b.kind !== 'lightpost' || !b.built || !b.lit) continue;
    const p = tileCenter(b.x, b.y);
    if (Math.hypot(px - p.x, py - p.y) <= LIGHT.lightPostRadius * TILE) return true;
  }
  return false;
}

function updateObjectives(world) {
  for (const o of world.objectives) {
    if (o.done) continue;
    if (o.kind === 'pop') o.progress = world.colonists.length;
    if (o.kind === 'food') o.progress = Math.max(o.progress, Math.floor(world.resources.food));
    if (o.kind === 'day') o.progress = world.day;
    if (o.progress >= o.target) {
      o.done = true;
      world.alerts.unshift({ text: `Objective complete: ${o.text}!`, kind: 'good', day: world.day, hour: Math.floor(world.hour) });
    }
  }
  world.score =
    world.colonists.length * 100 +
    world.day * 10 +
    Math.floor(Object.values(world.resources).reduce((a, b) => a + b, 0) / 2) +
    world.stats.built * 25 +
    world.objectives.filter((o) => o.done).length * 150;
}

function checkEndings(world) {
  if (world.gameOver) return;
  const alive = world.colonists.filter((c) => c.health > 0).length;
  if (alive === 0) {
    world.gameOver = 'fail';
    world.failReason = 'Every colonist collapsed. The Hollow went dark.';
    return;
  }
  if (world.day >= GOAL_DAY && world.hour >= 23) {
    world.gameOver = 'win';
    return;
  }
  if ((world.starveDays || 0) > 3) {
    world.gameOver = 'fail';
    world.failReason = 'The Hollow starved — three days with no food at all.';
  }
}
