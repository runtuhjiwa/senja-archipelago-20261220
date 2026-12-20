// Scene painter: sunset sky, sea, island terrain, rings, cargo pads and the
// home runway — all projected from the same chase-camera maths.
import { W, H, HORIZON, PALETTE as P, TAU, clamp } from './config.js';
import { project, makeRng } from './world.js';

export function drawScene(ctx, state, world, time) {
  drawSky(ctx, state, time);
  drawSea(ctx, state, time);
  const items = [];
  for (const f of world.features) {
    const z = f.z - state.dist;
    if (z > 140 && z < 9000) items.push({ z, draw: () => drawFeature(ctx, state, f, z, time) });
  }
  for (const pad of world.pads) {
    const z = pad.z - state.dist;
    if (z > -400 && z < 9000) items.push({ z, draw: () => drawPad(ctx, state, pad, z, time) });
  }
  const rz = world.runway.z - state.dist;
  if (rz > -1800 && rz < 10000) items.push({ z: rz + 700, draw: () => drawRunway(ctx, state, world.runway, time) });
  for (const c of world.clouds) {
    const z = c.z - state.dist;
    if (z > 60 && z < 9000) items.push({ z, draw: () => drawCloud(ctx, state, c, z, time) });
  }
  items.sort((a, b) => b.z - a.z).forEach((i) => i.draw());
  drawRings(ctx, state, world, time);
  drawFallingCargo(ctx, state, time);
  drawSpeedLines(ctx, state);
}

function drawSky(ctx, state, time) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 60);
  g.addColorStop(0, P.skyTop);
  g.addColorStop(0.45, P.skyMid);
  g.addColorStop(0.8, P.skyLow);
  g.addColorStop(1, '#ffb36b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HORIZON + 60);

  // Early stars up top.
  const rng = makeRng(4242);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 70; i++) {
    const x = ((rng() * W - state.heading * 2.2) % W + W) % W;
    const y = rng() * 150;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.7 + i));
    ctx.globalAlpha = tw * (1 - y / 170);
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;

  // The sun, sinking toward the sea, with a warm halo.
  const sunX = 640 - state.heading * 1.4 + 190;
  const sunY = HORIZON - 98 + state.pitchVis * 40;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  halo.addColorStop(0, 'rgba(255,214,140,0.85)');
  halo.addColorStop(0.35, 'rgba(255,150,80,0.35)');
  halo.addColorStop(1, 'rgba(255,120,60,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 52, 0, TAU);
  ctx.fillStyle = P.sun;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sunX, sunY, 52, 0, TAU);
  ctx.fillStyle = 'rgba(255,140,60,0.35)';
  ctx.fillRect(sunX - 52, sunY + 16, 104, 5);
  ctx.fillRect(sunX - 52, sunY + 30, 104, 7);

  // Far volcano silhouettes on the horizon line.
  ctx.fillStyle = 'rgba(66,36,86,0.75)';
  const base = HORIZON + state.pitchVis * 60;
  for (const [off, wdt, hgt] of [[-520, 420, 92], [-90, 300, 58], [330, 480, 110], [760, 340, 70]]) {
    const x = 640 + off - state.heading * 3.1;
    ctx.beginPath();
    ctx.moveTo(x - wdt / 2, base);
    ctx.lineTo(x - wdt * 0.12, base - hgt);
    ctx.lineTo(x + wdt * 0.1, base - hgt * 0.92);
    ctx.lineTo(x + wdt / 2, base);
    ctx.closePath();
    ctx.fill();
  }
}

function drawSea(ctx, state, time) {
  const top = HORIZON + state.pitchVis * 60;
  const g = ctx.createLinearGradient(0, top, 0, H);
  g.addColorStop(0, P.seaFar);
  g.addColorStop(0.25, '#4a3a6e');
  g.addColorStop(1, P.seaNear);
  ctx.fillStyle = g;
  ctx.fillRect(0, top, W, H - top);

  // Sun glitter path.
  const sunX = 640 - state.heading * 1.4 + 190;
  const glitter = ctx.createLinearGradient(0, top, 0, H);
  glitter.addColorStop(0, 'rgba(255,179,107,0.5)');
  glitter.addColorStop(1, 'rgba(255,179,107,0.02)');
  ctx.fillStyle = glitter;
  ctx.beginPath();
  ctx.moveTo(sunX - 26, top);
  ctx.lineTo(sunX + 26, top);
  ctx.lineTo(sunX + 190, H);
  ctx.lineTo(sunX - 190, H);
  ctx.closePath();
  ctx.fill();

  // Moving wave rows give the speed its read.
  ctx.strokeStyle = 'rgba(255,205,160,0.35)';
  for (let i = 0; i < 26; i++) {
    const z = 90 + ((i * 173 + state.dist * 1.0) % 4200);
    const p = project(state, state.x, 0, z);
    if (p.y < top || p.y > H + 20) continue;
    const wdt = clamp(520 * p.scale, 4, 560);
    ctx.globalAlpha = clamp(1.15 - z / 4200, 0.06, 0.8);
    ctx.lineWidth = clamp(2.4 * p.scale, 0.6, 3);
    ctx.beginPath();
    const wob = Math.sin(time * 2 + i * 2.4) * 6 * p.scale;
    ctx.moveTo(p.x - wdt / 2 + wob, p.y);
    ctx.quadraticCurveTo(p.x, p.y - 3 * p.scale, p.x + wdt / 2 + wob, p.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function islandBase(ctx, p, wdt, hgt) {
  // Sand rim, then grass dome.
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, wdt, hgt * 0.32, 0, 0, TAU);
  ctx.fillStyle = P.sand;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - hgt * 0.1, wdt * 0.88, hgt * 0.34, 0, Math.PI, TAU);
  ctx.quadraticCurveTo(p.x + wdt * 0.88, p.y + hgt * 0.14, p.x, p.y + hgt * 0.16);
  ctx.quadraticCurveTo(p.x - wdt * 0.88, p.y + hgt * 0.14, p.x - wdt * 0.88, p.y - hgt * 0.1);
  const g = ctx.createLinearGradient(0, p.y - hgt * 0.5, 0, p.y + hgt * 0.2);
  g.addColorStop(0, '#57b96e');
  g.addColorStop(1, P.grassDark);
  ctx.fillStyle = g;
  ctx.fill();
}

function palm(ctx, x, y, s, lean) {
  ctx.strokeStyle = '#6e4a26';
  ctx.lineWidth = Math.max(1, 3 * s);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + lean * 8 * s, y - 22 * s, x + lean * 16 * s, y - 40 * s);
  ctx.stroke();
  ctx.strokeStyle = '#2e8b57';
  ctx.lineWidth = Math.max(1, 2.4 * s);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI - Math.PI * 0.05;
    ctx.beginPath();
    ctx.moveTo(x + lean * 16 * s, y - 40 * s);
    ctx.quadraticCurveTo(
      x + lean * 16 * s + Math.cos(a) * 20 * s, y - 40 * s - Math.sin(a) * 14 * s - 4 * s,
      x + lean * 16 * s + Math.cos(a) * 30 * s, y - 40 * s - Math.sin(a) * 8 * s + 8 * s);
    ctx.stroke();
  }
}

function drawFeature(ctx, state, f, zAhead, time) {
  const p = project(state, f.x, 0, zAhead);
  const s = p.scale * f.size;
  if (s < 0.012 || p.x < -700 || p.x > W + 700) return;
  const wdt = 205 * s;
  const rng = makeRng(f.seed);

  if (f.kind === 'volcano') {
    const hgt = f.height * 0.3048 * s * 1.15;
    islandBase(ctx, p, wdt * 1.15, hgt * 0.5);
    const g = ctx.createLinearGradient(p.x - wdt, p.y, p.x + wdt, p.y);
    g.addColorStop(0, '#4a3a5e');
    g.addColorStop(0.55, P.rockLit);
    g.addColorStop(1, '#3c2f4e');
    ctx.beginPath();
    ctx.moveTo(p.x - wdt * 0.95, p.y);
    ctx.quadraticCurveTo(p.x - wdt * 0.3, p.y - hgt * 0.8, p.x - wdt * 0.1, p.y - hgt);
    ctx.lineTo(p.x + wdt * 0.12, p.y - hgt * 0.97);
    ctx.quadraticCurveTo(p.x + wdt * 0.42, p.y - hgt * 0.7, p.x + wdt * 0.95, p.y);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    // Lava-lit crater + drifting smoke puffs.
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - hgt, wdt * 0.11, hgt * 0.035, 0, 0, TAU);
    ctx.fillStyle = '#ff7a3c';
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      const t = (time * 0.14 + i / 4 + (f.seed % 10) / 10) % 1;
      ctx.beginPath();
      ctx.arc(p.x + t * 90 * s, p.y - hgt - t * 130 * s, (14 + t * 42) * s, 0, TAU);
      ctx.fillStyle = `rgba(255,220,205,${0.34 * (1 - t)})`;
      ctx.fill();
    }
    return;
  }

  islandBase(ctx, p, wdt, 150 * s);

  if (f.kind === 'terraces') {
    // Flooded rice terraces stepping down the hill, catching the sun.
    for (let i = 0; i < 5; i++) {
      const tw = wdt * (0.82 - i * 0.15);
      const ty = p.y - (14 + i * 17) * s;
      ctx.beginPath();
      ctx.ellipse(p.x, ty, tw, 15 * s, 0, 0, Math.PI);
      ctx.fillStyle = i % 2 ? '#8fd45e' : '#f7c873';
      ctx.globalAlpha = 0.85;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(37,107,70,0.6)';
      ctx.lineWidth = Math.max(0.6, 1.6 * s);
      ctx.stroke();
    }
  }
  if (f.kind === 'village' || f.kind === 'island') {
    const houses = f.kind === 'village' ? 9 : 4;
    for (let i = 0; i < houses; i++) {
      const hx = p.x + (rng() * 2 - 1) * wdt * 0.62;
      const hy = p.y - (6 + rng() * 34) * s;
      const hs = (10 + rng() * 9) * s;
      ctx.fillStyle = '#f6ead2';
      ctx.fillRect(hx - hs / 2, hy - hs * 0.7, hs, hs * 0.7);
      ctx.beginPath();
      ctx.moveTo(hx - hs * 0.66, hy - hs * 0.7);
      ctx.lineTo(hx, hy - hs * 1.35);
      ctx.lineTo(hx + hs * 0.66, hy - hs * 0.7);
      ctx.closePath();
      ctx.fillStyle = rng() < 0.5 ? '#c0392b' : '#8a5a33';
      ctx.fill();
      // Windows lit for the evening.
      ctx.fillStyle = '#ffd98a';
      ctx.fillRect(hx - hs * 0.14, hy - hs * 0.48, hs * 0.28, hs * 0.3);
    }
  }
  if (f.kind === 'lighthouse') {
    const lh = 148 * s;
    const lx = p.x;
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#e63b2e' : '#f8f4ea';
      const segW = (30 - i * 2.6) * s;
      ctx.fillRect(lx - segW / 2, p.y - lh * (i + 1) / 5, segW, lh / 5);
    }
    ctx.fillStyle = P.ink;
    ctx.fillRect(lx - 13 * s, p.y - lh - 16 * s, 26 * s, 16 * s);
    const beamA = time * 0.9 + f.seed;
    const bx = lx + Math.cos(beamA) * 340 * s;
    const by = p.y - lh - 8 * s + Math.sin(beamA) * 26 * s;
    const beam = ctx.createLinearGradient(lx, p.y - lh, bx, by);
    beam.addColorStop(0, 'rgba(255,230,160,0.55)');
    beam.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(lx, p.y - lh - 12 * s);
    ctx.lineTo(bx, by - 20 * s);
    ctx.lineTo(bx, by + 20 * s);
    ctx.lineTo(lx, p.y - lh);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(lx, p.y - lh - 8 * s, 7 * s, 0, TAU);
    ctx.fillStyle = '#ffe9a8';
    ctx.fill();
  }
  const palms = 3 + Math.floor(rng() * 4);
  for (let i = 0; i < palms; i++) {
    palm(ctx, p.x + (rng() * 2 - 1) * wdt * 0.8, p.y - rng() * 26 * s, s * (0.8 + rng() * 0.7), rng() * 2 - 1);
  }
}

function drawPad(ctx, state, pad, zAhead, time) {
  const p = project(state, pad.x, 0, zAhead);
  const s = p.scale;
  if (s < 0.02) return;
  islandBase(ctx, p, 175 * s, 115 * s);
  // Target rings painted on the clearing.
  const done = pad.state === 'delivered';
  const rings = [[86, '#e63b2e'], [62, '#f8f4ea'], [38, '#e63b2e'], [16, '#ffd98a']];
  for (const [r, color] of rings) {
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 8 * s, r * s, r * 0.34 * s, 0, 0, TAU);
    ctx.fillStyle = done ? '#57b96e' : color;
    ctx.fill();
  }
  // Beacon of light so the pad reads from far away.
  if (!done) {
    const pulse = 0.35 + 0.2 * Math.sin(time * 4);
    const g = ctx.createLinearGradient(0, p.y - 420 * s, 0, p.y);
    g.addColorStop(0, 'rgba(255,200,87,0)');
    g.addColorStop(1, `rgba(255,200,87,${pulse})`);
    ctx.fillStyle = g;
    ctx.fillRect(p.x - 26 * s, p.y - 420 * s, 52 * s, 420 * s);
  }
  palm(ctx, p.x - 150 * s, p.y, s, -0.7);
  palm(ctx, p.x + 155 * s, p.y, s * 0.9, 0.8);
}

function drawRunway(ctx, state, runway, time) {
  const near = project(state, runway.x, 0, Math.max(runway.z - state.dist, 1));
  const far = project(state, runway.x, 0, runway.z + runway.length - state.dist);
  const island = project(state, runway.x, 0, runway.z + runway.length / 2 - state.dist);
  islandBase(ctx, island, 430 * island.scale, 180 * island.scale);

  const hwNear = (runway.width / 2) * near.scale;
  const hwFar = (runway.width / 2) * far.scale;
  ctx.beginPath();
  ctx.moveTo(near.x - hwNear, near.y);
  ctx.lineTo(far.x - hwFar, far.y);
  ctx.lineTo(far.x + hwFar, far.y);
  ctx.lineTo(near.x + hwNear, near.y);
  ctx.closePath();
  ctx.fillStyle = '#3a4152';
  ctx.fill();
  ctx.strokeStyle = '#f8f4ea';
  ctx.lineWidth = Math.max(1, 3 * near.scale);
  ctx.stroke();

  // Threshold piano keys + centreline dashes + touchdown zone.
  ctx.fillStyle = '#f8f4ea';
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const a = project(state, runway.x + i * 11, 0, runway.z + 30 - state.dist);
    const b = project(state, runway.x + i * 11, 0, runway.z + 150 - state.dist);
    ctx.fillRect(a.x - 3.4 * a.scale, b.y, 6.8 * a.scale, Math.max(1, a.y - b.y));
  }
  for (let d = 220; d < runway.length - 80; d += 180) {
    const a = project(state, runway.x, 0, runway.z + d - state.dist);
    const b = project(state, runway.x, 0, runway.z + d + 90 - state.dist);
    ctx.fillRect(a.x - 2.6 * a.scale, b.y, 5.2 * a.scale, Math.max(1, a.y - b.y));
  }
  // Edge lights twinkling + approach strobes running toward the threshold.
  for (let d = 0; d <= runway.length; d += 150) {
    for (const side of [-1, 1]) {
      const p = project(state, runway.x + side * (runway.width / 2 + 8), 0, runway.z + d - state.dist);
      const r = clamp(5 * p.scale, 1, 6);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3);
      g.addColorStop(0, 'rgba(255,220,150,0.95)');
      g.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 3, 0, TAU); ctx.fill();
    }
  }
  const strobe = Math.floor(time * 3) % 5;
  for (let i = 0; i < 5; i++) {
    const p = project(state, runway.x, 0, runway.z - 700 + i * 140 - state.dist);
    if (p.y > H) continue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, i === strobe ? 7 : 3, 0, TAU);
    ctx.fillStyle = i === strobe ? '#ffffff' : 'rgba(255,255,255,0.4)';
    ctx.fill();
  }
  // Little terminal + windsock at the far end.
  const t = project(state, runway.x + 150, 0, runway.z + runway.length - 260 - state.dist);
  const ts = t.scale;
  ctx.fillStyle = '#f6ead2';
  ctx.fillRect(t.x - 60 * ts, t.y - 42 * ts, 120 * ts, 42 * ts);
  ctx.beginPath();
  ctx.moveTo(t.x - 70 * ts, t.y - 42 * ts);
  ctx.lineTo(t.x, t.y - 78 * ts);
  ctx.lineTo(t.x + 70 * ts, t.y - 42 * ts);
  ctx.closePath();
  ctx.fillStyle = '#128091';
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  for (let i = 0; i < 5; i++) ctx.fillRect(t.x - 48 * ts + i * 22 * ts, t.y - 30 * ts, 12 * ts, 16 * ts);
}

function drawCloud(ctx, state, cloud, zAhead, time) {
  const p = project(state, cloud.x, cloud.alt, zAhead);
  const s = p.scale * cloud.size;
  if (s < 0.02 || p.x < -500 || p.x > W + 500) return;
  const rng = makeRng(cloud.seed);
  for (let i = 0; i < 7; i++) {
    const ox = (rng() * 2 - 1) * 150 * s;
    const oy = (rng() * 2 - 1) * 26 * s;
    const r = (46 + rng() * 52) * s;
    const g = ctx.createRadialGradient(p.x + ox, p.y + oy - r * 0.3, r * 0.1, p.x + ox, p.y + oy, r);
    g.addColorStop(0, 'rgba(255,227,200,0.92)');
    g.addColorStop(0.7, 'rgba(249,178,160,0.75)');
    g.addColorStop(1, 'rgba(201,111,142,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x + ox, p.y + oy, r, 0, TAU);
    ctx.fill();
  }
  void time;
}

function drawRings(ctx, state, world, time) {
  const sorted = [...world.rings].sort((a, b) => b.z - a.z);
  for (const ring of sorted) {
    const z = ring.z - state.dist;
    if (z < -60 || z > 9000 || ring.state !== 'waiting') continue;
    const p = project(state, ring.x, ring.alt, Math.max(z, 1));
    const r = clamp(58 * p.scale, 2, 420);
    const isNext = state.nextRing === ring.id;
    // Halo, torus body, inner glow.
    const halo = ctx.createRadialGradient(p.x, p.y, r * 0.6, p.x, p.y, r * 1.7);
    halo.addColorStop(0, isNext ? 'rgba(255,200,87,0.34)' : 'rgba(125,252,212,0.16)');
    halo.addColorStop(1, 'rgba(255,200,87,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.7, 0, TAU); ctx.fill();

    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, TAU);
    ctx.strokeStyle = isNext ? '#ffc857' : 'rgba(125,252,212,0.85)';
    ctx.lineWidth = clamp(13 * p.scale, 2, 30);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, TAU);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = clamp(4 * p.scale, 1, 9);
    ctx.setLineDash([r * 0.5, r * 0.34]);
    ctx.lineDashOffset = -time * r * 0.7 + ring.spin * 40;
    ctx.stroke();
    ctx.setLineDash([]);
    // Festival pennants strung around the rim.
    if (r > 26) {
      const colors = ['#e63b2e', '#ffc857', '#128091', '#f8f4ea', '#ff7a3c'];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + Math.sin(time * 2 + i) * 0.03;
        const fx = p.x + Math.cos(a) * r;
        const fy = p.y + Math.sin(a) * r;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + Math.cos(a + 0.5) * r * 0.16, fy + Math.sin(a + 0.5) * r * 0.16 + r * 0.1);
        ctx.lineTo(fx + Math.cos(a - 0.5) * r * 0.16, fy + Math.sin(a - 0.5) * r * 0.16 + r * 0.1);
        ctx.closePath();
        ctx.fillStyle = colors[i % colors.length];
        ctx.fill();
      }
    }
    if (isNext && z > 120) {
      ctx.font = `bold ${clamp(30 * p.scale, 11, 26)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10,18,38,0.55)';
      const label = `${Math.round(z)} m`;
      const wdt = ctx.measureText(label).width + 18;
      ctx.beginPath();
      ctx.roundRect(p.x - wdt / 2, p.y - r - 40, wdt, 28, 8);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(label, p.x, p.y - r - 19);
    }
  }
}

function drawFallingCargo(ctx, state, time) {
  for (const crate of state.crates) {
    const z = crate.z - state.dist;
    if (z < -100) continue;
    const p = project(state, crate.x, crate.alt, Math.max(z, 1));
    const s = clamp(p.scale, 0.05, 2.4);
    // Parachute canopy + lines + crate.
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 46 * s, 40 * s, 17 * s, Math.sin(time * 3 + crate.z) * 0.08, Math.PI, TAU);
    ctx.fillStyle = '#e63b2e';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 46 * s, 40 * s, 17 * s, 0, Math.PI, TAU);
    ctx.strokeStyle = '#f8f4ea';
    ctx.lineWidth = Math.max(1, 3 * s);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(248,244,234,0.85)';
    ctx.lineWidth = Math.max(0.6, 1.4 * s);
    for (const dx of [-36, -12, 12, 36]) {
      ctx.beginPath();
      ctx.moveTo(p.x + dx * s, p.y - 44 * s);
      ctx.lineTo(p.x, p.y - 8 * s);
      ctx.stroke();
    }
    ctx.fillStyle = '#a9743f';
    ctx.fillRect(p.x - 15 * s, p.y - 8 * s, 30 * s, 24 * s);
    ctx.strokeStyle = '#6e4a26';
    ctx.strokeRect(p.x - 15 * s, p.y - 8 * s, 30 * s, 24 * s);
  }
}

function drawSpeedLines(ctx, state) {
  if (state.speed < 130 || state.screen !== 'flying') return;
  const a = clamp((state.speed - 130) / 55, 0, 1) * 0.35;
  ctx.strokeStyle = `rgba(255,255,255,${a})`;
  ctx.lineWidth = 2;
  const rng = makeRng(Math.floor(state.dist / 40));
  for (let i = 0; i < 14; i++) {
    const ang = rng() * TAU;
    const r0 = 330 + rng() * 260;
    const x = 640 + Math.cos(ang) * r0 * 1.35;
    const y = 380 + Math.sin(ang) * r0 * 0.72;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * 46, y + Math.sin(ang) * 26);
    ctx.stroke();
  }
}
