// Glowcap Hollow — sound.js
// One job: small WebAudio bleeps. Oscillators only, no audio files, and
// everything goes through one lazy AudioContext so the game stays silent
// until the player first interacts.

let ctx = null;

function audio(world) {
  if (world && world.muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(world, freq, dur, type = 'sine', vol = 0.08, slideTo = null) {
  const ac = audio(world);
  if (!ac) return;
  const t0 = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function playClick(world) {
  tone(world, 660, 0.06, 'sine', 0.05);
}

export function playBuild(world) {
  tone(world, 220, 0.12, 'triangle', 0.09, 440);
  setTimeout(() => tone(world, 440, 0.1, 'triangle', 0.07, 660), 90);
}

export function playHarvest(world) {
  tone(world, 880, 0.08, 'sine', 0.06, 1320);
}

export function playError(world) {
  tone(world, 160, 0.15, 'square', 0.05, 110);
}

export function playAlert(world) {
  tone(world, 520, 0.14, 'sine', 0.07, 390);
  setTimeout(() => tone(world, 390, 0.16, 'sine', 0.07, 300), 140);
}

export function playWin(world) {
  [523, 659, 784, 1046].forEach((f, i) => {
    setTimeout(() => tone(world, f, 0.22, 'triangle', 0.08), i * 130);
  });
}
