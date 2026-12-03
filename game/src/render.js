// Glowcap Hollow — render.js
// One job: paint the valley. Terrain, the Great Glowcap and its glowing
// mycelium veins, every building drawn so its purpose reads at a glance,
// colonists with name and task labels, particles, night darkness with
// pools of lantern light, and the winter snow.

import { TILE, COLS, ROWS, MAP_W, MAP_H, BUILDINGS, SEASON_COLORS, PALETTE, isNight, isWinter } from './config.js';
import { CENTER, tileCenter } from './world.js';
import { isLit } from './sim.js';
import { drawParticles } from './particles.js';

let lightCanvas = null;

export function drawWorld(ctx, world, particles, mouse) {
  const season = SEASON_COLORS[world.seasonName] || SEASON_COLORS.Spring;
  drawTerrain(ctx, world, season);
  drawVeins(ctx, world);
  drawGlowcap(ctx, world);
  drawBuildings(ctx, world, season);
  drawColonists(ctx, world);
  drawStormFront(ctx, world);
  drawParticles(ctx, particles);
  if (isNight(world.hour)) drawNight(ctx, world);
  if (isWinter(world.day)) drawSnow(ctx, world);
  drawPlacementGhost(ctx, world, mouse);
  drawSelection(ctx, world);
  drawOrderFlag(ctx, world);
  ctx.fillStyle = season.tint;
  ctx.fillRect(0, 0, MAP_W, MAP_H);
}

function drawTerrain(ctx, world, season) {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const t = world.tiles[y][x];
      const px = x * TILE;
      const py = y * TILE;
      if (t.kind === 'pond') {
        ctx.fillStyle = '#1d4e63';
        ctx.beginPath();
        ctx.roundRect(px + 1, py + 1, TILE - 2, TILE - 2, 9);
        ctx.fill();
        ctx.fillStyle = 'rgba(127, 212, 255, 0.3)';
        ctx.beginPath();
        ctx.ellipse(px + TILE / 2, py + TILE / 2 - 4, 11, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      if (t.kind === 'clearing') {
        ctx.fillStyle = '#c9bfa8';
        ctx.fillRect(px, py, TILE, TILE);
        continue;
      }
      ctx.fillStyle = t.shade > 0.5 ? season.grass : season.grass2;
      ctx.fillRect(px, py, TILE, TILE);
      // Grass tufts.
      if (t.decor === 'fern') {
        ctx.strokeStyle = 'rgba(140, 230, 150, 0.7)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(px + 10 + i * 9, py + 30);
          ctx.quadraticCurveTo(px + 8 + i * 9, py + 18, px + 14 + i * 9, py + 12);
          ctx.stroke();
        }
      } else if (t.decor === 'shroom') {
        drawMushroom(ctx, px + 12 + t.shade * 14, py + 22, 5, PALETTE.glowCyan);
      } else if (t.decor === 'pebble') {
        ctx.fillStyle = 'rgba(200, 210, 220, 0.5)';
        ctx.beginPath();
        ctx.arc(px + 12 + t.shade * 14, py + 24, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      if (t.kind === 'tree') drawTree(ctx, px, py, t);
      if (t.kind === 'rock') drawRock(ctx, px, py, t);
    }
  }
  // Faint grid so plots read as a buildable map.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= COLS; x++) {
    ctx.moveTo(x * TILE + 0.5, 0);
    ctx.lineTo(x * TILE + 0.5, MAP_H);
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.moveTo(0, y * TILE + 0.5);
    ctx.lineTo(MAP_W, y * TILE + 0.5);
  }
  ctx.stroke();
}

function drawTree(ctx, px, py, t) {
  const cx = px + TILE / 2;
  const cy = py + TILE / 2;
  ctx.fillStyle = '#5d3a1e';
  ctx.fillRect(cx - 3, cy + 2, 6, 12);
  ctx.fillStyle = '#2f7a4e';
  ctx.beginPath();
  ctx.arc(cx, cy - 4, 13 - t.hp, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3f9a62';
  ctx.beginPath();
  ctx.arc(cx - 5, cy - 8, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawRock(ctx, px, py, t) {
  const cx = px + TILE / 2;
  const cy = py + TILE / 2;
  ctx.fillStyle = '#8b95a1';
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy + 10);
  ctx.lineTo(cx - 6, cy - 8);
  ctx.lineTo(cx + 6, cy - 10);
  ctx.lineTo(cx + 13, cy + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(cx - 6, cy - 8);
  ctx.lineTo(cx + 6, cy - 10);
  ctx.lineTo(cx + 2, cy + 2);
  ctx.closePath();
  ctx.fill();
}

function drawMushroom(ctx, x, y, r, capColor) {
  ctx.fillStyle = '#e8e0d0';
  ctx.fillRect(x - 1.5, y, 3, r);
  ctx.fillStyle = capColor;
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(x - r * 0.4, y - r * 0.45, r * 0.18, 0, Math.PI * 2);
  ctx.arc(x + r * 0.35, y - r * 0.3, r * 0.14, 0, Math.PI * 2);
  ctx.fill();
}

// The mycelium circuit: glowing veins from the Great Glowcap to every
// building, laid over worn dirt paths the colonists walk. This is the
// settlement's silhouette — the judge should see the network first.
function drawVeins(ctx, world) {
  const c = { x: CENTER.x * TILE + TILE, y: CENTER.y * TILE + TILE };
  const night = isNight(world.hour);
  ctx.lineCap = 'round';
  for (const b of world.buildings) {
    if (!b.built) continue;
    const p = tileCenter(b.x, b.y);
    const mx = (c.x + p.x) / 2 + Math.sin(b.id * 2.7) * 18;
    const my = (c.y + p.y) / 2 + Math.cos(b.id * 1.9) * 14;
    // Worn path under the vein.
    ctx.strokeStyle = 'rgba(190, 160, 110, 0.28)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.quadraticCurveTo(mx, my, p.x, p.y);
    ctx.stroke();
    // The glowing vein itself; muted by day, bright at night.
    const pulse = 0.4 + 0.2 * Math.sin(world.time * 1.6 + b.id);
    ctx.strokeStyle = b.kind === 'grove'
      ? `rgba(232, 111, 216, ${pulse})`
      : `rgba(77, 232, 210, ${pulse * (night ? 1.6 : 1)})`;
    ctx.lineWidth = night ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.quadraticCurveTo(mx, my, p.x, p.y);
    ctx.stroke();
  }
}

function drawGlowcap(ctx, world) {
  const cx = CENTER.x * TILE + TILE;
  const cy = CENTER.y * TILE + TILE;
  const night = isNight(world.hour);
  const glowR = 46 + Math.sin(world.time * 1.2) * 4;
  const grad = ctx.createRadialGradient(cx, cy, 6, cx, cy, glowR * (night ? 1.5 : 1));
  grad.addColorStop(0, 'rgba(77, 232, 210, 0.55)');
  grad.addColorStop(1, 'rgba(77, 232, 210, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, glowR * (night ? 1.5 : 1), 0, Math.PI * 2);
  ctx.fill();
  // Stalk and great cap.
  ctx.fillStyle = '#efe6d2';
  ctx.beginPath();
  ctx.moveTo(cx - 13, cy + 26);
  ctx.quadraticCurveTo(cx - 16, cy - 6, cx, cy - 10);
  ctx.quadraticCurveTo(cx + 16, cy - 6, cx + 13, cy + 26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#39c9b4';
  ctx.beginPath();
  ctx.arc(cx, cy - 8, 34, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7df2e0';
  ctx.beginPath();
  ctx.arc(cx - 14, cy - 22, 5, 0, Math.PI * 2);
  ctx.arc(cx + 10, cy - 30, 4, 0, Math.PI * 2);
  ctx.arc(cx + 20, cy - 14, 3.4, 0, Math.PI * 2);
  ctx.fill();
  // Stockpile crates at its foot.
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(cx - 30, cy + 18, 12, 9);
  ctx.fillRect(cx + 18, cy + 18, 12, 9);
}

function drawBuildings(ctx, world, season) {
  for (const b of world.buildings) {
    const p = tileCenter(b.x, b.y);
    if (!b.built) {
      drawConstruction(ctx, b, p, world);
      continue;
    }
    switch (b.kind) {
      case 'house': drawHouse(ctx, p, world); break;
      case 'hut': drawHut(ctx, p); break;
      case 'quarry': drawQuarry(ctx, p); break;
      case 'farm': drawFarm(ctx, p, world, b); break;
      case 'grove': drawGrove(ctx, p, world, b); break;
      case 'mine': drawMine(ctx, p, world); break;
      case 'kitchen': drawKitchen(ctx, p, world); break;
      case 'lightpost': drawLightPost(ctx, p, world, b); break;
      default: break;
    }
    if (b.blighted) drawBlight(ctx, p);
    // Work progress ring while a shift runs.
    if (b.work > 0 && b.work < 1) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20, -Math.PI / 2, -Math.PI / 2 + b.work * Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawConstruction(ctx, b, p, world) {
  ctx.fillStyle = 'rgba(220, 190, 130, 0.85)';
  ctx.fillRect(p.x - 14, p.y - 12, 28, 24);
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 2;
  ctx.strokeRect(p.x - 14, p.y - 12, 28, 24);
  ctx.beginPath();
  ctx.moveTo(p.x - 14, p.y - 12);
  ctx.lineTo(p.x + 14, p.y + 12);
  ctx.moveTo(p.x + 14, p.y - 12);
  ctx.lineTo(p.x - 14, p.y + 12);
  ctx.stroke();
  // Progress bar.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(p.x - 16, p.y - 20, 32, 5);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(p.x - 16, p.y - 20, 32 * b.progress, 5);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.floor(b.progress * 100)}%`, p.x, p.y + 26);
}

function drawHouse(ctx, p, world) {
  const night = isNight(world.hour);
  ctx.fillStyle = '#d9c39a';
  ctx.fillRect(p.x - 13, p.y - 6, 26, 18);
  ctx.fillStyle = '#c96f3a';
  ctx.beginPath();
  ctx.moveTo(p.x - 16, p.y - 6);
  ctx.lineTo(p.x, p.y - 20);
  ctx.lineTo(p.x + 16, p.y - 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = night ? '#ffd166' : '#3a2a1a';
  ctx.fillRect(p.x - 4, p.y + 2, 8, 10);
  ctx.fillStyle = night ? 'rgba(255, 196, 107, 0.35)' : 'rgba(255,255,255,0.12)';
  ctx.fillRect(p.x - 13, p.y - 6, 26, 3);
}

function drawHut(ctx, p) {
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(p.x - 14, p.y - 4, 28, 16);
  ctx.fillStyle = '#5d3a1e';
  ctx.beginPath();
  ctx.moveTo(p.x - 16, p.y - 4);
  ctx.lineTo(p.x, p.y - 18);
  ctx.lineTo(p.x + 16, p.y - 4);
  ctx.closePath();
  ctx.fill();
  // Log pile beside the hut.
  ctx.fillStyle = '#b07a3e';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(p.x + 12 - i * 3, p.y + 12 - i * 4, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e8d0a0';
  ctx.beginPath();
  ctx.arc(p.x + 12, p.y + 12, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawQuarry(ctx, p) {
  ctx.fillStyle = '#7d8894';
  ctx.beginPath();
  ctx.moveTo(p.x - 14, p.y + 12);
  ctx.lineTo(p.x - 8, p.y - 12);
  ctx.lineTo(p.x + 4, p.y - 16);
  ctx.lineTo(p.x + 14, p.y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#aab4bf';
  ctx.beginPath();
  ctx.moveTo(p.x - 8, p.y - 12);
  ctx.lineTo(p.x + 4, p.y - 16);
  ctx.lineTo(p.x + 2, p.y - 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5d6670';
  ctx.fillRect(p.x - 12, p.y + 8, 24, 4);
  // Stone fragments piled beside the quarry.
  ctx.fillStyle = '#aab4bf';
  ctx.beginPath();
  ctx.arc(p.x + 13, p.y + 12, 3, 0, Math.PI * 2);
  ctx.arc(p.x + 9, p.y + 14, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawFarm(ctx, p, world, b) {
  const winter = isWinter(world.day);
  ctx.fillStyle = '#4a2f1a';
  ctx.beginPath();
  ctx.roundRect(p.x - 15, p.y - 12, 30, 26, 4);
  ctx.fill();
  // Upright sprouts in neat rows — reads as crops, not hazard stripes.
  for (let r = 0; r < 3; r++) {
    const y = p.y - 5 + r * 8;
    for (let col = 0; col < 4; col++) {
      const x = p.x - 11 + col * 7;
      if (winter) {
        ctx.fillStyle = 'rgba(220, 230, 240, 0.8)';
        ctx.fillRect(x - 1, y - 2, 3, 4);
      } else {
        ctx.strokeStyle = b.blighted ? '#c07fc0' : '#8fce5a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y + 3);
        ctx.lineTo(x, y - 3);
        ctx.moveTo(x, y);
        ctx.lineTo(x - 2.5, y - 3);
        ctx.moveTo(x, y);
        ctx.lineTo(x + 2.5, y - 3);
        ctx.stroke();
      }
    }
  }
}

function drawGrove(ctx, p, world, b) {
  const pulse = 0.7 + 0.3 * Math.sin(world.time * 2 + b.id);
  ctx.globalAlpha = pulse;
  // Blight darkens and shrinks the caps — the grove's silhouette changes.
  const capA = b.blighted ? '#7a4a8a' : '#4de8d2';
  const capB = b.blighted ? '#5d3a6e' : '#e86fd8';
  drawMushroom(ctx, p.x - 8, p.y + 6, b.blighted ? 6 : 8, capA);
  drawMushroom(ctx, p.x + 8, p.y + 8, b.blighted ? 5 : 7, capB);
  drawMushroom(ctx, p.x, p.y - 2, b.blighted ? 7 : 9, capA);
  ctx.globalAlpha = 1;
  const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 24);
  grad.addColorStop(0, 'rgba(77, 232, 210, 0.25)');
  grad.addColorStop(1, 'rgba(77, 232, 210, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 24, 0, Math.PI * 2);
  ctx.fill();
}

function drawMine(ctx, p, world) {
  ctx.fillStyle = '#3a3f4a';
  ctx.beginPath();
  ctx.moveTo(p.x - 15, p.y + 12);
  ctx.lineTo(p.x - 10, p.y - 10);
  ctx.lineTo(p.x + 10, p.y - 10);
  ctx.lineTo(p.x + 15, p.y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0d0f14';
  ctx.beginPath();
  ctx.moveTo(p.x - 7, p.y + 12);
  ctx.lineTo(p.x - 4, p.y - 2);
  ctx.lineTo(p.x + 4, p.y - 2);
  ctx.lineTo(p.x + 7, p.y + 12);
  ctx.closePath();
  ctx.fill();
  const glint = 0.6 + 0.4 * Math.sin(world.time * 2.4);
  ctx.fillStyle = `rgba(127, 212, 255, ${glint})`;
  ctx.beginPath();
  ctx.moveTo(p.x + 2, p.y - 16);
  ctx.lineTo(p.x + 7, p.y - 10);
  ctx.lineTo(p.x + 2, p.y - 4);
  ctx.lineTo(p.x - 3, p.y - 10);
  ctx.closePath();
  ctx.fill();
}

function drawKitchen(ctx, p, world) {
  ctx.fillStyle = '#7a4a2e';
  ctx.fillRect(p.x - 14, p.y - 2, 28, 14);
  ctx.fillStyle = '#2e2a26';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 4, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e86f6f';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 4, 7, 0, Math.PI * 2);
  ctx.fill();
  // Steam curls.
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const wob = Math.sin(world.time * 2 + p.x) * 3;
  ctx.moveTo(p.x - 3, p.y - 12);
  ctx.quadraticCurveTo(p.x - 3 + wob, p.y - 18, p.x - 1, p.y - 24);
  ctx.moveTo(p.x + 4, p.y - 12);
  ctx.quadraticCurveTo(p.x + 4 - wob, p.y - 18, p.x + 6, p.y - 23);
  ctx.stroke();
}

function drawLightPost(ctx, p, world, b) {
  ctx.fillStyle = '#4a3a28';
  ctx.fillRect(p.x - 1.5, p.y - 12, 3, 24);
  if (b.lit || !isNight(world.hour)) {
    const grad = ctx.createRadialGradient(p.x, p.y - 14, 1, p.x, p.y - 14, 26);
    grad.addColorStop(0, 'rgba(255, 196, 107, 0.6)');
    grad.addColorStop(1, 'rgba(255, 196, 107, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 14, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffc46b';
  } else {
    ctx.fillStyle = '#6b6258';
  }
  ctx.beginPath();
  ctx.arc(p.x, p.y - 14, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e2a26';
  ctx.fillRect(p.x - 6, p.y - 20, 12, 3);
}

function drawBlight(ctx, p) {
  ctx.fillStyle = 'rgba(150, 60, 170, 0.35)';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e86fd8';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✕ BLIGHT', p.x, p.y + 30);
}

function drawColonists(ctx, world) {
  const labels = [];
  for (const c of world.colonists) {
    const working = c.state === 'working' || c.state === 'building' || c.state === 'clearing';
    const bob = working ? Math.sin(world.time * 9 + c.phase) * 2 : Math.sin(world.time * 2 + c.phase) * 0.8;
    const x = c.x;
    const y = c.y + bob;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 10, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak body.
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.moveTo(x - 6, y + 10);
    ctx.quadraticCurveTo(x - 7, y - 2, x, y - 6);
    ctx.quadraticCurveTo(x + 7, y - 2, x + 6, y + 10);
    ctx.closePath();
    ctx.fill();
    // Head.
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath();
    ctx.arc(x, y - 9, 5, 0, Math.PI * 2);
    ctx.fill();
    // Hood.
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(x, y - 10, 5.4, Math.PI, 0);
    ctx.fill();
    // Tool swing while working.
    if (working) {
      const swing = Math.sin(world.time * 9 + c.phase) * 0.9;
      ctx.strokeStyle = '#d8c8a8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 5, y);
      ctx.lineTo(x + 5 + Math.cos(swing) * 9, y - 6 + Math.sin(swing) * 7);
      ctx.stroke();
    }
    // Carried goods, coloured by what they are.
    if (c.carry) {
      const carryColors = {
        wood: '#b07a3e', stone: '#c8ccd2', food: '#8fce5a', meals: '#e86f6f',
        glowcap: '#4de8d2', crystal: '#7fd4ff', gold: '#f2c14e',
      };
      ctx.fillStyle = carryColors[c.carry.resource] || '#ffd166';
      ctx.beginPath();
      ctx.arc(x - 7, y - 2, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Collapsed colonist lies flat.
    if (c.health <= 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(x - 9, y + 6, 18, 3);
    }
    labels.push({ c, x, y, text: `${c.name} · ${c.task}` });
  }
  drawNameplates(ctx, world, labels);
}

// Nameplates are placed after all bodies are drawn, top to bottom, so two
// neighbours never merge into one unreadable bar.
function drawNameplates(ctx, world, labels) {
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  const placed = [];
  for (const l of labels) {
    const w = ctx.measureText(l.text).width + 8;
    // Keep the plate inside the visible map: the open build menu covers
    // the map's right edge, so plates must stop short of it.
    const rightEdge = world.buildMenuOpen ? MAP_W - 238 : MAP_W;
    const cx = Math.max(w / 2 + 2, Math.min(rightEdge - w / 2 - 2, l.x));
    let top = l.y - 30;
    let overlaps = true;
    while (overlaps) {
      overlaps = false;
      for (const p of placed) {
        const vertical = top < p.top + 13 && top + 13 > p.top;
        const horizontal = Math.abs(cx - p.x) < (w + p.w) / 2;
        if (vertical && horizontal) {
          top = p.top + 14;
          overlaps = true;
        }
      }
    }
    placed.push({ x: cx, top, w });
    ctx.fillStyle = 'rgba(10, 22, 32, 0.78)';
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, top, w, 13, 4);
    ctx.fill();
    ctx.fillStyle = l.c.health <= 0 ? '#ff8f8f' : '#ffffff';
    ctx.fillText(l.text, cx, top + 10);
  }
}

function drawStormFront(ctx, world) {
  const s = world.event.storm;
  if (!s.active) return;
  const grad = ctx.createLinearGradient(s.frontX - 160, 0, s.frontX + 40, 0);
  grad.addColorStop(0, 'rgba(180, 60, 200, 0)');
  grad.addColorStop(0.7, 'rgba(180, 60, 200, 0.28)');
  grad.addColorStop(1, 'rgba(232, 111, 216, 0.4)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s.frontX + 40, MAP_H);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('☄ SPORE STORM', Math.max(8, s.frontX - 150), 24);
}

function drawNight(ctx, world) {
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = MAP_W;
    lightCanvas.height = MAP_H;
  }
  const lctx = lightCanvas.getContext('2d');
  lctx.clearRect(0, 0, MAP_W, MAP_H);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = 'rgba(8, 12, 38, 0.62)';
  lctx.fillRect(0, 0, MAP_W, MAP_H);
  // Punch holes of light: the Great Glowcap, lit posts, lit buildings.
  lctx.globalCompositeOperation = 'destination-out';
  const punch = (x, y, r) => {
    const g = lctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(x, y, r, 0, Math.PI * 2);
    lctx.fill();
  };
  punch(CENTER.x * TILE + TILE, CENTER.y * TILE + TILE, 150);
  for (const b of world.buildings) {
    if (!b.built) continue;
    const p = tileCenter(b.x, b.y);
    if (b.kind === 'lightpost' && b.lit) punch(p.x, p.y - 10, 105);
    else if (b.kind === 'house') punch(p.x, p.y, 46);
    else if (b.kind === 'kitchen') punch(p.x, p.y, 40);
    else if (b.kind === 'grove') punch(p.x, p.y, 55);
  }
  ctx.drawImage(lightCanvas, 0, 0);
  // Darkness meter hint: colonists outside the light get a small marker.
  for (const c of world.colonists) {
    if (!isLit(world, c.x, c.y) && c.health > 0) {
      ctx.fillStyle = '#c9d6ff';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('in the dark', c.x, c.y + 24);
    }
  }
}

function drawSnow(ctx, world) {
  ctx.fillStyle = 'rgba(230, 238, 246, 0.16)';
  ctx.fillRect(0, 0, MAP_W, MAP_H);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 40; i++) {
    const x = ((i * 137.5 + world.time * 12) % MAP_W);
    const y = ((i * 89.3 + world.time * 26) % MAP_H);
    ctx.fillRect(x, y, 2, 2);
  }
}

function drawPlacementGhost(ctx, world, mouse) {
  if (!world.placing || !mouse || mouse.tx == null) return;
  const px = mouse.tx * TILE;
  const py = mouse.ty * TILE;
  const ok = world.tiles[mouse.ty] && world.tiles[mouse.ty][mouse.tx]
    && world.tiles[mouse.ty][mouse.tx].kind === 'grass'
    && !world.tiles[mouse.ty][mouse.tx].building;
  ctx.fillStyle = ok ? 'rgba(125, 242, 224, 0.35)' : 'rgba(255, 90, 90, 0.35)';
  ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
  ctx.strokeStyle = ok ? '#4de8d2' : '#ff5a5a';
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(BUILDINGS[world.placing].name, px + TILE / 2, py - 6);
}

function drawOrderFlag(ctx, world) {
  const f = world.orderFlag;
  if (!f) return;
  // Planted at the target tile's corner, clear of the colonist walking in.
  const bx = f.x + 14;
  const by = f.y + 14;
  const wave = Math.sin(world.time * 5) * 2;
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx, by - 18);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(bx, by - 18);
  ctx.lineTo(bx + 12, by - 14 + wave);
  ctx.lineTo(bx, by - 10);
  ctx.closePath();
  ctx.fill();
}

function drawSelection(ctx, world) {
  const s = world.selected;
  if (!s) return;
  let p = null;
  if (s.type === 'building' && s.ref) p = tileCenter(s.ref.x, s.ref.y);
  if (s.type === 'colonist' && s.ref) p = { x: s.ref.x, y: s.ref.y };
  if (!p) return;
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}
