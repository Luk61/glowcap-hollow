// Glowcap Hollow — colonists.js
// One job: the settlers themselves. Walk to work, work a shift, carry
// the yield home, raise buildings, clear blight, and answer a direct
// order from the player to go somewhere.

import { TILE, BUILDINGS } from './config.js';
import { CENTER, tileCenter, addAlert, addLog } from './world.js';
import { clamp } from './economy.js';

const WORK_CYCLE_HOURS = 2.5; // one shift at a work site
const BUILD_HOURS = 6; // game-hours to raise a building
const CLEAR_HOURS = 3; // game-hours to clear blight
const CARRY_MAX = 4;

export function updateColonists(world, h) {
  for (const c of world.colonists) {
    if (c.health <= 0) continue; // collapsed: lies still until fed
    switch (c.state) {
      case 'idle': {
        // A worker with a job goes straight back to it; only the jobless
        // drift around the Glowcap.
        if (c.jobBuilding) {
          c.state = 'toWork';
          const p = tileCenter(c.jobBuilding.x, c.jobBuilding.y);
          c.tx = p.x;
          c.ty = p.y;
          c.task = `Heading to ${BUILDINGS[c.jobBuilding.kind].short}`;
          break;
        }
        c.workTimer -= h;
        if (c.workTimer <= 0) {
          // Drift to a nearby spot so the settlement never looks frozen.
          const cx = CENTER.x * TILE + TILE;
          const cy = CENTER.y * TILE + TILE;
          c.tx = cx + world.rng.range(-140, 140);
          c.ty = cy + world.rng.range(-110, 110);
          c.state = 'wander';
          c.workTimer = world.rng.range(2, 5);
        }
        break;
      }
      case 'wander': {
        if (moveToward(world, c, h)) {
          c.state = 'idle';
          c.workTimer = world.rng.range(1, 4);
        }
        break;
      }
      case 'toWork': {
        if (moveToward(world, c, h)) {
          c.state = 'working';
          c.workTimer = WORK_CYCLE_HOURS;
          c.task = `Working at ${BUILDINGS[c.jobBuilding.kind].short}`;
        }
        break;
      }
      case 'working': {
        c.workTimer -= h;
        const b = c.jobBuilding;
        if (b) b.work = Math.min(1, (b.work || 0) + h / WORK_CYCLE_HOURS);
        if (c.workTimer <= 0) {
          if (b && (b.pending || 0) >= 1) {
            const take = Math.min(Math.floor(b.pending), CARRY_MAX);
            b.pending -= take;
            const key = b.kind === 'kitchen' ? 'meals' : Object.keys(BUILDINGS[b.kind].yield)[0];
            c.carry = { resource: key, amount: take };
            c.task = `Carrying ${take} ${key}`;
            c.state = 'toCenter';
            const p = tileCenter(CENTER.x, CENTER.y);
            c.tx = p.x + world.rng.range(-24, 24);
            c.ty = p.y + world.rng.range(-16, 16);
          } else {
            c.workTimer = WORK_CYCLE_HOURS; // keep working, nothing to carry yet
          }
        }
        break;
      }
      case 'toCenter': {
        if (moveToward(world, c, h)) {
          if (c.carry) {
            world.resources[c.carry.resource] =
              (world.resources[c.carry.resource] || 0) + c.carry.amount;
            world.stats.harvested += c.carry.amount;
            c.carry = null;
          }
          if (c.jobBuilding) {
            c.state = 'toWork';
            const p = tileCenter(c.jobBuilding.x, c.jobBuilding.y);
            c.tx = p.x;
            c.ty = p.y;
            c.task = `Heading to ${BUILDINGS[c.jobBuilding.kind].short}`;
          } else {
            c.state = 'idle';
            c.task = 'Resting';
          }
        }
        break;
      }
      case 'building': {
        if (moveToward(world, c, h)) {
          const b = c.targetBuilding;
          if (!b || b.built) {
            c.state = 'idle';
            c.targetBuilding = null;
            break;
          }
          b.progress = Math.min(1, (b.progress || 0) + h / BUILD_HOURS);
          c.task = `Building ${BUILDINGS[b.kind].short}`;
          if (b.progress >= 1) {
            b.built = true;
            world.stats.built++;
            addAlert(world, `${b.name} finished!`, 'good');
            addLog(world, `${b.name} completed`);
            // The builder returns to their own job; idle hands take new jobs.
            c.targetBuilding = null;
            c.state = 'idle';
            c.task = 'Resting';
            reassignWaitingColonists(world);
          }
        }
        break;
      }
      case 'clearing': {
        if (moveToward(world, c, h)) {
          const b = c.targetBuilding;
          if (!b || !b.blighted) {
            c.state = 'idle';
            c.targetBuilding = null;
            break;
          }
          c.workTimer -= h;
          c.task = 'Clearing blight';
          if (c.workTimer <= 0) {
            b.blighted = false;
            world.stats.cleared++;
            addAlert(world, `Blight cleared from ${b.name}.`, 'good');
            c.targetBuilding = null;
            c.state = 'idle';
            c.task = 'Resting';
          }
        }
        break;
      }
      case 'toTrade': {
        if (moveToward(world, c, h)) {
          c.state = 'idle';
          c.task = 'Trading';
        }
        break;
      }
      case 'toOrder': {
        // A direct order from the player: walk there, then go back to work.
        if (moveToward(world, c, h)) {
          world.orderFlag = null;
          if (c.jobBuilding) {
            c.state = 'toWork';
            const p = tileCenter(c.jobBuilding.x, c.jobBuilding.y);
            c.tx = p.x;
            c.ty = p.y;
            c.task = `Heading to ${BUILDINGS[c.jobBuilding.kind].short}`;
          } else {
            c.state = 'idle';
            c.task = 'Waiting for orders';
            c.workTimer = 3;
          }
        }
        break;
      }
      default:
        c.state = 'idle';
    }
  }
  // Anyone without a work site who is idle becomes a builder if there is
  // an unfinished building, or a clearer if blight waits.
  for (const c of world.colonists) {
    if (c.health <= 0) continue;
    if (c.state !== 'idle' && c.state !== 'wander') continue;
    if (!c.jobBuilding) {
      const unfinished = world.buildings.find((b) => !b.built);
      if (unfinished) {
        sendToBuilding(world, c, unfinished, 'building');
        continue;
      }
      const blighted = world.buildings.find((b) => b.blighted);
      if (blighted) {
        sendToBuilding(world, c, blighted, 'clearing');
        c.workTimer = CLEAR_HOURS;
        continue;
      }
    }
  }
}

// Send a colonist to a building for a job ('building' or 'clearing').
export function sendToBuilding(world, colonist, building, state) {
  colonist.targetBuilding = building;
  colonist.state = state;
  const p = tileCenter(building.x, building.y);
  colonist.tx = p.x;
  colonist.ty = p.y;
  colonist.task = state === 'building'
    ? `Building ${BUILDINGS[building.kind].short}`
    : 'Clearing blight';
}

// Order a selected colonist to walk to a map tile. The flag on the map
// shows where they were sent; afterwards they return to their job.
export function orderColonist(world, colonist, tx, ty) {
  const p = tileCenter(tx, ty);
  colonist.tx = p.x;
  colonist.ty = p.y;
  colonist.state = 'toOrder';
  colonist.task = 'Going where told';
  world.orderFlag = { x: p.x, y: p.y, name: colonist.name };
}

// Walk toward (tx, ty) at the colonist's speed; low morale drags feet.
// Returns true on arrival.
export function moveToward(world, c, h) {
  const speed = c.speed * (world.morale < 25 ? 0.55 : 1);
  const dx = c.tx - c.x;
  const dy = c.ty - c.y;
  const dist = Math.hypot(dx, dy);
  const step = speed * h;
  if (dist <= Math.max(step, 2)) {
    c.x = c.tx;
    c.y = c.ty;
    return true;
  }
  c.x += (dx / dist) * step;
  c.y += (dy / dist) * step;
  return false;
}

// Hands without a work site take the first free slot at a building of
// their job kind, once one is built.
export function reassignWaitingColonists(world) {
  for (const c of world.colonists) {
    if (c.jobBuilding || !c.jobKind) continue;
    if (c.state === 'building' || c.state === 'clearing') continue;
    const def = BUILDINGS[c.jobKind];
    const free = world.buildings.filter(
      (b) => b.kind === c.jobKind && b.built && b.staff.length < (def.staff || 1),
    );
    if (free.length > 0) {
      const b = free[0];
      b.staff.push(c);
      c.jobBuilding = b;
      c.state = 'toWork';
      const p = tileCenter(b.x, b.y);
      c.tx = p.x;
      c.ty = p.y;
      c.task = `Heading to ${def.short}`;
    }
  }
}
