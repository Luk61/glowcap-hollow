// Glowcap Hollow — input.js
// One job: turn mouse and keyboard into game actions. Clicks select
// colonists and buildings, place new buildings from the build menu, and
// clear blight. Keys run the clock: Space pauses, 1/2/3 set speed,
// B opens the build menu, Esc closes it.

import { TILE } from './config.js';
import { buildingAt, isFreeTile, placeBuilding, popCap, addAlert, addLog } from './world.js';
import { BUILDINGS } from './config.js';
import { sendToBuilding, orderColonist } from './colonists.js';
import { playBuild, playError, playClick } from './sound.js';

export function attachInput(canvas, world, ui) {
  const mouse = { tx: null, ty: null, x: 0, y: 0 };

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    mouse.tx = Math.floor(mouse.x / TILE);
    mouse.ty = Math.floor(mouse.y / TILE);
  });

  canvas.addEventListener('mouseleave', () => {
    mouse.tx = null;
    mouse.ty = null;
  });

  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) * (canvas.width / r.width);
    const y = (e.clientY - r.top) * (canvas.height / r.height);
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    handleMapClick(world, ui, tx, ty, x, y);
  });

  document.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const k = e.key.toLowerCase();
    if (k === ' ') {
      e.preventDefault();
      world.paused = !world.paused;
      ui.syncHud();
    } else if (k === '1' || k === '2' || k === '3') {
      world.speed = Number(k);
      world.paused = false;
      ui.syncHud();
    } else if (k === 'b') {
      world.buildMenuOpen = !world.buildMenuOpen;
      world.placing = null;
      ui.syncBuildMenu();
    } else if (k === 'escape') {
      world.placing = null;
      world.buildMenuOpen = false;
      world.selected = null;
      ui.syncBuildMenu();
      ui.syncSelection();
    } else if (k === 'm') {
      world.muted = !world.muted;
      ui.syncHud();
    }
  });

  return mouse;
}

export function handleMapClick(world, ui, tx, ty, px, py) {
  // Placing a building: the click is a build order.
  if (world.placing) {
    tryPlace(world, ui, world.placing, tx, ty);
    return;
  }
  // Click a colonist first (they are small; generous radius).
  let best = null;
  let bestD = 26;
  for (const c of world.colonists) {
    const d = Math.hypot(c.x - px, c.y - py);
    if (d < bestD) {
      best = c;
      bestD = d;
    }
  }
  if (best) {
    world.selected = { type: 'colonist', ref: best };
    playClick(world);
    ui.syncSelection();
    return;
  }
  const b = buildingAt(world, tx, ty);
  if (b) {
    world.selected = { type: 'building', ref: b };
    playClick(world);
    ui.syncSelection();
    return;
  }
  // A selected colonist, clicked on open ground: that is a direct order.
  if (world.selected && world.selected.type === 'colonist' && world.selected.ref) {
    const c = world.selected.ref;
    if (c.health > 0) {
      orderColonist(world, c, tx, ty);
      addLog(world, `${c.name} ordered to (${tx}, ${ty})`);
      playClick(world);
      ui.syncSelection();
      return;
    }
  }
  world.selected = null;
  ui.syncSelection();
}

function tryPlace(world, ui, kind, tx, ty) {
  const def = BUILDINGS[kind];
  const cost = def.cost || {};
  if (!isFreeTile(world, tx, ty)) {
    addAlert(world, 'Nothing can grow there — pick an open grass plot.', 'warn');
    playError(world);
    return;
  }
  for (const [res, amount] of Object.entries(cost)) {
    if ((world.resources[res] || 0) < amount) {
      addAlert(world, `Not enough ${res} for a ${def.name}.`, 'warn');
      playError(world);
      return;
    }
  }
  for (const [res, amount] of Object.entries(cost)) {
    world.resources[res] -= amount;
  }
  const b = placeBuilding(world, kind, tx, ty);
  if (!b) {
    playError(world);
    return;
  }
  addAlert(world, `${def.name} rising at (${tx}, ${ty}) — a builder is on the way.`, 'good');
  addLog(world, `started ${def.name}`);
  playBuild(world);
  world.placing = null;
  ui.syncBuildMenu();
  ui.syncHud();
}

export function clearBlight(world, ui, building) {
  if (!building.blighted) return;
  // Any healthy colonist can be pulled off their job to clear blight —
  // idle hands first, then the nearest worker. They go back to work after.
  const free = world.colonists.find(
    (c) => c.health > 0 && (c.state === 'idle' || c.state === 'wander'),
  ) || world.colonists.find(
    (c) => c.health > 0 && c.state !== 'building' && c.state !== 'clearing',
  );
  if (!free) {
    addAlert(world, 'No free colonist to clear the blight right now.', 'warn');
    return;
  }
  sendToBuilding(world, free, building, 'clearing');
  free.workTimer = 3;
  addAlert(world, `${free.name} is off to clear the blight.`, 'good');
  ui.syncSelection();
}
