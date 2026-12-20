// Keyboard, mouse and touch steering, normalised into one pilot intent:
// bank (-1..1), pitch (-1..1, positive climbs), throttleDelta, drop, camera.
import { clamp } from './config.js';

export class PilotInput {
  constructor(canvas) {
    this.keys = new Set();
    this.mouseX = 0;      // -1..1 from screen centre
    this.mouseY = 0;
    this.mouseSeen = false;
    this.touch = null;
    this.dropQueued = false;
    this.cameraQueued = false;
    this.pauseQueued = false;
    this.anyKeyQueued = false;

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) {
        this.anyKeyQueued = true;
        if (k === ' ') this.dropQueued = true;
        if (k === 'c') this.cameraQueued = true;
        if (k === 'p' || k === 'escape') this.pauseQueued = true;
      }
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
      this.mouseY = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
      this.mouseSeen = true;
    });
    canvas.addEventListener('mousedown', () => { this.anyKeyQueued = true; });
    canvas.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      this.touch = { x: t.clientX, y: t.clientY };
      this.anyKeyQueued = true;
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      const t = e.touches[0];
      const r = canvas.getBoundingClientRect();
      this.mouseX = clamp(((t.clientX - r.left) / r.width) * 2 - 1, -1, 1);
      this.mouseY = clamp(((t.clientY - r.top) / r.height) * 2 - 1, -1, 1);
      this.mouseSeen = true;
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchend', () => { this.touch = null; });
  }

  read() {
    const k = this.keys;
    let bank = 0, pitch = 0, throttleDelta = 0;
    if (k.has('arrowleft') || k.has('a')) bank -= 1;
    if (k.has('arrowright') || k.has('d')) bank += 1;
    if (k.has('arrowup')) pitch += 1;
    if (k.has('arrowdown')) pitch -= 1;
    if (k.has('w') || k.has('shift')) throttleDelta += 1;
    if (k.has('s') || k.has('control')) throttleDelta -= 1;
    // Mouse steers when the keys are quiet: right of centre banks right,
    // above centre climbs. A dead zone keeps straight flight hands-off.
    if (bank === 0 && this.mouseSeen && Math.abs(this.mouseX) > 0.08) {
      bank = clamp((Math.abs(this.mouseX) - 0.08) / 0.55, 0, 1) * Math.sign(this.mouseX);
    }
    if (pitch === 0 && this.mouseSeen && Math.abs(this.mouseY) > 0.1) {
      pitch = clamp((Math.abs(this.mouseY) - 0.1) / 0.55, 0, 1) * -Math.sign(this.mouseY);
    }
    const out = {
      bank, pitch, throttleDelta,
      drop: this.dropQueued,
      camera: this.cameraQueued,
      pause: this.pauseQueued,
      anyKey: this.anyKeyQueued,
    };
    this.dropQueued = this.cameraQueued = this.pauseQueued = this.anyKeyQueued = false;
    return out;
  }
}
