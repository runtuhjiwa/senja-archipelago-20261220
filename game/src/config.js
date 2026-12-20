// Senja Archipelago — shared constants, palette and the sortie plan.
export const W = 1280;
export const H = 720;
export const HORIZON = 300;

export const PALETTE = {
  skyTop: '#2b1b5e', skyMid: '#8a3b78', skyLow: '#f2762e', sun: '#ffd98a',
  seaFar: '#7a3f6d', seaNear: '#173a5e', seaSpark: '#ffb36b',
  sand: '#f2d492', grass: '#3f9e5f', grassDark: '#256b46', terrace: '#7fd069',
  rock: '#5b4a68', rockLit: '#8a6d8f', cloud: '#ffd9c2', cloudShade: '#c96f8e',
  hull: '#f4f1e8', hullShade: '#c9c2b4', accent: '#e63b2e', teal: '#128091',
  ink: '#14213d', hud: '#7dfcd4', hudAmber: '#ffc857', hudRed: '#ff5d5d',
  panel: 'rgba(10, 18, 38, 0.72)', panelEdge: 'rgba(125, 252, 212, 0.55)',
};

export const FLIGHT = {
  maxSpeed: 185,        // knots
  stallSpeed: 58,
  cruiseThrottle: 0.62,
  maxAltitude: 2400,    // feet
  ringRadius: 58,       // metres of lateral/vertical slack through a ring
  ringSpacing: 950,     // metres between rings
  ringsInSortie: 8,
  cargoDrops: 2,
  startFuel: 100,
  startHull: 100,
};

// One sortie, three different jobs: thread the festival rings, parachute
// cargo onto island pads, then bring the little courier home to the strip.
export const SORTIE = [
  { phase: 'rings',   label: 'THREAD THE FESTIVAL RINGS', goal: 'Fly through every glowing ring' },
  { phase: 'cargo',   label: 'DROP THE CARGO',            goal: 'Press SPACE over the lit pad — lead your drop!' },
  { phase: 'landing', label: 'BRING HER HOME',            goal: 'Line up with the runway, slow down, touch down gently' },
];

export const CONTROLS = [
  ['Mouse / ← → / A D', 'bank & turn'],
  ['↑ ↓', 'climb / descend'],
  ['W S / SHIFT CTRL', 'throttle up / down'],
  ['SPACE', 'drop cargo'],
  ['C', 'camera: chase / cockpit'],
  ['P', 'pause'],
];

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;
