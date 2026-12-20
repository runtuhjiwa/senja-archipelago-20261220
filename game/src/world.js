// The archipelago: deterministic island terrain, festival rings, cargo pads
// and the home runway, all laid out along the flight path in metres.
import { FLIGHT } from './config.js';

// Small seeded RNG so every sortie — and every screenshot — is reproducible.
export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildWorld(seed = 20261220) {
  const rng = makeRng(seed);
  const rings = [];
  for (let i = 0; i < FLIGHT.ringsInSortie; i++) {
    rings.push({
      id: i,
      z: 1400 + i * FLIGHT.ringSpacing,
      x: Math.round((rng() * 2 - 1) * 150),
      alt: Math.round(420 + rng() * 560), // feet
      state: 'waiting', // waiting | hit | missed
      spin: rng() * Math.PI * 2,
    });
  }
  const ringEnd = rings[rings.length - 1].z;
  const pads = [];
  for (let i = 0; i < FLIGHT.cargoDrops; i++) {
    pads.push({
      id: i,
      z: ringEnd + 1900 + i * 2400,
      x: Math.round((rng() * 2 - 1) * 110),
      state: 'waiting', // waiting | delivered | splashed
      score: 0,
    });
  }
  const runwayZ = pads[pads.length - 1].z + 3200;
  return {
    rings,
    pads,
    runway: { z: runwayZ, x: 0, length: 1700, width: 150 },
    totalLength: runwayZ + 1600,
    features: buildFeatures(rng, runwayZ + 2400),
    clouds: buildClouds(rng, runwayZ + 2400),
  };
}

// Islands, volcanoes, villages and lighthouses scattered beside the route.
// kind drives the painter; height (feet) is what the hull can scrape.
function buildFeatures(rng, length) {
  const features = [];
  for (let z = 500; z < length; z += 420 + rng() * 520) {
    const side = rng() < 0.5 ? -1 : 1;
    const roll = rng();
    const kind = roll < 0.42 ? 'island' : roll < 0.62 ? 'terraces' : roll < 0.8 ? 'volcano' : roll < 0.92 ? 'village' : 'lighthouse';
    features.push({
      kind,
      z: Math.round(z),
      x: Math.round(side * (360 + rng() * 520)),
      size: 0.7 + rng() * 0.9,
      height: kind === 'volcano' ? 900 + rng() * 700 : kind === 'lighthouse' ? 260 : 120 + rng() * 180,
      seed: Math.floor(rng() * 1e9),
    });
  }
  // A hero island dead ahead at the start so the first frame reads as terrain.
  features.push({ kind: 'terraces', z: 2600, x: -420, size: 1.15, height: 300, seed: 77 });
  features.push({ kind: 'volcano', z: 5200, x: 680, size: 1.3, height: 1500, seed: 78 });
  features.push({ kind: 'lighthouse', z: 1900, x: 430, size: 0.95, height: 300, seed: 79 });
  return features.sort((a, b) => b.z - a.z);
}

function buildClouds(rng, length) {
  const clouds = [];
  for (let z = 300; z < length; z += 380 + rng() * 500) {
    clouds.push({
      z: Math.round(z),
      x: Math.round((rng() * 2 - 1) * 700),
      alt: Math.round(900 + rng() * 1100),
      size: 0.7 + rng() * 1.3,
      seed: Math.floor(rng() * 1e9),
    });
  }
  return clouds.sort((a, b) => b.z - a.z);
}

// Perspective projection shared by every painter: world (x metres right,
// alt feet, z metres ahead) -> screen point plus a scale for sizing.
export function project(state, x, alt, zAhead) {
  const z = Math.max(zAhead, 1);
  const f = 620; // focal length in pixels at 1280 wide
  const scale = f / z;
  return {
    x: 640 + (x - state.x) * scale - state.roll * 46,
    y: 300 + (state.alt - alt) * 0.3048 * scale + state.pitchVis * 60,
    scale,
    z,
  };
}
