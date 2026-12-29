// Procedural WebAudio soundscape: diesel engine, wind/tyres, horn, indicators, UI chimes.
export class GameAudio {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.volume = 0.7;
    this.engineOn = false;
    this.hornOn = false;
    this._lastTick = 0;
  }

  init() {
    if (this.ready) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      const ctx = this.ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(ctx.destination);

      // --- Engine: two detuned oscillators through a low-pass ---
      this.engGain = ctx.createGain();
      this.engGain.gain.value = 0;
      this.engFilter = ctx.createBiquadFilter();
      this.engFilter.type = 'lowpass';
      this.engFilter.frequency.value = 320;
      this.engFilter.Q.value = 1.2;
      this.engGain.connect(this.engFilter);
      this.engFilter.connect(this.master);

      this.osc1 = ctx.createOscillator();
      this.osc1.type = 'sawtooth';
      this.osc1.frequency.value = 42;
      this.osc2 = ctx.createOscillator();
      this.osc2.type = 'square';
      this.osc2.frequency.value = 21;
      this.osc3 = ctx.createOscillator();
      this.osc3.type = 'triangle';
      this.osc3.frequency.value = 84;
      const g1 = ctx.createGain(); g1.gain.value = 0.42;
      const g2 = ctx.createGain(); g2.gain.value = 0.3;
      const g3 = ctx.createGain(); g3.gain.value = 0.16;
      this.osc1.connect(g1); g1.connect(this.engGain);
      this.osc2.connect(g2); g2.connect(this.engGain);
      this.osc3.connect(g3); g3.connect(this.engGain);
      this.osc1.start(); this.osc2.start(); this.osc3.start();

      // --- Tyre / wind noise ---
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noise = ctx.createBufferSource();
      this.noise.buffer = buf;
      this.noise.loop = true;
      this.noiseFilter = ctx.createBiquadFilter();
      this.noiseFilter.type = 'bandpass';
      this.noiseFilter.frequency.value = 600;
      this.noiseFilter.Q.value = 0.6;
      this.noiseGain = ctx.createGain();
      this.noiseGain.gain.value = 0;
      this.noise.connect(this.noiseFilter);
      this.noiseFilter.connect(this.noiseGain);
      this.noiseGain.connect(this.master);
      this.noise.start();

      // --- Horn ---
      this.hornGain = ctx.createGain();
      this.hornGain.gain.value = 0;
      const hf = ctx.createBiquadFilter();
      hf.type = 'lowpass'; hf.frequency.value = 1600;
      this.hornGain.connect(hf); hf.connect(this.master);
      this.horn1 = ctx.createOscillator(); this.horn1.type = 'sawtooth'; this.horn1.frequency.value = 352;
      this.horn2 = ctx.createOscillator(); this.horn2.type = 'sawtooth'; this.horn2.frequency.value = 440;
      const hg1 = ctx.createGain(); hg1.gain.value = 0.4;
      const hg2 = ctx.createGain(); hg2.gain.value = 0.34;
      this.horn1.connect(hg1); hg1.connect(this.hornGain);
      this.horn2.connect(hg2); hg2.connect(this.hornGain);
      this.horn1.start(); this.horn2.start();

      this.ready = true;
    } catch (err) {
      console.warn('Audio unavailable', err);
    }
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master && !this.muted) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
  }

  setEngine(on) {
    this.engineOn = on;
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    if (!on) {
      this.engGain.gain.setTargetAtTime(0, t, 0.2);
      this.noiseGain.gain.setTargetAtTime(0, t, 0.2);
    }
  }

  // rpm 600..2200, throttle 0..1, speedKmh, offroad
  updateEngine(rpm, throttle, speedKmh, offroad) {
    if (!this.ready || !this.engineOn) return;
    const t = this.ctx.currentTime;
    const norm = Math.max(0, Math.min(1, (rpm - 600) / 1600));
    const f = 36 + norm * 68 + throttle * 7;
    this.osc1.frequency.setTargetAtTime(f, t, 0.05);
    this.osc2.frequency.setTargetAtTime(f * 0.5, t, 0.06);
    this.osc3.frequency.setTargetAtTime(f * 2.01, t, 0.05);
    this.engFilter.frequency.setTargetAtTime(240 + norm * 680 + throttle * 420, t, 0.08);
    const load = 0.035 + throttle * 0.075 + norm * 0.025;
    this.engGain.gain.setTargetAtTime(load, t, 0.08);
    const sp = Math.min(1, speedKmh / 100);
    this.noiseFilter.frequency.setTargetAtTime(480 + sp * 900 + (offroad ? -200 : 0), t, 0.15);
    this.noiseGain.gain.setTargetAtTime(sp * 0.055 + (offroad ? 0.03 : 0), t, 0.15);
  }

  setHorn(on) {
    if (!this.ready) return;
    if (on === this.hornOn) return;
    this.hornOn = on;
    this.hornGain.gain.setTargetAtTime(on ? 0.16 : 0, this.ctx.currentTime, on ? 0.015 : 0.06);
  }

  // short synthesised blip
  blip(freq = 660, dur = 0.08, type = 'sine', vol = 0.12, delay = 0) {
    if (!this.ready || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }

  indicatorTick(side) {
    if (!this.ready) return;
    // two quick relay clicks
    this.blip(side === 'left' ? 880 : 980, 0.035, 'square', 0.035);
    this.blip(side === 'left' ? 620 : 700, 0.04, 'square', 0.025, 0.07);
  }

  click() { this.blip(1120, 0.045, 'triangle', 0.05); }
  denied() {
    this.blip(220, 0.1, 'square', 0.05);
    this.blip(170, 0.13, 'square', 0.05, 0.1);
  }
  chime() {
    this.blip(523.25, 0.28, 'sine', 0.13, 0.0);
    this.blip(659.25, 0.28, 'sine', 0.12, 0.11);
    this.blip(783.99, 0.4, 'sine', 0.13, 0.22);
    this.blip(1046.5, 0.55, 'sine', 0.1, 0.36);
  }
  warn() {
    this.blip(740, 0.1, 'square', 0.035);
    this.blip(740, 0.1, 'square', 0.035, 0.16);
  }
}
