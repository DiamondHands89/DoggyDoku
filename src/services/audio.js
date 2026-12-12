// Procedural sound effects via WebAudio — no audio assets to ship or license.
// Dogs land with a soft "boop" that climbs a pentatonic scale as the board
// fills, blanks tick, mistakes whimper, and a win plays a happy arpeggio.

const PENTATONIC = [0, 2, 4, 7, 9];

const noteFreq = (semitonesFromA4) => 440 * Math.pow(2, semitonesFromA4 / 12);

export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.lastTick = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      const delay = this.ctx.createDelay(1);
      delay.delayTime.value = 0.13;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.2;
      const wet = this.ctx.createGain();
      wet.gain.value = 0.22;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;
      this.master.connect(this.ctx.destination);
      this.master.connect(delay);
      delay.connect(lp);
      lp.connect(fb);
      fb.connect(delay);
      lp.connect(wet);
      wet.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(freq, dur, { type = 'sine', vol = 0.15, attack = 0.004, glide = 0, delay = 0 } = {}) {
    if (!this.enabled || !this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (glide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * glide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  /** A little bark: two quick downward chirps. */
  woof(pitch = 0, delay = 0) {
    const f = 330 * Math.pow(2, pitch / 12);
    this.tone(f, 0.09, { type: 'sawtooth', vol: 0.035, glide: 0.55, delay });
    this.tone(f * 1.5, 0.07, { type: 'triangle', vol: 0.05, glide: 0.6, delay });
    this.tone(f * 0.9, 0.1, { type: 'sawtooth', vol: 0.03, glide: 0.5, delay: delay + 0.12 });
    this.tone(f * 1.35, 0.08, { type: 'triangle', vol: 0.045, glide: 0.6, delay: delay + 0.12 });
  }

  /** A dog lands; `step` = dogs on the board, so the board plays a tune. */
  dog(step = 0) {
    const deg = step % PENTATONIC.length, oct = Math.floor(step / PENTATONIC.length) % 2;
    const f = noteFreq(PENTATONIC[deg] + 12 * oct + 3);
    this.tone(f, 0.22, { type: 'triangle', vol: 0.09 });
    this.tone(f * 2, 0.12, { type: 'sine', vol: 0.04, delay: 0.03 });
    this.tone(f * 0.5, 0.18, { type: 'sine', vol: 0.06, glide: 1.5 });
  }

  mark() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastTick < 0.03) return;
    this.lastTick = now;
    this.tone(1200, 0.04, { type: 'sine', vol: 0.035 });
  }

  clear() {
    this.tone(700, 0.05, { type: 'sine', vol: 0.03, glide: 0.7 });
  }

  mistake() {
    this.tone(520, 0.35, { type: 'triangle', vol: 0.08, glide: 0.6 });
    this.tone(390, 0.45, { type: 'sine', vol: 0.06, glide: 0.55, delay: 0.14 });
  }

  gameOver() {
    [0, -3, -7, -12].forEach((s, i) => this.tone(noteFreq(s + 3), 0.4, { type: 'triangle', vol: 0.07, delay: i * 0.15 }));
  }

  win() {
    const seq = [0, 4, 7, 12, 16, 19, 24];
    seq.forEach((s, i) => {
      this.tone(noteFreq(s + 3), 0.6, { vol: 0.1, delay: i * 0.075 });
      this.tone(noteFreq(s + 15), 0.4, { vol: 0.03, type: 'triangle', delay: i * 0.075 });
    });
    this.woof(5, 0.6);
  }

  powerup() {
    [0, 4, 7, 11, 14].forEach((s, i) => this.tone(noteFreq(s + 8), 0.35, { vol: 0.07, delay: i * 0.05 }));
  }

  rewind() {
    [12, 7, 4, 0].forEach((s, i) => this.tone(noteFreq(s + 8), 0.2, { vol: 0.06, type: 'triangle', delay: i * 0.05 }));
    this.tone(noteFreq(20), 0.4, { vol: 0.05, delay: 0.25 });
  }

  dig() {
    for (let i = 0; i < 6; i++) this.tone(900 + i * 120, 0.04, { type: 'square', vol: 0.015, delay: i * 0.04 });
  }

  hint() {
    [0, 7, 12].forEach((s, i) => this.tone(noteFreq(s + 10), 0.3, { vol: 0.07, delay: i * 0.05 }));
  }

  reward() {
    this.tone(1318, 0.09, { type: 'square', vol: 0.025 });
    this.tone(1760, 0.22, { type: 'square', vol: 0.025, delay: 0.07 });
  }

  click() {
    this.tone(880, 0.05, { type: 'sine', vol: 0.05 });
  }

  // ── Squirrel Chase ─────────────────────────────────────────────────────────
  jump() {
    this.tone(380, 0.16, { type: 'sine', vol: 0.07, glide: 1.8 });
  }

  bone() {
    this.tone(1046, 0.08, { type: 'triangle', vol: 0.05 });
    this.tone(1568, 0.12, { type: 'triangle', vol: 0.04, delay: 0.05 });
  }

  bump() {
    this.tone(150, 0.3, { type: 'square', vol: 0.05, glide: 0.5 });
  }
}
