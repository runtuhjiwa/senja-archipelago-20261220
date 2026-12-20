// Cockpit instruments: compass ribbon, speed and altitude tapes, artificial
// horizon, throttle/fuel/hull gauges, route map and mission readouts.
import { W, H, PALETTE as P, TAU, clamp, SORTIE } from './config.js';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = P.panel;
  ctx.fill();
  ctx.strokeStyle = P.panelEdge;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#eafff6', align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, state, world, time) {
  drawCompass(ctx, state);
  drawTape(ctx, state, 'speed');
  drawTape(ctx, state, 'alt');
  drawHorizon(ctx, state);
  drawGauges(ctx, state, time);
  drawMission(ctx, state, world);
  drawRouteMap(ctx, state, world);
  drawReticle(ctx, state, world, time);
  drawWarnings(ctx, state, time);
  drawPopups(ctx, state);
}

function drawCompass(ctx, state) {
  const cx = W / 2, y = 18, w = 430;
  panel(ctx, cx - w / 2, y, w, 44);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, y, w, 44, 12);
  ctx.clip();
  const pxPerDeg = 4.4;
  for (let d = -60; d <= 60; d += 5) {
    const heading = ((Math.round(state.heading / 5) * 5 + d) % 360 + 360) % 360;
    const x = cx + (heading - state.heading + ((state.heading - heading + 540) % 360) - 180) * -pxPerDeg * -1;
    const xx = cx + d * pxPerDeg - (state.heading % 5) * pxPerDeg;
    void x;
    const major = heading % 30 === 0;
    ctx.strokeStyle = major ? P.hud : 'rgba(125,252,212,0.45)';
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(xx, y + 30);
    ctx.lineTo(xx, y + (major ? 16 : 23));
    ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[heading] ?? String(heading / 10).padStart(2, '0');
      text(ctx, label, xx, y + 14, 13, heading % 90 === 0 ? P.hudAmber : '#eafff6', 'center');
    }
  }
  ctx.restore();
  // Lubber line + digital heading.
  ctx.beginPath();
  ctx.moveTo(cx - 9, y + 44);
  ctx.lineTo(cx + 9, y + 44);
  ctx.lineTo(cx, y + 32);
  ctx.closePath();
  ctx.fillStyle = P.hudAmber;
  ctx.fill();
  panel(ctx, cx - 42, y + 46, 84, 30, 8);
  text(ctx, `${String(Math.round(state.heading) % 360).padStart(3, '0')}°`, cx, y + 68, 19, P.hudAmber, 'center');
}

function drawTape(ctx, state, kind) {
  const isSpeed = kind === 'speed';
  const x = isSpeed ? 26 : W - 118;
  const y = 150, w = 92, h = 330;
  const value = isSpeed ? state.speed : state.alt;
  const step = isSpeed ? 10 : 100;
  const pxPerUnit = isSpeed ? 2.1 : 0.21;
  panel(ctx, x, y, w, h);
  text(ctx, isSpeed ? 'SPEED' : 'ALTITUDE', x + w / 2, y + 24, 13, P.hud, 'center');
  text(ctx, isSpeed ? 'knots' : 'feet', x + w / 2, y + h - 12, 12, 'rgba(234,255,246,0.7)', 'center', 'normal');
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y + 32, w, h - 64, 8);
  ctx.clip();
  const midY = y + h / 2;
  const first = Math.floor((value - 90 / pxPerUnit) / step) * step;
  for (let v = first; v < value + 100 / pxPerUnit; v += step) {
    if (v < 0) continue;
    const yy = midY + (value - v) * pxPerUnit;
    const major = v % (step * 2) === 0;
    ctx.strokeStyle = 'rgba(125,252,212,0.65)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(isSpeed ? x + w - (major ? 26 : 16) : x + (major ? 6 : 16), yy);
    ctx.lineTo(isSpeed ? x + w - 6 : x + 26, yy);
    ctx.stroke();
    if (major) text(ctx, String(v), isSpeed ? x + 10 : x + w - 10, yy + 5, 14, '#eafff6', isSpeed ? 'left' : 'right');
  }
  // Stall band on the speed tape, ground band on the altitude tape.
  if (isSpeed) {
    const stallY = midY + (value - 58) * pxPerUnit;
    ctx.fillStyle = 'rgba(255,93,93,0.35)';
    ctx.fillRect(x + w - 14, Math.max(y + 32, stallY), 8, y + h - 32 - Math.max(y + 32, stallY));
  }
  ctx.restore();
  // Current value box.
  const bx = isSpeed ? x + 6 : x + w - 86;
  panel(ctx, bx, midY - 21, 80, 42, 8);
  ctx.strokeStyle = P.hudAmber;
  ctx.beginPath();
  ctx.moveTo(isSpeed ? bx + 80 : bx, midY - 10);
  ctx.lineTo(isSpeed ? bx + 94 : bx - 14, midY);
  ctx.lineTo(isSpeed ? bx + 80 : bx, midY + 10);
  ctx.closePath();
  ctx.fillStyle = P.hudAmber;
  ctx.fill();
  text(ctx, String(Math.round(value)), bx + 40, midY + 8, 24, P.hudAmber, 'center');
  if (!isSpeed) {
    const vs = state.vspeed;
    text(ctx, `${vs >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(vs))} fpm`, x + w / 2, y + h + 22, 13,
      Math.abs(vs) > 900 ? P.hudRed : P.hud, 'center');
  }
}

function drawHorizon(ctx, state) {
  const cx = 92, cy = H - 92, r = 62;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-state.roll * 0.8);
  const pitchPx = clamp(state.pitchVis, -1, 1) * 34;
  const sky = ctx.createLinearGradient(0, -r, 0, 0);
  sky.addColorStop(0, '#3a7bd5');
  sky.addColorStop(1, '#9fd8ef');
  ctx.fillStyle = sky;
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  const ground = ctx.createLinearGradient(0, 0, 0, r);
  ground.addColorStop(0, '#b07a45');
  ground.addColorStop(1, '#6e4a26');
  ctx.fillStyle = ground;
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-r * 1.6, pitchPx);
  ctx.lineTo(r * 1.6, pitchPx);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.6;
  for (const d of [-30, -15, 15, 30]) {
    const wdt = Math.abs(d) === 15 ? 26 : 16;
    ctx.beginPath();
    ctx.moveTo(-wdt, pitchPx + d * 1.15);
    ctx.lineTo(wdt, pitchPx + d * 1.15);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol + bezel.
  ctx.strokeStyle = P.hudAmber;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy); ctx.lineTo(cx - 12, cy); ctx.lineTo(cx - 12, cy + 8);
  ctx.moveTo(cx + 34, cy); ctx.lineTo(cx + 12, cy); ctx.lineTo(cx + 12, cy + 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 3.4, 0, TAU);
  ctx.fillStyle = P.hudAmber;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.strokeStyle = P.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'ATTITUDE', cx, cy + r + 18, 11, P.hud, 'center');
}

function gauge(ctx, x, y, w, label, frac, color, valueLabel) {
  text(ctx, label, x, y + 4, 12, P.hud, 'left');
  const bx = x + 66;
  ctx.beginPath();
  ctx.roundRect(bx, y - 8, w, 14, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(bx, y - 8, Math.max(6, w * clamp(frac, 0, 1)), 14, 6);
  ctx.fillStyle = color;
  ctx.fill();
  text(ctx, valueLabel, bx + w + 10, y + 4, 13, '#eafff6', 'left');
}

function drawGauges(ctx, state, time) {
  const x = 186, y = H - 138, w = 150;
  panel(ctx, x - 14, y - 34, 330, 128);
  text(ctx, 'ENGINE & AIRFRAME', x, y - 12, 12, P.hud, 'left');
  gauge(ctx, x, y + 16, w, 'THROTTLE', state.throttle, P.hudAmber, `${Math.round(state.throttle * 100)}%`);
  const fuelColor = state.fuel < 22 ? (Math.sin(time * 7) > 0 ? P.hudRed : '#7a2020') : '#57d977';
  gauge(ctx, x, y + 44, w, 'FUEL', state.fuel / 100, fuelColor, `${Math.round(state.fuel)}%`);
  const hullColor = state.hull < 35 ? P.hudRed : state.hull < 65 ? P.hudAmber : '#57d977';
  gauge(ctx, x, y + 72, w, 'HULL', state.hull / 100, hullColor, `${Math.round(state.hull)}%`);
}

function drawMission(ctx, state, world) {
  const x = 26, y = 18;
  panel(ctx, x, y, 318, 112);
  const sortie = SORTIE[state.phaseIndex] ?? SORTIE[SORTIE.length - 1];
  text(ctx, sortie.label, x + 16, y + 30, 17, P.hudAmber, 'left');
  const progress = state.phase === 'rings'
    ? `Rings ${state.ringsHit}/${world.rings.length}`
    : state.phase === 'cargo'
      ? `Cargo delivered ${state.cargoHit}/${world.pads.length}${state.cargoLoaded ? ' · crate aboard — SPACE to drop' : ''}`
      : 'Runway ahead — slow to under 95 kt';
  text(ctx, progress, x + 16, y + 56, 15, '#eafff6', 'left', 'normal');
  text(ctx, `SCORE ${state.score}`, x + 16, y + 86, 20, '#ffffff', 'left');
  if (state.combo > 1) text(ctx, `COMBO ×${state.combo}`, x + 168, y + 86, 17, P.hudAmber, 'left');
  const mm = Math.floor(state.elapsed / 60);
  const ss = String(Math.floor(state.elapsed % 60)).padStart(2, '0');
  text(ctx, `${mm}:${ss}`, x + 302, y + 30, 16, P.hud, 'right');
}

function drawRouteMap(ctx, state, world) {
  const x = W - 236, y = H - 196, w = 210, h = 168;
  panel(ctx, x, y, w, h);
  text(ctx, 'ROUTE', x + 14, y + 24, 12, P.hud, 'left');
  const mapX = (wx) => x + w / 2 + wx * 0.16;
  const mapY = (wz) => y + h - 18 - (wz / world.totalLength) * (h - 52);
  // Sea-chart islands as soft blobs.
  ctx.fillStyle = 'rgba(87,185,110,0.5)';
  for (const f of world.features) {
    if (f.z % 3) continue;
    ctx.beginPath();
    ctx.ellipse(mapX(f.x), mapY(f.z), 9 * f.size, 5 * f.size, 0, 0, TAU);
    ctx.fill();
  }
  // Route line through rings, pads, runway.
  ctx.strokeStyle = 'rgba(255,200,87,0.75)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(mapX(0), mapY(0));
  for (const r of world.rings) ctx.lineTo(mapX(r.x), mapY(r.z));
  for (const p of world.pads) ctx.lineTo(mapX(p.x), mapY(p.z));
  ctx.lineTo(mapX(world.runway.x), mapY(world.runway.z));
  ctx.stroke();
  ctx.setLineDash([]);
  for (const r of world.rings) {
    ctx.beginPath();
    ctx.arc(mapX(r.x), mapY(r.z), 4.5, 0, TAU);
    ctx.fillStyle = r.state === 'hit' ? '#57d977' : r.state === 'missed' ? '#ff5d5d' : '#ffc857';
    ctx.fill();
  }
  for (const p of world.pads) {
    ctx.fillStyle = p.state === 'delivered' ? '#57d977' : '#ff7a3c';
    ctx.fillRect(mapX(p.x) - 4, mapY(p.z) - 4, 8, 8);
  }
  ctx.fillStyle = '#f8f4ea';
  ctx.fillRect(mapX(world.runway.x) - 3, mapY(world.runway.z) - 10, 6, 20);
  // The plane, a little triangle with a heading tick.
  const px = mapX(state.x), py = mapY(state.dist);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(state.roll * 0.6);
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = P.accent;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

function drawReticle(ctx, state, world, time) {
  const cx = W / 2, cy = 330;
  ctx.strokeStyle = 'rgba(125,252,212,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 17, 0, TAU);
  ctx.stroke();
  for (const [dx, dy] of [[-30, 0], [30, 0], [0, -30], [0, 30]]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * 0.75, cy + dy * 0.75);
    ctx.lineTo(cx + dx, cy + dy);
    ctx.stroke();
  }
  // Arrow toward the current objective when it is off-centre.
  const target = currentTarget(state, world);
  if (!target) return;
  const dx = target.x - state.x;
  const dy = (state.alt - target.alt) * 0.3;
  const dist = Math.hypot(dx, dy);
  if (dist < 26) return;
  const ang = Math.atan2(dy, dx);
  const ax = cx + Math.cos(ang) * 58;
  const ay = cy + Math.sin(ang) * 58;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(13, 0); ctx.lineTo(-8, -8); ctx.lineTo(-3, 0); ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fillStyle = P.hudAmber;
  ctx.globalAlpha = 0.75 + 0.25 * Math.sin(time * 5);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

export function currentTarget(state, world) {
  if (state.phase === 'rings') {
    const ring = world.rings[state.nextRing];
    return ring ? { x: ring.x, alt: ring.alt, z: ring.z } : null;
  }
  if (state.phase === 'cargo') {
    const pad = world.pads.find((p) => p.state === 'waiting');
    return pad ? { x: pad.x, alt: 350, z: pad.z } : null;
  }
  return { x: world.runway.x, alt: 120, z: world.runway.z };
}

function drawWarnings(ctx, state, time) {
  const warnings = [];
  if (state.stalled) warnings.push(['STALL — nose down, add power!', P.hudRed]);
  if (state.fuel < 22 && state.fuel > 0) warnings.push(['LOW FUEL', P.hudAmber]);
  if (state.fuel <= 0) warnings.push(['ENGINE STARVED — glide home!', P.hudRed]);
  if (Math.abs(state.wind) > 14) warnings.push([`CROSSWIND ${state.wind > 0 ? '→' : '←'} ${Math.abs(Math.round(state.wind))} kt`, P.hudAmber]);
  if (state.alt < 160 && state.phase !== 'landing') warnings.push(['PULL UP — TERRAIN', P.hudRed]);
  warnings.forEach(([msg, color], i) => {
    if (Math.sin(time * 8) < -0.55 && color === P.hudRed) return;
    const y = 150 + i * 40;
    ctx.font = 'bold 21px system-ui, sans-serif';
    const w = ctx.measureText(msg).width + 36;
    panel(ctx, W / 2 - w / 2, y - 27, w, 38, 9);
    text(ctx, msg, W / 2, y, 21, color, 'center');
  });
}

function drawPopups(ctx, state) {
  for (const pop of state.popups) {
    const a = clamp(1 - pop.age / 1.6, 0, 1);
    ctx.globalAlpha = a;
    text(ctx, pop.text, W / 2, 208 - pop.age * 40, pop.big ? 34 : 25, pop.color, 'center');
    ctx.globalAlpha = 1;
  }
}
