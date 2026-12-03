// Glowcap Hollow — hud.js
// One job: the DOM interface around the canvas. Resources, day and
// season, objectives, the build menu, the selection panel, the trader,
// alerts and the game-over card — everything the player reads that is
// not painted on the map itself.

import { BUILDINGS, BUILD_ORDER, seasonOf, isNight } from './config.js';
import { popCap, setColonistJob } from './world.js';
import { trade, lightReserveNights } from './economy.js';
import { clearBlight } from './input.js';

const RES_LABELS = {
  wood: '🪵 Wood', stone: '🪨 Stone', food: '🌿 Food', meals: '🍲 Meals',
  glowcap: '🍄 Glowcap', crystal: '💎 Crystal', gold: '🪙 Gold',
};

export function createHud(world) {
  const resEls = {};
  for (const key of ['wood', 'stone', 'food', 'meals', 'glowcap', 'crystal', 'gold']) {
    resEls[key] = document.getElementById(`res-${key}`);
  }
  const dayEl = document.getElementById('day-readout');
  const popEl = document.getElementById('pop-readout');
  const moraleEl = document.getElementById('morale-readout');
  const scoreEl = document.getElementById('score-readout');
  const clockEl = document.getElementById('clock-readout');
  const speedEls = {
    0: document.getElementById('btn-pause'),
    1: document.getElementById('btn-speed1'),
    2: document.getElementById('btn-speed2'),
    3: document.getElementById('btn-speed3'),
  };
  const muteBtn = document.getElementById('btn-mute');
  const buildBtn = document.getElementById('btn-build');
  const objectivesEl = document.getElementById('objectives');
  const selectionEl = document.getElementById('selection');
  const alertsEl = document.getElementById('alerts');
  const bannerEl = document.getElementById('banner');
  const traderEl = document.getElementById('trader');

  const ui = { syncHud, syncBuildMenu, syncSelection, syncAll, buildBuildMenu };

  function syncHud() {
    for (const [key, el] of Object.entries(resEls)) {
      if (!el) continue;
      const v = Math.floor(world.resources[key] || 0);
      el.textContent = `${RES_LABELS[key]} ${v}`;
      el.classList.toggle('low', (key === 'food' || key === 'wood') && v < 10);
    }
    const season = seasonOf(world.day);
    dayEl.textContent = `Day ${world.day} · ${season}`;
    const hh = Math.floor(world.hour);
    const mm = Math.floor((world.hour - hh) * 60);
    clockEl.textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${isNight(world.hour) ? '🌙' : '☀️'}`;
    popEl.textContent = `👥 ${world.colonists.length}/${popCap(world)}`;
    moraleEl.textContent = `♥ ${Math.floor(world.morale)}`;
    moraleEl.classList.toggle('low', world.morale < 30);
    scoreEl.textContent = `⭐ ${world.score}`;
    for (const [speed, el] of Object.entries(speedEls)) {
      if (!el) continue;
      el.classList.toggle('active', !world.paused && world.speed === Number(speed));
    }
    if (speedEls[0]) speedEls[0].classList.toggle('active', world.paused);
    if (muteBtn) muteBtn.textContent = world.muted ? '🔇' : '🔊';
    if (buildBtn) buildBtn.classList.toggle('active', world.buildMenuOpen);
    objectivesEl.innerHTML = world.objectives
      .map((o) => `<li class="${o.done ? 'done' : ''}">${o.done ? '✓' : '○'} ${o.text} — ${Math.min(o.progress, o.target)}/${o.target}</li>`)
      .join('');
    const latest = world.alerts[0];
    if (latest) {
      bannerEl.textContent = latest.text;
      bannerEl.className = `banner show ${latest.kind}`;
    } else {
      bannerEl.className = 'banner';
    }
    alertsEl.innerHTML = world.alerts
      .slice(0, 4)
      .map((a) => `<li class="${a.kind}">Day ${a.day} — ${a.text}</li>`)
      .join('');
    if (world.event.trader.active) {
      traderEl.classList.add('show');
      document.getElementById('trader-gold').textContent = `Your Gold: ${Math.floor(world.resources.gold)} · Glowcap: ${Math.floor(world.resources.glowcap)}`;
    } else {
      traderEl.classList.remove('show');
    }
    const reserve = document.getElementById('light-reserve');
    if (reserve) {
      const posts = world.buildings.filter((b) => b.kind === 'lightpost' && b.built).length;
      reserve.textContent = posts > 0
        ? `💡 Light reserve: ${lightReserveNights(world)} night${lightReserveNights(world) === 1 ? '' : 's'} of crystal`
        : '💡 No Light Posts yet — the dark drains morale at night.';
    }
    syncSelection();
  }

  function buildBuildMenu() {
    const menu = document.getElementById('build-menu');
    menu.innerHTML = '<h3>Build <span class="hint">(B)</span></h3>' +
      BUILD_ORDER.map((kind) => {
        const def = BUILDINGS[kind];
        const cost = Object.entries(def.cost || {})
          .map(([r, n]) => `${n} ${r}`)
          .join(' + ') || 'Free';
        const upkeep = def.upkeep ? `<span class="build-upkeep">${def.upkeep}</span>` : '';
        return `<button class="build-item" data-kind="${kind}" title="${def.desc}">
          <span class="build-name">${def.name}</span>
          <span class="build-cost">${cost}</span>
          ${upkeep}
        </button>`;
      }).join('') +
      '<p class="hint">Click a building, then click an open grass plot. Esc cancels.</p>';
    menu.querySelectorAll('.build-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.kind;
        world.placing = world.placing === kind ? null : kind;
        syncBuildMenu();
      });
    });
    buildBtn.addEventListener('click', () => {
      world.buildMenuOpen = !world.buildMenuOpen;
      if (!world.buildMenuOpen) world.placing = null;
      syncBuildMenu();
    });
    for (const [speed, el] of Object.entries(speedEls)) {
      if (!el) continue;
      el.addEventListener('click', () => {
        if (Number(speed) === 0) world.paused = !world.paused;
        else {
          world.speed = Number(speed);
          world.paused = false;
        }
        syncHud();
      });
    }
    muteBtn.addEventListener('click', () => {
      world.muted = !world.muted;
      syncHud();
    });
    document.getElementById('btn-restart').addEventListener('click', () => location.reload());
    traderEl.querySelectorAll('[data-trade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const msg = trade(world, btn.dataset.trade);
        world.alerts.unshift({ text: msg, kind: 'good', day: world.day, hour: Math.floor(world.hour) });
        syncHud();
      });
    });
  }

  function syncBuildMenu() {
    const menu = document.getElementById('build-menu');
    menu.classList.toggle('open', world.buildMenuOpen);
    menu.querySelectorAll('.build-item').forEach((btn) => {
      btn.classList.toggle('selected', world.placing === btn.dataset.kind);
    });
    if (buildBtn) buildBtn.classList.toggle('active', world.buildMenuOpen);
  }

  function syncSelection() {
    const s = world.selected;
    if (!s || !s.ref) {
      selectionEl.innerHTML = '<h3>Selected</h3><p class="hint">Click a colonist or a building to see details. Click open ground with a colonist selected to send them there.</p>';
      return;
    }
    if (s.type === 'colonist') {
      const c = s.ref;
      const jobButtons = ['hut', 'quarry', 'farm', 'grove', 'mine', 'kitchen']
        .map((k) => `<button class="job-btn" data-job="${k}" ${c.jobKind === k ? 'disabled' : ''}>${BUILDINGS[k].short}</button>`)
        .join(' ');
      selectionEl.innerHTML = `<h3>${c.name}</h3>
        <p><b>Task:</b> ${c.task}</p>
        <p><b>Job:</b> ${c.jobKind ? BUILDINGS[c.jobKind].name : 'Unassigned'}</p>
        <p><b>Health:</b> ${Math.floor(c.health)} &nbsp; <b>Hunger:</b> ${Math.floor(c.hunger)}</p>
        <p><b>Reassign:</b></p>
        <p>${jobButtons}</p>
        <p class="hint">${colonistQuirk(c.name)}</p>`;
      selectionEl.querySelectorAll('.job-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          setColonistJob(world, c, btn.dataset.job);
          world.alerts.unshift({ text: `${c.name} is now a ${BUILDINGS[btn.dataset.job].short.toLowerCase()}.`, kind: 'info', day: world.day, hour: Math.floor(world.hour) });
          syncSelection();
          syncHud();
        });
      });
      return;
    }
    const b = s.ref;
    const def = BUILDINGS[b.kind];
    const staff = b.staff.map((c) => c.name).join(', ') || 'No one';
    let extra = '';
    if (b.blighted) {
      extra = `<button id="btn-clear">Clear the blight</button>`;
    }
    if (!b.built) {
      extra = `<p><b>Under construction:</b> ${Math.floor(b.progress * 100)}%</p>`;
    }
    selectionEl.innerHTML = `<h3>${def.name}</h3>
      <p>${def.desc}</p>
      <p><b>Workers:</b> ${staff}</p>
      ${b.blighted ? '<p class="bad">Blighted — yields halved until cleared.</p>' : ''}
      ${extra}`;
    const clearBtn = document.getElementById('btn-clear');
    if (clearBtn) clearBtn.addEventListener('click', () => clearBlight(world, ui, b));
  }

  function showGameOver() {
    const over = document.getElementById('gameover');
    const title = document.getElementById('gameover-title');
    const body = document.getElementById('gameover-body');
    if (world.gameOver === 'win') {
      title.textContent = '🌟 The Hollow Endures!';
      body.innerHTML = `<p>Four seasons survived. ${world.colonists.length} colonists call Glowcap Hollow home.</p>
        <p><b>Final score: ${world.score}</b></p>
        <p>Buildings raised: ${world.stats.built} · Goods carried home: ${world.stats.harvested} · Blights cleared: ${world.stats.cleared}</p>`;
    } else {
      title.textContent = '🥀 The Hollow Fades';
      body.innerHTML = `<p>${world.failReason}</p><p><b>Score: ${world.score}</b> — Day ${world.day} of 40.</p>`;
    }
    over.classList.add('show');
  }

  function syncAll() {
    syncHud();
    syncBuildMenu();
    syncSelection();
  }

  ui.showGameOver = showGameOver;
  return ui;
}

function colonistQuirk(name) {
  const quirks = {
    Mira: 'Sings to the timber.', Bram: 'Counts every stone twice.',
    Sef: 'Talks to the ferns.', Liora: 'Reads spores like weather.',
    Tam: 'Afraid of the dark. Mines anyway.', Odo: 'Burns the first batch daily.',
    Pip: 'New to the Hollow, eager to help.', Nessa: 'Keeps a lucky spore in her pocket.',
  };
  return quirks[name] || 'A settler of the Hollow.';
}
