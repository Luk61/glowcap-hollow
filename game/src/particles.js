// Glowcap Hollow — particles.js
// One job: the air itself. Drifting spores, night fireflies, harvest
// sparkles and the magenta spore storm, all drawn as canvas dots.

export function createParticles(rng) {
  return {
    rng,
    list: [],
    storm: [],
  };
}

export function spawnSpore(particles, x, y, color, n = 1) {
  for (let i = 0; i < n; i++) {
    particles.list.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * 6,
      vy: -8 - Math.random() * 14,
      life: 0.8 + Math.random() * 0.9,
      maxLife: 1.7,
      size: 1.5 + Math.random() * 2,
      color,
    });
  }
}

export function updateParticles(particles, dt, world, canvasW, canvasH) {
  // Ambient drifting spores, always a few in the air.
  if (particles.list.length < 90 && Math.random() < dt * 22) {
    const night = world.hour < 6 || world.hour >= 19;
    particles.list.push({
      x: Math.random() * canvasW,
      y: canvasH - Math.random() * 40,
      vx: (Math.random() - 0.5) * 4,
      vy: -3 - Math.random() * 6,
      life: 3 + Math.random() * 3,
      maxLife: 6,
      size: 1 + Math.random() * 1.8,
      color: night ? '#7df2e0' : '#a8e8d8',
    });
  }
  // Fireflies only come out at night.
  if ((world.hour < 6 || world.hour >= 19) && Math.random() < dt * 6) {
    particles.list.push({
      x: Math.random() * canvasW,
      y: Math.random() * canvasH,
      vx: (Math.random() - 0.5) * 10,
      vy: (Math.random() - 0.5) * 8,
      life: 2 + Math.random() * 2,
      maxLife: 4,
      size: 1.6 + Math.random() * 1.4,
      color: '#ffe9a8',
      firefly: true,
    });
  }
  // The storm front: a wall of magenta motes.
  if (world.event.storm.active) {
    for (let i = 0; i < 3; i++) {
      particles.storm.push({
        x: world.event.storm.frontX + (Math.random() - 0.5) * 120,
        y: Math.random() * canvasH,
        vx: 14 + Math.random() * 20,
        vy: (Math.random() - 0.5) * 10,
        life: 1.2 + Math.random(),
        maxLife: 2.2,
        size: 2 + Math.random() * 2.5,
        color: '#e86fd8',
      });
    }
  }
  for (const arr of [particles.list, particles.storm]) {
    for (let i = arr.length - 1; i >= 0; i--) {
      const p = arr[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) arr.splice(i, 1);
    }
  }
}

export function drawParticles(ctx, particles) {
  for (const p of particles.list) {
    const a = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.globalAlpha = p.firefly ? a * (0.5 + 0.5 * Math.sin(p.life * 6)) : a * 0.55;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of particles.storm) {
    const a = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.globalAlpha = a * 0.8;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
