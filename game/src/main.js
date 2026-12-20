// Senja Archipelago — Courier of the Rings.
// Fly the festival rings, parachute cargo onto island pads, then land the
// little courier on the home strip before the fuel — or the hull — runs out.
import { W, H, PALETTE as P, FLIGHT, CONTROLS, clamp, lerp } from './config.js';
import { buildWorld } from './world.js';
import { drawScene } from './render.js';
import { drawPlane } from './plane.js';
import { drawHud } from './hud.js';
import { PilotInput } from './input.js';
import { FlightAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = new PilotInput(canvas);
const audio = new FlightAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function freshState() {
  return {
    screen: 'title', // title | flying | paused | landed | crashed
    phase: 'rings', phaseIndex: 0,
    dist: 0, x: 0, alt: 720, speed: 112, throttle: FLIGHT.cruiseThrottle,
    heading: 42, roll: 0, pitchVis: 0, vspeed: 0,
    fuel: FLIGHT.startFuel, hull: FLIGHT.startHull,
    score: 0, combo: 0, ringsHit: 0, cargoHit: 0, nextRing: 0,
    cargoLoaded: false, crates: [], popups: [], particles: [],
    elapsed: 0, wind: 0, windTimer: 6, stalled: false, stallBeep: 0,
    camera: 'chase', shake: 0, endReason: '', grade: '',
    best: Number(localStorage.getItem('senja-best') || 0),
  };
}

let world = buildWorld();
let state = freshState();

function popup(text, color = '#ffe9a8', big = false) {
  state.popups.push({ text, color, big, age: 0 });
}

function startSortie() {
  world = buildWorld();
  const best = state.best;
  state = freshState();
  state.best = best;
  state.screen = 'flying';
  audio.ensure();
  popup('THREAD THE RINGS!', '#ffc857', true);
  statusEl.textContent = 'Sortie started. Fly through the festival rings.';
}

function endSortie(screen, reason) {
  state.screen = screen;
  state.endReason = reason;
  const timeBonus = screen === 'landed' ? Math.max(0, 900 - Math.floor(state.elapsed) * 3) : 0;
  const fuelBonus = screen === 'landed' ? Math.round(state.fuel) * 4 : 0;
  const hullBonus = screen === 'landed' ? Math.round(state.hull) * 3 : 0;
  state.score += timeBonus + fuelBonus + hullBonus;
  state.bonuses = { timeBonus, fuelBonus, hullBonus };
  state.grade = state.score >= 4200 ? 'S — LEGEND OF THE SENJA'
    : state.score >= 3400 ? 'A — ACE COURIER'
    : state.score >= 2600 ? 'B — TRUSTED PILOT'
    : state.score >= 1700 ? 'C — ROOKIE WINGS' : 'D — KEEP PRACTISING';
  if (state.score > state.best) {
    state.best = state.score;
    try { localStorage.setItem('senja-best', String(state.best)); } catch { /* private mode */ }
  }
  if (screen === 'landed') audio.fanfare(); else audio.crash();
  statusEl.textContent = `${reason} Final score ${state.score}.`;
}

function setPhase(phase) {
  state.phase = phase;
  state.phaseIndex = phase === 'rings' ? 0 : phase === 'cargo' ? 1 : 2;
  if (phase === 'cargo') {
    state.cargoLoaded = true;
    popup('CARGO ABOARD — DROP ON THE PADS!', '#ffc857', true);
  }
  if (phase === 'landing') popup('RUNWAY AHEAD — BRING HER HOME', '#ffc857', true);
}

function update(dt, pilot) {
  state.elapsed += dt;
  // --- Controls -> attitude -------------------------------------------------
  const targetRoll = pilot.bank;
  state.roll = lerp(state.roll, targetRoll, 1 - Math.pow(0.0018, dt));
  state.pitchVis = lerp(state.pitchVis, pilot.pitch, 1 - Math.pow(0.002, dt));
  state.throttle = clamp(state.throttle + pilot.throttleDelta * dt * 0.55, 0, 1);
  if (state.fuel <= 0) state.throttle = Math.max(0, state.throttle - dt * 0.8);

  // --- Airspeed: thrust, drag, and trading height for speed ----------------
  const thrust = state.fuel > 0 ? state.throttle * 62 : 0;
  const drag = (state.speed - 34) * 0.34;
  const gravityTrade = -state.pitchVis * 26;
  state.speed = clamp(state.speed + (thrust - drag + gravityTrade) * dt, 24, FLIGHT.maxSpeed);
  state.stalled = state.speed < FLIGHT.stallSpeed;
  if (state.stalled) {
    state.stallBeep -= dt;
    if (state.stallBeep <= 0) { audio.stall(); state.stallBeep = 0.55; }
  }

  // --- Vertical: pitch climbs only while the wing is flying ----------------
  const lift = clamp((state.speed - 40) / 60, 0, 1.25);
  let climbFpm = state.pitchVis * 1150 * lift - (state.stalled ? 720 : 0);
  if (state.alt <= 26 && climbFpm < 0) climbFpm = 0;
  state.vspeed = lerp(state.vspeed, climbFpm, 1 - Math.pow(0.01, dt));
  state.alt = clamp(state.alt + (state.vspeed / 60) * dt, 0, FLIGHT.maxAltitude);

  // --- Lateral + heading + wind ---------------------------------------------
  state.windTimer -= dt;
  if (state.windTimer <= 0) {
    state.wind = Math.round((Math.random() * 2 - 1) * 24);
    state.windTimer = 7 + Math.random() * 6;
    if (Math.abs(state.wind) > 14) popup('CROSSWIND GUST!', '#ffc857');
  }
  const turnRate = state.roll * 26 * clamp(state.speed / 110, 0.4, 1.3);
  state.heading = (state.heading + turnRate * dt + 360) % 360;
  state.x += (state.roll * state.speed * 0.62 + state.wind * 0.55) * dt;
  state.x = clamp(state.x, -620, 620);
  state.dist += state.speed * 0.514 * dt; // knots -> metres per second

  // --- Consumables ------------------------------------------------------------
  state.fuel = Math.max(0, state.fuel - dt * (0.32 + state.throttle * 0.85));

  updateRings(dt);
  updateCargo(dt, pilot);
  updateTerrainHits(dt);
  updateLanding(dt);

  for (const pop of state.popups) pop.age += dt;
  state.popups = state.popups.filter((p) => p.age < 1.7);
  state.shake = Math.max(0, state.shake - dt * 2.4);
  audio.update(state.throttle, state.speed, true);
}

function updateRings(dt) {
  void dt;
  if (state.phase !== 'rings') return;
  const ring = world.rings[state.nextRing];
  if (!ring) { setPhase('cargo'); return; }
  if (state.dist >= ring.z) {
    const dx = Math.abs(state.x - ring.x);
    const dAlt = Math.abs(state.alt - ring.alt) * 0.3048;
    const off = Math.hypot(dx, dAlt);
    if (off <= FLIGHT.ringRadius) {
      ring.state = 'hit';
      state.ringsHit++;
      state.combo++;
      const centreBonus = Math.round((1 - off / FLIGHT.ringRadius) * 120);
      const gained = 200 + centreBonus + (state.combo - 1) * 40;
      state.score += gained;
      popup(off < 16 ? `DEAD CENTRE! +${gained}` : `RING! +${gained}`, off < 16 ? '#7dfcd4' : '#ffe9a8', off < 16);
      audio.ring(state.combo);
      burst(ring.x, ring.alt, ring.z);
    } else {
      ring.state = 'missed';
      state.combo = 0;
      popup('MISSED THE RING', '#ff9d9d');
      audio.miss();
    }
    state.nextRing++;
    if (state.nextRing >= world.rings.length) setPhase('cargo');
  }
}

function burst(x, alt, z) {
  for (let i = 0; i < 26; i++) {
    state.particles.push({
      x, alt, z,
      vx: (Math.random() * 2 - 1) * 46,
      valt: (Math.random() * 2 - 1) * 320,
      vz: (Math.random() * 2 - 1) * 30,
      age: 0, hue: [45, 160, 12, 200][i % 4],
    });
  }
}

function updateCargo(dt, pilot) {
  if (state.phase === 'cargo' && pilot.drop && state.cargoLoaded) {
    state.cargoLoaded = false;
    state.crates.push({
      x: state.x, alt: state.alt, z: state.dist + 30,
      vz: state.speed * 0.514, vx: state.roll * 18, valt: 0,
    });
    popup('CARGO AWAY!', '#ffe9a8');
    audio.drop();
  }
  for (const crate of state.crates) {
    crate.valt = Math.max(crate.valt - 620 * dt, -520); // parachute terminal sink
    crate.alt += (crate.valt / 60) * dt;
    crate.z += crate.vz * dt;
    crate.vz = Math.max(crate.vz - 26 * dt, 4);
    crate.x += (crate.vx + state.wind * 0.4) * dt;
    if (crate.alt <= 4 && !crate.landed) {
      crate.landed = true;
      const pad = world.pads.find((p) => p.state === 'waiting');
      const off = pad ? Math.hypot(crate.x - pad.x, (crate.z - pad.z) * 0.8) : 9999;
      if (pad && off < 150) {
        pad.state = 'delivered';
        pad.score = Math.round(520 - off * 2.6);
        state.cargoHit++;
        state.score += pad.score;
        popup(off < 45 ? `BULLSEYE DROP! +${pad.score}` : `DELIVERED! +${pad.score}`, '#7dfcd4', off < 45);
        audio.cargoHit(off < 45);
        burst(pad.x, 90, pad.z);
      } else {
        if (pad) pad.state = 'splashed';
        popup('SPLASHED IN THE SEA…', '#ff9d9d');
        audio.miss();
      }
      const remaining = world.pads.filter((p) => p.state === 'waiting').length;
      if (remaining > 0) {
        state.cargoLoaded = true;
        popup('NEXT CRATE LOADED', '#ffe9a8');
      } else {
        setPhase('landing');
      }
    }
  }
  state.crates = state.crates.filter((c) => !c.landed || state.dist - c.z < 500);
  // Flew far past a pad without dropping: that delivery is lost.
  if (state.phase === 'cargo') {
    const pad = world.pads.find((p) => p.state === 'waiting');
    if (pad && state.dist > pad.z + 1500) {
      pad.state = 'splashed';
      state.cargoLoaded = world.pads.some((p) => p.state === 'waiting');
      popup('PAD LEFT BEHIND…', '#ff9d9d');
      if (!state.cargoLoaded) setPhase('landing');
    }
  }
}

function updateTerrainHits(dt) {
  // Water and island peaks bite the hull; a gentle scrape warns, hard hits cost.
  let scrape = 0;
  if (state.alt < 30) scrape = 26;
  for (const f of world.features) {
    const dz = Math.abs(f.z - state.dist);
    if (dz < 130 && Math.abs(f.x - state.x) < 150 * f.size && state.alt < f.height) {
      scrape = Math.max(scrape, 20);
    }
  }
  if (scrape > 0 && state.phase !== 'landing') {
    state.hull -= scrape * dt;
    state.shake = Math.min(1, state.shake + dt * 3);
    if (Math.random() < dt * 6) audio.scrape();
    if (state.hull <= 0) {
      state.hull = 0;
      endSortie('crashed', 'The airframe gave up over the archipelago.');
      return;
    }
    state.alt = Math.max(state.alt, 46);
  }
  if (state.alt <= 2 && state.phase !== 'landing') {
    endSortie('crashed', 'You ditched in the sunset sea.');
  }
}

function updateLanding(dt) {
  void dt;
  if (state.phase !== 'landing' || state.screen !== 'flying') return;
  const r = world.runway;
  const overStrip = state.dist > r.z - 60 && state.dist < r.z + r.length;
  const aligned = Math.abs(state.x - r.x) < r.width / 2;
  if (overStrip && aligned && state.alt <= 14) {
    const gentle = state.vspeed > -520;
    const slowEnough = state.speed < 102;
    if (gentle && slowEnough) {
      state.score += 600 + Math.round((102 - state.speed) * 4) + Math.round((520 + state.vspeed) * 0.4);
      endSortie('landed', state.speed < 78 && state.vspeed > -260
        ? 'A greaser! The village cheers from the terminal.'
        : 'Touchdown! A little firm, but home safe.');
    } else if (!gentle) {
      endSortie('crashed', 'You slammed the strip and folded the gear.');
    } else {
      popup('TOO FAST — GO AROUND!', '#ff5d5d', true);
      state.alt = 60;
      state.vspeed = 320;
      state.hull -= 12;
    }
    return;
  }
  if (state.dist > r.z + r.length + 900) {
    // Overshot: circle back for another approach, at a fuel cost.
    state.dist = r.z - 2600;
    state.alt = Math.max(state.alt, 520);
    state.fuel = Math.max(0, state.fuel - 6);
    popup('GO AROUND — LINE UP AGAIN', '#ffc857', true);
  }
  if (state.alt <= 2 && !overStrip) {
    endSortie('crashed', aligned ? 'Short of the strip, into the shallows.' : 'Down beside the runway, in the palms.');
  }
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.alt += (p.valt / 60) * dt;
    p.valt -= 240 * dt;
    p.z += p.vz * dt;
  }
  state.particles = state.particles.filter((p) => p.age < 1.4);
}

function drawParticles() {
  for (const p of state.particles) {
    const z = p.z - state.dist;
    if (z < 4) continue;
    const scale = 620 / z;
    const x = 640 + (p.x - state.x) * scale;
    const y = 300 + (state.alt - p.alt) * 0.3048 * scale;
    ctx.globalAlpha = clamp(1 - p.age / 1.4, 0, 1);
    ctx.fillStyle = `hsl(${p.hue} 95% 68%)`;
    ctx.beginPath();
    ctx.arc(x, y, clamp(5 * scale, 1.4, 6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// --- Screens ------------------------------------------------------------------
function drawTitle(time) {
  // Live autopilot backdrop: the plane cruises while the title sits over it.
  state.dist += 46 * 0.016;
  state.roll = Math.sin(time * 0.5) * 0.24;
  state.alt = 760 + Math.sin(time * 0.7) * 60;
  if (state.dist > 5200) state.dist = 200;
  drawScene(ctx, state, world, time);
  drawPlane(ctx, state, time);

  const x = 64, y = 56, w = 520, h = 596;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 22);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(24,14,54,0.88)');
  g.addColorStop(1, 'rgba(74,24,64,0.88)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,200,87,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = P.hudAmber;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('✈  THE EVENING POST RUN', x + 36, y + 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 62px system-ui, sans-serif';
  ctx.fillText('SENJA', x + 34, y + 116);
  ctx.fillText('ARCHIPELAGO', x + 34, y + 176);
  ctx.fillStyle = '#ffd9c2';
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText('Courier of the Rings', x + 38, y + 212);
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '17px system-ui, sans-serif';
  const lines = [
    'Thread the festival rings over the islands,',
    'parachute cargo onto the lit pads, then land',
    'on the home strip before dark — mind the',
    'fuel, the crosswind and the volcano.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 38, y + 252 + i * 25));

  let cy = y + 366;
  ctx.font = '15px system-ui, sans-serif';
  for (const [key, what] of CONTROLS) {
    ctx.fillStyle = P.hud;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(key, x + 38, cy);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(what, x + 228, cy);
    cy += 23;
  }
  const pulse = 0.72 + 0.28 * Math.sin(time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = P.hudAmber;
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText('PRESS ANY KEY / CLICK TO FLY', x + 38, y + h - 26);
  ctx.globalAlpha = 1;
  if (state.best > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`Best sortie: ${state.best}`, x + 38, y + 30);
  }
}

function drawEnd(time) {
  drawScene(ctx, state, world, time);
  if (state.screen === 'landed') drawPlane(ctx, state, time);
  ctx.fillStyle = 'rgba(12,8,32,0.55)';
  ctx.fillRect(0, 0, W, H);
  const w = 620, h = 470, x = (W - w) / 2, y = (H - h) / 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 22);
  ctx.fillStyle = 'rgba(16,20,44,0.92)';
  ctx.fill();
  ctx.strokeStyle = state.screen === 'landed' ? 'rgba(125,252,212,0.7)' : 'rgba(255,93,93,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = state.screen === 'landed' ? P.hud : P.hudRed;
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText(state.screen === 'landed' ? 'SORTIE COMPLETE' : 'SORTIE LOST', W / 2, y + 70);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText(state.endReason, W / 2, y + 108);
  const rows = [
    ['Festival rings', `${state.ringsHit} / ${world.rings.length}`],
    ['Cargo delivered', `${state.cargoHit} / ${world.pads.length}`],
    ['Flight time', `${Math.floor(state.elapsed / 60)}:${String(Math.floor(state.elapsed % 60)).padStart(2, '0')}`],
    ['Fuel remaining', `${Math.round(state.fuel)}%`],
    ['Hull remaining', `${Math.round(state.hull)}%`],
  ];
  if (state.bonuses && state.screen === 'landed') {
    rows.push(['Time + fuel + hull bonus', `+${state.bonuses.timeBonus + state.bonuses.fuelBonus + state.bonuses.hullBonus}`]);
  }
  ctx.font = '19px system-ui, sans-serif';
  rows.forEach(([label, value], i) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(label, x + 90, y + 160 + i * 34);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(value, x + w - 90, y + 160 + i * 34);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = P.hudAmber;
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(`SCORE ${state.score}`, W / 2, y + h - 92);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(state.grade, W / 2, y + h - 58);
  const pulse = 0.72 + 0.28 * Math.sin(time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = P.hud;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('PRESS ANY KEY TO FLY AGAIN', W / 2, y + h - 24);
  ctx.globalAlpha = 1;
}

function drawPaused() {
  ctx.fillStyle = 'rgba(12,8,32,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText('PAUSED', W / 2, H / 2 - 10);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = P.hud;
  ctx.fillText('Press P to resume · the sunset waits for no pilot', W / 2, H / 2 + 34);
}

// --- Screenshot poses: real game states, frozen for the camera ---------------
function applyShotPose(name) {
  world = buildWorld();
  state = freshState();
  state.screen = 'flying';
  if (name === 'cover') {
    state.dist = world.rings[0].z - 430; state.x = world.rings[0].x - 26; state.alt = world.rings[0].alt + 30; state.speed = 128;
    state.roll = 0.22; state.heading = 48; state.nextRing = 0;
    state.score = 0; state.elapsed = 18;
  } else if (name === 'rings') {
    state.dist = world.rings[2].z - 520;
    state.x = world.rings[2].x - 40; state.alt = world.rings[2].alt + 60;
    state.speed = 142; state.roll = -0.3; state.heading = 36;
    state.nextRing = 2; state.ringsHit = 2; state.combo = 2; state.score = 860;
    state.elapsed = 64; world.rings[0].state = 'hit'; world.rings[1].state = 'hit';
    burst(world.rings[1].x, world.rings[1].alt, world.rings[1].z + 300);
    popup('DEAD CENTRE! +320', '#7dfcd4', true);
  } else if (name === 'cargo') {
    setPhase('cargo');
    state.phaseIndex = 1;
    state.dist = world.pads[0].z - 640;
    state.x = world.pads[0].x - 24; state.alt = 560; state.speed = 104;
    state.roll = 0.14; state.heading = 55; state.ringsHit = 7; state.score = 2480;
    state.elapsed = 132; state.fuel = 63;
    world.rings.forEach((r, i) => { r.state = i < 7 ? 'hit' : 'missed'; });
    state.crates.push({ x: state.x + 95, alt: 390, z: state.dist + 300, vz: 30, vx: 0, valt: -300 });
  } else if (name === 'landing') {
    setPhase('landing');
    state.phaseIndex = 2;
    state.dist = world.runway.z - 520;
    state.x = 10; state.alt = 150; state.speed = 86; state.throttle = 0.3;
    state.roll = -0.08; state.heading = 44; state.pitchVis = -0.24; state.vspeed = -380;
    state.ringsHit = 7; state.cargoHit = 2; state.score = 3560;
    state.elapsed = 196; state.fuel = 38; state.hull = 88;
    world.rings.forEach((r, i) => { r.state = i < 7 ? 'hit' : 'missed'; });
    world.pads.forEach((p) => { p.state = 'delivered'; });
  } else if (name === 'title') {
    state.screen = 'title';
    state.dist = 900;
  }
  state.popups.forEach((p) => { p.age = 0.25; });
}

let last = performance.now();
let shotTime = 12.4;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  const time = shot ? shotTime : now / 1000;
  const pilot = input.read();

  if (shot) {
    // Frozen pose, gently alive: prop, lights and water still move.
    shotTime += dt * 0.35;
    drawScene(ctx, state, world, time);
    drawParticles();
    drawPlane(ctx, state, time);
    if (state.screen === 'flying') drawHud(ctx, state, world, time);
    if (state.screen === 'title') drawTitle(time);
    return;
  }

  if (state.screen === 'title') {
    drawTitle(time);
    if (pilot.anyKey) startSortie();
    return;
  }
  if (state.screen === 'landed' || state.screen === 'crashed') {
    drawEnd(time);
    audio.update(0, 0, false);
    if (pilot.anyKey) startSortie();
    return;
  }
  if (pilot.pause) {
    state.screen = state.screen === 'paused' ? 'flying' : 'paused';
  }
  if (pilot.camera) {
    state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
    popup(state.camera === 'cockpit' ? 'COCKPIT VIEW' : 'CHASE VIEW', '#7dfcd4');
  }
  if (state.screen === 'paused') {
    drawScene(ctx, state, world, time);
    drawPlane(ctx, state, time);
    drawHud(ctx, state, world, time);
    drawPaused();
    audio.update(0, 0, false);
    return;
  }

  update(dt, pilot);
  updateParticles(dt);
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() * 2 - 1) * state.shake * 7, (Math.random() * 2 - 1) * state.shake * 5);
  }
  drawScene(ctx, state, world, time);
  drawParticles();
  drawPlane(ctx, state, time);
  ctx.restore();
  drawHud(ctx, state, world, time);
  // Damage vignette when the hull is hurting.
  if (state.hull < 45) {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.85);
    g.addColorStop(0, 'rgba(180,20,20,0)');
    g.addColorStop(1, `rgba(180,20,20,${0.34 * (1 - state.hull / 45)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
}

if (shot) applyShotPose(shot);
requestAnimationFrame(frame);
