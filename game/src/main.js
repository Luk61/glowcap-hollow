// Glowcap Hollow — main.js
// One job: boot the game and run the frame loop. The world is built in
// world.js, advanced in sim.js, painted in render.js, and the DOM
// interface lives in hud.js — this file only wires them together.

import { MAP_W, MAP_H, SPEED_HOURS_PER_SEC, seasonOf } from './config.js';
import { createWorld } from './world.js';
import { tick } from './sim.js';
import { drawWorld } from './render.js';
import { createParticles, updateParticles, spawnSpore } from './particles.js';
import { attachInput } from './input.js';
import { createHud } from './hud.js';
import { applyShot } from './shots.js';
import { playHarvest, playAlert, playWin } from './sound.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1);
const shot = params.get('shot');

const world = createWorld(seed);
world.seasonName = seasonOf(world.day);
if (shot) applyShot(world, shot);

const canvas = document.getElementById('map');
canvas.width = MAP_W;
canvas.height = MAP_H;
const ctx = canvas.getContext('2d');
const particles = createParticles(world.rng);

const ui = createHud(world);
const mouse = attachInput(canvas, world, ui);

// For the cover shot, park the placement ghost on the open plot.
if (shot === 'play') {
  mouse.tx = 9;
  mouse.ty = 12;
}

// ---- Frame loop -----------------------------------------------------------
let last = performance.now();
let lastHarvest = 0;
let lastHudSync = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  world.time += dt;
  world.seasonName = seasonOf(world.day);
  if (!world.paused && !world.gameOver) {
    const prevHarvest = world.stats.harvested;
    tick(world, dt * SPEED_HOURS_PER_SEC[world.speed]);
    if (world.stats.harvested > prevHarvest && world.stats.harvested - lastHarvest >= 4) {
      lastHarvest = world.stats.harvested;
      spawnSpore(particles, 540, 320, '#ffd166', 6);
      playHarvest(world);
    }
  }
  if (world.gameOver && !world._overPlayed) {
    world._overPlayed = true;
    if (world.gameOver === 'win') playWin(world);
    else playAlert(world);
    ui.showGameOver();
  }
  updateParticles(particles, dt, world, MAP_W, MAP_H);
  drawWorld(ctx, world, particles, mouse);
  if (now - lastHudSync >= 150) {
    lastHudSync = now;
    ui.syncHud();
  }
  requestAnimationFrame(frame);
}

// Boot: wire the build menu and paint the HUD once, then start the loop.
ui.buildBuildMenu();
ui.syncAll();
requestAnimationFrame(frame);

// Expose for debugging and for the headless play-test.
window.__glowcap = { world, particles };
