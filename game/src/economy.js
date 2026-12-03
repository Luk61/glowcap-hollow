// Glowcap Hollow — economy.js
// One job: the colony's ledger. Production at staffed buildings, the
// daily feeding, winter heating, the nightly crystal burn for light,
// and trading with the wandering trader.

import { BUILDINGS, UPKEEP, isWinter } from './config.js';
import { addAlert, addLog } from './world.js';

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Each staffed, built building accrues its yield into a pending pile; a
// colonist's work shift carries the pile home (see colonists.js).
export function produce(world, h) {
  for (const b of world.buildings) {
    if (!b.built) continue;
    const def = BUILDINGS[b.kind];
    if (!def.yield) continue;
    // Production runs while a healthy worker is assigned to the building —
    // the crop grows while the farmer carries the last load home, so a
    // long walk never starves the colony on its own.
    const working = b.staff.filter((c) => c.jobBuilding === b && c.health > 0).length;
    if (working === 0) continue;
    const rate = b.blighted ? 0.5 : 1;
    // The kitchen eats its inputs as it cooks.
    if (b.kind === 'kitchen') {
      const eatFood = Math.min(world.resources.food, (def.eats.food * h) / 24);
      const eatWood = Math.min(world.resources.wood, (def.eats.wood * h) / 24);
      if (eatFood <= 0 || eatWood <= 0) continue;
      world.resources.food -= eatFood;
      world.resources.wood -= eatWood;
      b.pending = (b.pending || 0) + (def.yield.meals * h) / 24;
      continue;
    }
    if (b.kind === 'farm' && isWinter(world.day)) continue; // dormant in winter
    const key = Object.keys(def.yield)[0];
    b.pending = (b.pending || 0) + ((def.yield[key] * rate * h) / 24) * working;
  }
}

// Dawn: every colonist eats. Meals first (they lift morale), then raw
// food. Anyone unfed loses health and the colony's morale dips.
export function feedColonists(world) {
  const n = world.colonists.length;
  let mealsEaten = 0;
  let foodEaten = 0;
  for (let i = 0; i < n; i++) {
    if (world.resources.meals >= 1) {
      world.resources.meals -= 1;
      mealsEaten++;
    } else if (world.resources.food >= 1) {
      world.resources.food -= 1;
      foodEaten++;
    }
  }
  const fed = mealsEaten + foodEaten;
  world.morale = clamp(world.morale + mealsEaten * 1.5 - (n - fed) * 4, 0, 100);
  for (const c of world.colonists) {
    if (fed < n) {
      c.health = clamp(c.health - 8, 0, 100);
      c.hunger = clamp(c.hunger + 30, 0, 100);
    } else {
      c.health = clamp(c.health + 2, 0, 100);
      c.hunger = clamp(c.hunger - 40, 0, 100);
    }
  }
  if (fed < n) {
    addAlert(world, `Hungry night: ${n - fed} colonist${n - fed > 1 ? 's' : ''} went without food!`, 'bad');
    addLog(world, `food ran short — ${n - fed} unfed`);
  }
  if (world.resources.food < 10 && world.day < 40) {
    addAlert(world, 'Food stock is low — plant more Fern Farms.', 'warn');
  }
}

// Winter dawn: every house burns wood for heat. A cold snap doubles it.
export function heatHomes(world) {
  const houses = world.buildings.filter((b) => b.kind === 'house' && b.built).length;
  if (houses === 0) return;
  let need = houses * UPKEEP.woodPerHousePerWinterNight;
  if (world.event.coldSnap.active) need *= 2;
  if (world.resources.wood >= need) {
    world.resources.wood -= need;
  } else {
    const short = need - world.resources.wood;
    world.resources.wood = 0;
    for (const c of world.colonists) c.health = clamp(c.health - 5, 0, 100);
    world.morale = clamp(world.morale - 5, 0, 100);
    addAlert(world, `Freezing night: short ${Math.ceil(short)} Wood for heating!`, 'bad');
  }
}

// Dusk: every lit Light Post burns one Crystal for the night. A post with
// no Crystal to burn goes dark — and the dark drains morale.
export function lightTheNight(world) {
  for (const b of world.buildings) {
    if (b.kind !== 'lightpost' || !b.built) continue;
    if (world.resources.crystal >= UPKEEP.crystalPerLightPostPerNight) {
      world.resources.crystal -= UPKEEP.crystalPerLightPostPerNight;
      b.lit = true;
    } else {
      b.lit = false;
      addAlert(world, 'A Light Post went dark — no Crystal to burn.', 'warn');
    }
  }
}

// The wandering trader's three deals. Gold's only sink is the trader, so
// every Gold piece is a choice between food now and crystal for light.
export function trade(world, kind) {
  const r = world.resources;
  const t = world.event.trader;
  if (!t.active) return 'The trader has gone.';
  if (kind === 'buyFood' && r.gold >= 10) {
    r.gold -= 10;
    r.food += 20;
    world.stats.traded++;
    return 'Bought 20 Food for 10 Gold.';
  }
  if (kind === 'sellGlowcap' && r.glowcap >= 10) {
    r.glowcap -= 10;
    r.gold += 15;
    world.stats.traded++;
    return 'Sold 10 Glowcap for 15 Gold.';
  }
  if (kind === 'buyCrystal' && r.gold >= 12) {
    r.gold -= 12;
    r.crystal += 5;
    world.stats.traded++;
    return 'Bought 5 Crystal for 12 Gold.';
  }
  return 'Not enough to trade.';
}

// How many nights the colony's Crystal keeps every Light Post lit.
export function lightReserveNights(world) {
  const posts = world.buildings.filter((b) => b.kind === 'lightpost' && b.built).length;
  if (posts === 0) return 0;
  return Math.floor(world.resources.crystal / posts);
}
