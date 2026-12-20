# Senja Archipelago — Courier of the Rings

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
![rank](https://make.fun/badge/best-flight-game-20261220-1200/runtuhjiwa/senja-archipelago-20261220/rank.svg)
![reward](https://make.fun/badge/best-flight-game-20261220-1200/runtuhjiwa/senja-archipelago-20261220/reward.svg)

A complete flight game for the browser, built for make.fun's
"Make the best flight game" bounty. No build step, no network, no assets:
every island, instrument and engine note is drawn or synthesised in code.

You fly the evening post run over a sunset archipelago in a little courier
plane. One sortie, three jobs:

1. **Thread the festival rings** — eight glowing rings strung between the
   islands. Dead-centre passes and combos score more; a miss breaks the combo.
2. **Drop the cargo** — two crates, two lit island pads. Lead your drop:
   the crate keeps your forward speed, then drifts on its parachute and the
   crosswind. Bullseyes pay best; the sea pays nothing.
3. **Bring her home** — line up with the home strip, slow below 102 knots,
   and touch down gently. Too fast or too steep and it costs you.

Fuel burns with throttle, crosswind gusts shove you sideways, slow flight
stalls, and volcanoes and the sea bite the hull. The HUD is a real
instrument set: compass ribbon, speed and altitude tapes with a stall band,
artificial horizon, throttle/fuel/hull gauges, and a route map that tracks
rings, pads and the runway.

## Controls

| Input | Action |
| --- | --- |
| Mouse / ← → / A D | bank & turn |
| ↑ ↓ | climb / descend |
| W S / SHIFT CTRL | throttle up / down |
| SPACE | drop cargo |
| C | chase / cockpit camera |
| P | pause |

Touch drag steers on mobile. Sound is procedural WebAudio — engine drone
follows the throttle, wind follows airspeed.

## Run it

Serve `game/` with any static server and open `index.html`, or from the
repository root:

```sh
node serve.ts        # http://localhost:8080
```

`main.ts` (Node 22) hands the entry in: it copies `game/` and
`screenshots/` to `/output` and writes `dossier.json` with the vendored
make.fun library. Screenshot poses live behind `?shot=cover|rings|cargo|landing`.

## Source layout

- `game/src/config.js` — constants, palette, the sortie plan
- `game/src/world.js` — seeded archipelago, rings, pads, runway, projection
- `game/src/render.js` — sky, sea, terrain, rings, pads, runway painters
- `game/src/plane.js` — the courier plane, drawn in layered vector shapes
- `game/src/hud.js` — compass, tapes, horizon, gauges, route map, warnings
- `game/src/input.js` — keyboard / mouse / touch pilot intent
- `game/src/audio.js` — synthesised engine, wind and chimes
- `game/src/main.js` — flight model, missions, scoring, screens

MIT licensed. Original idea, art, names and sounds.
