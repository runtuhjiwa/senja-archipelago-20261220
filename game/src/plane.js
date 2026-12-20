// The courier plane, drawn as layered vector shapes from a chase camera:
// tapered fuselage, dihedral wings, spinning prop blur, lit canopy,
// blinking nav lights and the cargo crate slung under the belly.
import { PALETTE as P, TAU } from './config.js';

export function drawPlane(ctx, state, time) {
  const cx = 640 + state.roll * 30;
  const cy = 548 - state.pitchVis * 26 + Math.sin(time * 2.1) * 3;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.roll * 0.55);
  const s = state.camera === 'cockpit' ? 2.6 : 0.9;
  ctx.scale(s, s * 0.8); // chase camera foreshortening
  if (state.camera === 'cockpit') ctx.translate(0, 190);

  drawShadowHint(ctx, state);
  drawWings(ctx, state, time);
  drawTail(ctx);
  drawFuselage(ctx, state, time);
  if (state.cargoLoaded) drawCargoCrate(ctx);
  drawPropBlur(ctx, state, time);
  drawNavLights(ctx, time);
  ctx.restore();
}

function drawShadowHint(ctx, state) {
  // Soft contact glow under the belly keeps the plane seated in the scene.
  const g = ctx.createRadialGradient(0, 46, 4, 0, 46, 150);
  g.addColorStop(0, 'rgba(20,10,40,0.35)');
  g.addColorStop(1, 'rgba(20,10,40,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 46, 170, 34, 0, 0, TAU);
  ctx.fill();
  void state;
}

function wingPath(ctx, dir, lift) {
  ctx.beginPath();
  ctx.moveTo(dir * 26, -6);
  ctx.lineTo(dir * 238, -26 - lift);
  ctx.quadraticCurveTo(dir * 258, -30 - lift, dir * 256, -16 - lift);
  ctx.lineTo(dir * 240, 6 - lift * 0.6);
  ctx.lineTo(dir * 34, 26);
  ctx.closePath();
}

function drawWings(ctx, state, time) {
  const flex = Math.sin(time * 3.2) * 2 + state.roll * 6;
  for (const dir of [-1, 1]) {
    wingPath(ctx, dir, flex * dir * 0.4 + 4);
    const g = ctx.createLinearGradient(0, -34, 0, 30);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, P.hull);
    g.addColorStop(1, P.hullShade);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,33,61,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Sunset-red tip band + teal cheatline along the trailing edge.
    ctx.save();
    wingPath(ctx, dir, flex * dir * 0.4 + 4);
    ctx.clip();
    ctx.fillStyle = P.accent;
    ctx.fillRect(dir > 0 ? 196 : -262, -44, 66, 84);
    ctx.fillStyle = P.teal;
    ctx.beginPath();
    ctx.moveTo(dir * 30, 20);
    ctx.lineTo(dir * 244, -2);
    ctx.lineTo(dir * 244, 6);
    ctx.lineTo(dir * 34, 27);
    ctx.closePath();
    ctx.fill();
    // Aileron hinge line.
    ctx.strokeStyle = 'rgba(20,33,61,0.28)';
    ctx.beginPath();
    ctx.moveTo(dir * 120, -16);
    ctx.lineTo(dir * 128, 12);
    ctx.stroke();
    ctx.restore();
  }
}

function drawTail(ctx) {
  // Horizontal stabiliser.
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 10, 66);
    ctx.lineTo(dir * 96, 52);
    ctx.lineTo(dir * 100, 66);
    ctx.lineTo(dir * 16, 84);
    ctx.closePath();
    ctx.fillStyle = P.hullShade;
    ctx.fill();
    ctx.fillStyle = P.accent;
    ctx.beginPath();
    ctx.moveTo(dir * 76, 56);
    ctx.lineTo(dir * 96, 52);
    ctx.lineTo(dir * 100, 66);
    ctx.lineTo(dir * 80, 70);
    ctx.closePath();
    ctx.fill();
  }
  // Vertical fin with the Senja sun roundel.
  ctx.beginPath();
  ctx.moveTo(-7, 88);
  ctx.quadraticCurveTo(-9, 18, 2, -2);
  ctx.quadraticCurveTo(14, 22, 12, 88);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, 0, 90);
  g.addColorStop(0, P.accent);
  g.addColorStop(1, '#b02a20');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(2, 44, 11, 0, TAU);
  ctx.fillStyle = '#ffd98a';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(2, 44, 6.5, 0, TAU);
  ctx.fillStyle = '#f2762e';
  ctx.fill();
}

function drawFuselage(ctx, state, time) {
  // Body: nose away from camera (up-screen), tail toward us.
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, '#a89f8d');
  body.addColorStop(0.28, P.hull);
  body.addColorStop(0.5, '#ffffff');
  body.addColorStop(0.74, P.hull);
  body.addColorStop(1, '#9a917e');
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.quadraticCurveTo(30, -104, 34, -52);
  ctx.quadraticCurveTo(36, 6, 24, 58);
  ctx.quadraticCurveTo(14, 96, 0, 100);
  ctx.quadraticCurveTo(-14, 96, -24, 58);
  ctx.quadraticCurveTo(-36, 6, -34, -52);
  ctx.quadraticCurveTo(-30, -104, 0, -118);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,33,61,0.3)';
  ctx.stroke();

  // Teal cheatline sweeping to the tail.
  ctx.beginPath();
  ctx.moveTo(-33, -18);
  ctx.quadraticCurveTo(0, 2, 33, -18);
  ctx.lineTo(30, -2);
  ctx.quadraticCurveTo(0, 18, -30, -2);
  ctx.closePath();
  ctx.fillStyle = P.teal;
  ctx.fill();

  // Canopy glass catching the sunset, pilot silhouette inside.
  const glass = ctx.createLinearGradient(0, -96, 0, -30);
  glass.addColorStop(0, '#ffe3ae');
  glass.addColorStop(0.45, '#7fb6c9');
  glass.addColorStop(1, '#1d4e63');
  ctx.beginPath();
  ctx.ellipse(0, -62, 19, 36, 0, 0, TAU);
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,33,61,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -52, 8.5, 0, TAU);
  ctx.fillStyle = 'rgba(20,33,61,0.85)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -36, 11, 8, 0, 0, TAU);
  ctx.fill();
  // Canopy frame + glint.
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(-6, -74, 6, 15, -0.35, Math.PI * 0.9, Math.PI * 1.7);
  ctx.stroke();

  // Exhaust puffs drifting past the tail when the throttle is up.
  if (state.throttle > 0.35) {
    for (let i = 0; i < 5; i++) {
      const t = (time * 1.6 + i / 5) % 1;
      ctx.beginPath();
      ctx.arc((i % 2 ? 1 : -1) * (16 + t * 26), 66 + t * 58, 4 + t * 11, 0, TAU);
      ctx.fillStyle = `rgba(255,240,225,${0.16 * (1 - t)})`;
      ctx.fill();
    }
  }
}

function drawCargoCrate(ctx) {
  ctx.save();
  ctx.translate(0, 44);
  ctx.fillStyle = '#a9743f';
  ctx.fillRect(-17, -6, 34, 26);
  ctx.strokeStyle = '#6e4a26';
  ctx.lineWidth = 2;
  ctx.strokeRect(-17, -6, 34, 26);
  ctx.beginPath();
  ctx.moveTo(-17, -6); ctx.lineTo(17, 20);
  ctx.moveTo(17, -6); ctx.lineTo(-17, 20);
  ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.fillRect(-8, 2, 16, 9);
  ctx.fillStyle = P.accent;
  ctx.font = 'bold 7px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SENJA', 0, 9);
  ctx.restore();
}

function drawPropBlur(ctx, state, time) {
  const spin = 0.25 + state.throttle * 0.75;
  ctx.save();
  ctx.translate(0, -116);
  const disc = ctx.createRadialGradient(0, 0, 6, 0, 0, 74);
  disc.addColorStop(0, 'rgba(30,30,40,0)');
  disc.addColorStop(0.78, `rgba(30,30,40,${0.10 + spin * 0.10})`);
  disc.addColorStop(0.96, `rgba(30,30,40,${0.22 + spin * 0.16})`);
  disc.addColorStop(1, 'rgba(30,30,40,0)');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.ellipse(0, 0, 76, 30, 0, 0, TAU);
  ctx.fill();
  // Two blade ghosts sweeping the disc.
  for (let i = 0; i < 2; i++) {
    const a = time * (14 + state.throttle * 30) + i * Math.PI;
    ctx.save();
    ctx.rotate(a);
    ctx.scale(1, 0.4);
    ctx.fillStyle = `rgba(25,25,35,${0.35 * spin})`;
    ctx.beginPath();
    ctx.ellipse(0, -44, 7, 42, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, TAU);
  ctx.fillStyle = P.accent;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-3, -3, 3, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fill();
  ctx.restore();
}

function drawNavLights(ctx, time) {
  const blink = (time % 1.4) < 0.12;
  const glow = (x, y, color, r) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, TAU); ctx.fill();
  };
  glow(-252, -18, 'rgba(255,60,60,0.9)', 5);   // port red
  glow(252, -18, 'rgba(60,255,140,0.9)', 5);   // starboard green
  if (blink) glow(0, 96, 'rgba(255,255,255,0.95)', 6); // tail strobe
}
