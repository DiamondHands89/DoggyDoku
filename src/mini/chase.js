// Squirrel Chase: a one-tap runner. The dog chases a squirrel through the
// park. Tap to jump (tap again in the air for a second jump), hop over bushes,
// logs, rocks and hydrants, and grab bones: every bone fills the chase meter,
// and a full meter means the dog catches up with the squirrel (big bonus,
// then a new squirrel darts in, a bit faster). One trip ends the run.
//
// Score = metres run + 5 per bone + 50 per squirrel caught.

import { drawRunner } from '../render/dog.js';

const TAU = Math.PI * 2;
const OBSTACLES = [
  { kind: 'bush', w: 0.15, h: 0.1 },
  { kind: 'log', w: 0.2, h: 0.075 },
  { kind: 'rock', w: 0.11, h: 0.08 },
  { kind: 'hydrant', w: 0.07, h: 0.13 },
];

export const BONES_PER_CATCH = 8;
const GRAVITY = 2.4;

export class Chase {
  constructor(canvas, { onScore, onEnd, onCatch, sfx, haptic } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onScore = onScore || (() => {});
    this.onEnd = onEnd || (() => {});
    this.onCatch = onCatch || (() => {});
    this.sfx = sfx;
    this.haptic = haptic;
    this.theme = null;
    this.breed = 0;
    this.running = false;
    this.reset();
    const jump = (e) => {
      if (!this.running) return;
      e.preventDefault?.();
      this.jump();
    };
    canvas.addEventListener('pointerdown', jump);
    window.addEventListener('keydown', (e) => {
      if ((e.code === 'Space' || e.code === 'ArrowUp') && this.running) jump(e);
    });
  }

  setTheme(theme) {
    this.theme = theme;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.W = rect.width;
    this.H = rect.height;
    this.canvas.width = Math.max(1, Math.round(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.round(rect.height * dpr));
    this.unit = Math.min(this.H * 0.9, this.W * 1.25); // world scale
    this.ground = this.H * 0.8;
  }

  reset() {
    this.t = 0;
    this.dist = 0; // world units
    this.speed = 0.5;
    this.dogY = 0; // height above ground (world units, up is positive)
    this.vy = 0;
    this.jumps = 0;
    this.obstacles = [];
    this.bones = [];
    this.puffs = [];
    this.nextObstacle = 1.4;
    this.nextBone = 0.8;
    this.meter = 0;
    this.boneCount = 0;
    this.catches = 0;
    this.catchAnim = 0;
    this.squirrelX = 0.62;
    this.crashed = 0;
    this.phase = 0;
  }

  get score() {
    return Math.floor(this.dist * 6) + this.boneCount * 5 + this.catches * 50;
  }

  start() {
    this.resize();
    this.reset();
    this.running = true;
  }

  stop() {
    this.running = false;
  }

  jump() {
    if (this.crashed) return;
    if (this.dogY <= 0.001) {
      this.vy = 1.25;
      this.jumps = 1;
    } else if (this.jumps < 2) {
      this.vy = 1.05;
      this.jumps = 2;
    } else return;
    this.sfx?.jump();
    this.haptic?.light();
    for (let k = 0; k < 5; k++) this.puffs.push({ x: 0.22, y: 0, vx: -0.2 - Math.random() * 0.3, vy: Math.random() * 0.3, life: 0.4 });
  }

  // ── Simulation (world units: 1 = this.unit pixels) ──────────────────────

  update(dt) {
    const s = dt / 1000;
    this.t += s;
    this.phase += s * (8 + this.speed * 6);

    if (this.crashed) {
      this.crashed += s;
      this.dogY = Math.max(0, this.dogY + this.vy * s);
      this.vy -= GRAVITY * s;
      if (this.crashed > 1.1 && this.running) {
        this.running = false;
        this.onEnd({ score: this.score, bones: this.boneCount, catches: this.catches, metres: Math.floor(this.dist * 6) });
      }
      return;
    }

    this.speed = Math.min(1.25, 0.5 + this.t * 0.012 + this.catches * 0.04);
    const dx = this.speed * s;
    this.dist += dx;

    // Dog physics.
    this.dogY += this.vy * s;
    this.vy -= GRAVITY * s;
    if (this.dogY <= 0) { this.dogY = 0; this.vy = 0; this.jumps = 0; }

    // Spawning.
    const aspect = this.W / this.unit;
    this.nextObstacle -= dx;
    if (this.nextObstacle <= 0) {
      const o = OBSTACLES[Math.floor(Math.random() * OBSTACLES.length)];
      this.obstacles.push({ ...o, x: aspect + 0.2 });
      // Sometimes a bone floats over the obstacle as a reward for jumping it.
      if (Math.random() < 0.55) this.bones.push({ x: aspect + 0.2 + o.w / 2, y: o.h + 0.17, got: 0 });
      const gap = 0.75 + Math.random() * 0.9;
      this.nextObstacle = gap * (0.8 + this.speed * 0.35);
    }
    this.nextBone -= dx;
    if (this.nextBone <= 0) {
      const high = Math.random() < 0.4;
      const n = 1 + Math.floor(Math.random() * 3);
      for (let k = 0; k < n; k++) this.bones.push({ x: aspect + 0.2 + k * 0.12, y: high ? 0.26 : 0.06, got: 0 });
      this.nextBone = 0.7 + Math.random() * 1.1;
    }

    for (const o of this.obstacles) o.x -= dx;
    for (const b of this.bones) b.x -= dx;
    this.obstacles = this.obstacles.filter((o) => o.x + o.w > -0.2);
    this.bones = this.bones.filter((b) => b.x > -0.2 && (!b.got || b.got < 0.4));

    // Collisions. The dog's box is kept forgiving.
    const dogX = 0.22 * aspect, size = 0.18;
    const box = { l: dogX - size * 0.28, r: dogX + size * 0.42, b: this.dogY, t: this.dogY + size * 0.7 };
    for (const o of this.obstacles) {
      const l = o.x + o.w * 0.15, r = o.x + o.w * 0.85;
      if (box.r > l && box.l < r && box.b < o.h * 0.85) {
        this.crash();
        return;
      }
    }
    for (const b of this.bones) {
      if (b.got) { b.got += s; continue; }
      if (Math.abs(b.x - (box.l + box.r) / 2) < 0.1 && b.y > box.b - 0.04 && b.y < box.t + 0.04) {
        b.got = 0.001;
        this.boneCount++;
        this.meter = Math.min(1, this.meter + 1 / BONES_PER_CATCH);
        this.sfx?.bone();
        this.haptic?.light();
      }
    }

    // The squirrel keeps its distance unless the meter is full.
    this.meter = Math.max(0, this.meter - s * 0.012);
    const target = 0.3 + 0.42 * (1 - this.meter);
    this.squirrelX += (target - this.squirrelX) * Math.min(1, s * 2.5);
    if (this.meter >= 1 && !this.catchAnim) {
      this.catchAnim = 0.001;
      this.catches++;
      this.meter = 0;
      this.sfx?.powerup();
      this.haptic?.success?.();
      this.onCatch(this.catches);
    }
    if (this.catchAnim) {
      this.catchAnim += s;
      if (this.catchAnim > 1.2) { this.catchAnim = 0; this.squirrelX = 1.1; }
    }

    for (const p of this.puffs) { p.x += p.vx * s; p.y += p.vy * s; p.life -= s; }
    this.puffs = this.puffs.filter((p) => p.life > 0);
    this.onScore(this.score, this.boneCount, this.meter);
  }

  crash() {
    this.crashed = 0.001;
    this.vy = 0.9;
    this.sfx?.bump();
    this.haptic?.warning?.();
  }

  // ── Drawing ──────────────────────────────────────────────────────────────

  frame(now, dt) {
    if (!this.W) this.resize();
    if (this.running) this.update(Math.min(dt, 40));
    else this.phase += dt * 0.004;
    this.draw(now);
  }

  draw(now) {
    const ctx = this.ctx, th = this.theme;
    if (!th) return;
    const { W, H, unit, ground } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const scroll = this.dist * unit;

    // Sky.
    const sky = ctx.createLinearGradient(0, 0, 0, ground);
    sky.addColorStop(0, th.bg[2]);
    sky.addColorStop(0.7, th.bg[0]);
    sky.addColorStop(1, mixHex(th.bg[0], th.accent, 0.35));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // Moon and stars.
    ctx.fillStyle = 'rgba(255, 250, 230, 0.85)';
    ctx.beginPath();
    ctx.arc(W * 0.8, H * 0.16, unit * 0.05, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let k = 0; k < 24; k++) {
      const sx = ((k * 97 + 13) % 100) / 100 * W, sy = ((k * 53 + 7) % 50) / 100 * ground;
      const tw = 0.5 + 0.5 * Math.sin(now * 0.002 + k);
      ctx.globalAlpha = 0.3 + tw * 0.5;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;

    // Far hills and near trees (parallax).
    // Park colours, tinted towards the colourway so it sits with the rest.
    this.hills(scroll * 0.15, ground - unit * 0.12, unit * 0.16, mixHex(th.bg[1], th.accent, 0.22), 1.7);
    this.hills(scroll * 0.35, ground - unit * 0.04, unit * 0.12, mixHex(th.bg[1], '#3f7f5a', 0.45), 1.1);
    this.trees(scroll * 0.6, ground, mixHex(th.bg[2], '#245c3c', 0.6));

    // Ground.
    ctx.fillStyle = mixHex('#3c8a4c', th.bg[1], 0.3);
    ctx.fillRect(0, ground, W, H - ground);
    ctx.fillStyle = mixHex('#7fd17a', th.accent, 0.15);
    ctx.fillRect(0, ground, W, unit * 0.018);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    const dash = unit * 0.25;
    for (let x = -(scroll % (dash * 2)); x < W; x += dash * 2) ctx.fillRect(x, ground + unit * 0.07, dash, unit * 0.014);

    const toX = (wx) => wx * unit, toY = (wy) => ground - wy * unit;

    // Bones.
    for (const b of this.bones) {
      const lift = b.got ? b.got * unit * 0.6 : Math.sin(now * 0.005 + b.x * 9) * unit * 0.01;
      ctx.save();
      ctx.globalAlpha = b.got ? Math.max(0, 1 - b.got / 0.4) : 1;
      ctx.translate(toX(b.x), toY(b.y) - lift);
      ctx.rotate(-0.4);
      bone(ctx, 0, 0, unit * 0.075, '#fff6e6');
      ctx.restore();
    }

    // Obstacles.
    for (const o of this.obstacles) this.obstacle(o, toX(o.x), ground, unit);

    // Squirrel.
    const aspect = W / unit;
    const sqX = this.catchAnim ? this.squirrelX * aspect + this.catchAnim * 0.6 : this.squirrelX * aspect;
    const sqHop = Math.abs(Math.sin(this.phase * 1.3)) * 0.04;
    squirrel(ctx, toX(sqX), toY(sqHop + (this.catchAnim ? this.catchAnim * 0.5 : 0)), unit * 0.13, this.phase * 1.3);
    if (this.catchAnim) {
      ctx.fillStyle = th.accent2;
      ctx.font = `900 ${Math.round(unit * 0.07)}px ${getComputedStyle(document.body).fontFamily}`;
      ctx.textAlign = 'center';
      ctx.globalAlpha = Math.max(0, 1 - this.catchAnim / 1.2);
      ctx.fillText('Caught it! +50', W / 2, H * 0.32 - this.catchAnim * unit * 0.1);
      ctx.globalAlpha = 1;
    }

    // Dust puffs.
    const dogX = 0.22 * aspect;
    for (const p of this.puffs) {
      ctx.fillStyle = `rgba(255,255,255,${p.life})`;
      ctx.beginPath();
      ctx.arc(toX(dogX - 0.1 + p.x), toY(p.y), unit * 0.015, 0, TAU);
      ctx.fill();
    }

    // Dog (a shadow, then the runner).
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(toX(dogX + 0.02), ground + 2, unit * 0.09 * (1 - Math.min(0.5, this.dogY)), unit * 0.015, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(toX(dogX), toY(this.dogY));
    if (this.crashed) ctx.rotate(Math.min(1.4, this.crashed * 4));
    else if (this.dogY > 0) ctx.rotate(-this.vy * 0.12);
    drawRunner(ctx, 0, 0, unit * 0.18, this.breed, this.phase, this.dogY > 0.01);
    ctx.restore();

    // Chase meter.
    const mw = Math.min(W * 0.6, 260), mx = (W - mw) / 2, my = 12;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, 12, 6);
    ctx.fill();
    const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
    grad.addColorStop(0, th.accent);
    grad.addColorStop(1, th.accent2);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(mx, my, Math.max(12, mw * this.meter), 12, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `800 11px ${getComputedStyle(document.body).fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillText(`🦴 ${this.boneCount}   🐿️ ${this.catches}`, W / 2, my + 28);
  }

  hills(offset, base, height, color, freq) {
    const ctx = this.ctx, W = this.W;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, this.H);
    for (let x = 0; x <= W + 10; x += 10) {
      const wx = (x + offset) / this.unit;
      const y = base - height * (0.5 + 0.3 * Math.sin(wx * freq) + 0.2 * Math.sin(wx * freq * 2.7 + 1));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, this.H);
    ctx.closePath();
    ctx.fill();
  }

  trees(offset, base, color) {
    const ctx = this.ctx, u = this.unit, gap = u * 0.55;
    ctx.fillStyle = color;
    const start = Math.floor(offset / gap);
    for (let k = start; k * gap - offset < this.W + gap; k++) {
      const x = k * gap - offset + ((k * 37) % 11) / 11 * gap * 0.5;
      const h = u * (0.16 + ((k * 13) % 7) / 7 * 0.1);
      ctx.fillRect(x - u * 0.012, base - h * 0.5, u * 0.024, h * 0.5);
      ctx.beginPath();
      ctx.arc(x, base - h * 0.62, h * 0.28, 0, TAU);
      ctx.arc(x - h * 0.2, base - h * 0.48, h * 0.2, 0, TAU);
      ctx.arc(x + h * 0.2, base - h * 0.5, h * 0.22, 0, TAU);
      ctx.fill();
    }
  }

  obstacle(o, x, ground, u) {
    const ctx = this.ctx, w = o.w * u, h = o.h * u;
    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(20,10,20,0.6)';
    if (o.kind === 'bush') {
      ctx.fillStyle = '#3f9a4f';
      for (const [dx, dy, r] of [[0.25, 0.45, 0.32], [0.55, 0.62, 0.4], [0.8, 0.42, 0.3]]) {
        ctx.beginPath();
        ctx.arc(x + w * dx, ground - h * dy, w * r * 0.6, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#ff7f9a';
      ctx.beginPath();
      ctx.arc(x + w * 0.5, ground - h * 0.8, w * 0.05, 0, TAU);
      ctx.fill();
    } else if (o.kind === 'log') {
      ctx.fillStyle = '#8b5a33';
      ctx.beginPath();
      ctx.roundRect(x, ground - h, w, h, h * 0.4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d9a46c';
      ctx.beginPath();
      ctx.ellipse(x + w - h * 0.3, ground - h / 2, h * 0.28, h * 0.45, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
    } else if (o.kind === 'rock') {
      ctx.fillStyle = '#8d8f9c';
      ctx.beginPath();
      ctx.moveTo(x, ground);
      ctx.quadraticCurveTo(x + w * 0.05, ground - h, x + w * 0.5, ground - h);
      ctx.quadraticCurveTo(x + w, ground - h * 0.9, x + w, ground);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#e2483d';
      ctx.beginPath();
      ctx.roundRect(x + w * 0.15, ground - h * 0.85, w * 0.7, h * 0.85, w * 0.12);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + w / 2, ground - h * 0.85, w * 0.38, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(x, ground - h * 0.55, w, h * 0.14);
    }
    ctx.restore();
  }
}

function bone(ctx, cx, cy, s, color) {
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(60,40,30,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cx - s * 0.5, cy - s * 0.13, s, s * 0.26, s * 0.1);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    ctx.moveTo(cx + sx * s * 0.5 + s * 0.17, cy + sy * s * 0.14);
    ctx.arc(cx + sx * s * 0.5, cy + sy * s * 0.14, s * 0.17, 0, TAU);
  }
  ctx.fill();
}

function squirrel(ctx, x, y, s, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(30, 16, 24, 0.8)';
  ctx.lineWidth = Math.max(1.5, s * 0.04);
  const fur = '#a8714a', belly = '#f0d6b4';
  // Tail: a big curl behind.
  ctx.fillStyle = '#b97e52';
  ctx.save();
  ctx.translate(-s * 0.35, -s * 0.55);
  ctx.rotate(Math.sin(t) * 0.15);
  ctx.beginPath();
  ctx.ellipse(-s * 0.1, -s * 0.25, s * 0.28, s * 0.5, -0.35, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#d29a68';
  ctx.beginPath();
  ctx.ellipse(-s * 0.08, -s * 0.3, s * 0.14, s * 0.32, -0.35, 0, TAU);
  ctx.fill();
  ctx.restore();
  // Legs.
  ctx.fillStyle = fur;
  for (const [lx, ph] of [[-0.18, 0], [0.18, Math.PI]]) {
    ctx.save();
    ctx.translate(lx * s, -s * 0.2);
    ctx.rotate(Math.sin(t + ph) * 0.8);
    ctx.beginPath();
    ctx.roundRect(-s * 0.05, 0, s * 0.1, s * 0.22, s * 0.05);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // Body and head.
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.38, s * 0.34, s * 0.22, -0.2, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.ellipse(s * 0.08, -s * 0.3, s * 0.18, s * 0.1, -0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = fur;
  ctx.beginPath();
  ctx.ellipse(s * 0.34, -s * 0.6, s * 0.18, s * 0.16, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s * 0.26, -s * 0.72);
  ctx.lineTo(s * 0.3, -s * 0.9);
  ctx.lineTo(s * 0.38, -s * 0.74);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1d1416';
  ctx.beginPath();
  ctx.arc(s * 0.4, -s * 0.63, s * 0.035, 0, TAU);
  ctx.arc(s * 0.51, -s * 0.57, s * 0.025, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function mixHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (v, sh) => (v >> sh) & 255;
  const m = (sh) => Math.round(ch(pa, sh) + (ch(pb, sh) - ch(pa, sh)) * t);
  return `rgb(${m(16)},${m(8)},${m(0)})`;
}
