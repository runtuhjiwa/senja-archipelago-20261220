// Procedural WebAudio: engine drone tied to throttle, wind, and event chimes.
// No audio files — everything is synthesised so the game plays fully offline.
export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc2.type = 'square';
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    this.engineOsc2.start();

    // Wind: filtered noise, loudness follows airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.wind = ctx.createBufferSource();
    this.wind.buffer = buffer;
    this.wind.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 700;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    this.wind.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    this.wind.start();
  }

  update(throttle, speed, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 55 + throttle * 95;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(rpm * 1.5 + 3, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(300 + throttle * 900, t, 0.1);
    this.engineGain.gain.setTargetAtTime(flying && !this.muted ? 0.05 + throttle * 0.07 : 0, t, 0.15);
    this.windFilter.frequency.setTargetAtTime(400 + speed * 5, t, 0.2);
    this.windGain.gain.setTargetAtTime(flying && !this.muted ? Math.min(0.09, speed / 2200) : 0, t, 0.2);
  }

  tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  ring(combo) {
    const base = 660 * Math.pow(1.059, Math.min(combo, 8));
    this.tone(base, 0.35, 'sine', 0.18);
    this.tone(base * 1.5, 0.45, 'sine', 0.14, null, 0.07);
  }
  miss() { this.tone(220, 0.3, 'triangle', 0.12, 150); }
  drop() { this.tone(900, 0.7, 'sine', 0.1, 300); }
  cargoHit(perfect) {
    this.tone(523, 0.25, 'triangle', 0.16);
    this.tone(784, 0.35, 'triangle', 0.16, null, 0.1);
    if (perfect) this.tone(1046, 0.5, 'triangle', 0.16, null, 0.2);
  }
  scrape() { this.tone(140, 0.25, 'sawtooth', 0.14, 70); }
  stall() { this.tone(980, 0.16, 'square', 0.05); }
  fanfare() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.16, null, i * 0.13));
  }
  crash() {
    this.tone(90, 0.9, 'sawtooth', 0.22, 38);
    this.tone(55, 1.1, 'square', 0.16, 30, 0.05);
  }
}
