// Canvas board: coloured yards, blank marks, dogs, and the
// effects (dog landing, mistakes, hints, Dig, the win). Input: tap a square to
// cycle it, or drag to paint blanks (drag from a blank to rub blanks out).

import { drawDog } from './dog.js';
import { MARK, PUP, EMPTY } from '../core/game.js';

export function hexToRgba(hex, a) {
  const v = parseInt(hex.slice(1), 16);
  return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`;
}

const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const back = (t) => {
  t = Math.min(1, Math.max(0, t));
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

export class Board {
  constructor(canvas, { onTap, onPaint } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onTap = onTap || (() => {});
    this.onPaint = onPaint || (() => {});
    this.game = null;
    this.theme = null;
    this.inputEnabled = false;
    this.fx = new Map(); //   cell → { pop, shake, flash, dug, rewind }
    this.hint = null; //       { focus: Set, targets: Set, place, start }
    this.winAt = 0;
    this.confetti = [];
    this.blinks = [];
    this.layout = { x: 0, y: 0, size: 0, cell: 0 };
    this.bindInput();
  }

  setGame(game, theme) {
    this.game = game;
    if (theme) this.theme = theme;
    this.fx.clear();
    this.hint = null;
    this.winAt = 0;
    this.confetti = [];
    this.blinks = Array.from({ length: game.n }, () => performance.now() + 1500 + Math.random() * 5000);
    this.appearAt = performance.now();
    this.resize();
  }

  setTheme(theme) {
    this.theme = theme;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.dpr = dpr;
    this.w = rect.width;
    this.h = rect.height;
    this.canvas.width = Math.max(1, Math.round(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.round(rect.height * dpr));
    if (!this.game) return;
    const pad = 6;
    const size = Math.max(60, Math.min(rect.width, rect.height) - pad * 2);
    const n = this.game.n;
    const cell = Math.floor(size / n);
    const total = cell * n;
    this.layout = { x: Math.round((rect.width - total) / 2), y: Math.round((rect.height - total) / 2), size: total, cell };
  }

  cellAt(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const { x, y, cell, size } = this.layout;
    const px = clientX - rect.left - x, py = clientY - rect.top - y;
    if (px < 0 || py < 0 || px >= size || py >= size) return -1;
    return Math.floor(py / cell) * this.game.n + Math.floor(px / cell);
  }

  bindInput() {
    let start = -1, last = -1, dragging = false, paint = MARK;
    const down = (e) => {
      if (!this.inputEnabled || !this.game) return;
      const c = this.cellAt(e.clientX, e.clientY);
      if (c < 0) return;
      this.canvas.setPointerCapture?.(e.pointerId);
      start = last = c;
      dragging = false;
      paint = this.game.cells[c] === MARK ? EMPTY : MARK;
    };
    const move = (e) => {
      if (start < 0 || !this.inputEnabled) return;
      const c = this.cellAt(e.clientX, e.clientY);
      if (c < 0 || c === last) return;
      if (!dragging) {
        dragging = true;
        this.paintCell(start, paint);
      }
      last = c;
      this.paintCell(c, paint);
    };
    const up = () => {
      if (start >= 0 && !dragging && this.inputEnabled) this.onTap(start);
      start = last = -1;
      dragging = false;
    };
    this.canvas.addEventListener('pointerdown', down);
    this.canvas.addEventListener('pointermove', move);
    this.canvas.addEventListener('pointerup', up);
    this.canvas.addEventListener('pointercancel', () => { start = -1; dragging = false; });
  }

  paintCell(c, to) {
    const v = this.game.cells[c];
    if (to === MARK && v === EMPTY) this.onPaint(c, MARK);
    else if (to === EMPTY && v === MARK) this.onPaint(c, EMPTY);
  }

  // ── Effects ──────────────────────────────────────────────────────────────

  fxOf(c) {
    if (!this.fx.has(c)) this.fx.set(c, {});
    return this.fx.get(c);
  }

  dogLanded(c) {
    this.fxOf(c).pop = performance.now();
  }

  marked(c) {
    this.fxOf(c).mark = performance.now();
  }

  mistake(c, clash) {
    const now = performance.now();
    const f = this.fxOf(c);
    f.shake = now;
    f.flash = now;
    if (clash) {
      const other = clash.a === c ? clash.b : clash.a;
      this.fxOf(other).warn = now;
    }
  }

  dug(cells) {
    const now = performance.now();
    cells.forEach((c, k) => { this.fxOf(c).dug = now + k * 28; });
  }

  rewound(c) {
    this.fxOf(c).rewind = performance.now();
  }

  /** Highlight a hint: `focus` squares glow softly, `targets` pulse. */
  showHint(h) {
    this.hint = h ? { ...h, start: performance.now() } : null;
  }

  celebrate() {
    this.winAt = performance.now();
    const { x, y, size } = this.layout;
    const cols = this.theme.yards.map((t) => t[1]);
    this.confetti = Array.from({ length: 70 }, (_, k) => ({
      x: x + size / 2, y: y + size / 2,
      vx: (Math.random() - 0.5) * 0.9, vy: -0.4 - Math.random() * 0.7,
      r: 3 + Math.random() * 4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.02,
      c: cols[k % cols.length], bone: k % 4 === 0,
    }));
    return 1500;
  }

  // ── Drawing ──────────────────────────────────────────────────────────────

  frame(now, dt) {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    if (!this.game || !this.theme) return;
    const g = this.game, th = this.theme;
    const { x, y, size, cell } = this.layout;
    const n = g.n;
    const appear = ease((now - this.appearAt) / 450);

    ctx.save();
    ctx.globalAlpha = appear;
    // Board shadow and frame.
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = th.board;
    ctx.beginPath();
    ctx.roundRect(x - 5, y - 5, size + 10, size + 10, 14);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 10);
    ctx.clip();

    // Yards.
    for (let c = 0; c < n * n; c++) {
      const r = Math.floor(c / n), k = c % n;
      const cx = x + k * cell, cy = y + r * cell;
      ctx.fillStyle = th.yards[g.regions[c]][1];
      ctx.fillRect(cx, cy, cell, cell);
      const f = this.fx.get(c);
      if (f && f.flash && now - f.flash < 900) {
        ctx.fillStyle = `rgba(255, 60, 80, ${0.55 * (1 - (now - f.flash) / 900)})`;
        ctx.fillRect(cx, cy, cell, cell);
      }
      if (f && f.rewind && now - f.rewind < 700) {
        ctx.fillStyle = `rgba(255, 255, 255, ${0.6 * (1 - (now - f.rewind) / 700)})`;
        ctx.fillRect(cx, cy, cell, cell);
      }
    }
    // Soft gloss over the whole board.
    const gloss = ctx.createLinearGradient(x, y, x, y + size);
    gloss.addColorStop(0, 'rgba(255,255,255,0.16)');
    gloss.addColorStop(0.5, 'rgba(255,255,255,0.02)');
    gloss.addColorStop(1, 'rgba(0,0,0,0.08)');
    ctx.fillStyle = gloss;
    ctx.fillRect(x, y, size, size);

    // Hint focus (under the grid lines).
    const hint = this.hint;
    if (hint) {
      const pulse = 0.5 + 0.5 * Math.sin((now - hint.start) * 0.008);
      if (hint.focus) {
        for (let c = 0; c < n * n; c++) {
          if (hint.focus.has(c)) continue;
          const r = Math.floor(c / n), k = c % n;
          ctx.fillStyle = 'rgba(10, 6, 20, 0.42)';
          ctx.fillRect(x + k * cell, y + r * cell, cell, cell);
        }
      }
      if (hint.targets) {
        for (const c of hint.targets) {
          const r = Math.floor(c / n), k = c % n;
          ctx.fillStyle = `rgba(255, 255, 255, ${0.18 + 0.22 * pulse})`;
          ctx.fillRect(x + k * cell, y + r * cell, cell, cell);
        }
      }
    }

    // Grid lines: thin everywhere. Yards are told apart by colour alone, except
    // in colour-blind themes (strongBorders), which also outline each yard.
    const thin = Math.max(1, cell * 0.02);
    const bold = Math.max(2.5, cell * (th.strongBorders ? 0.12 : 0.085));
    ctx.strokeStyle = 'rgba(0,0,0,0.14)';
    ctx.lineWidth = thin;
    ctx.beginPath();
    for (let i = 1; i < n; i++) {
      ctx.moveTo(x + i * cell, y);
      ctx.lineTo(x + i * cell, y + size);
      ctx.moveTo(x, y + i * cell);
      ctx.lineTo(x + size, y + i * cell);
    }
    ctx.stroke();
    if (th.strongBorders) {
      ctx.strokeStyle = th.border;
      ctx.lineWidth = bold;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let r = 0; r < n; r++) {
        for (let k = 0; k < n; k++) {
          const c = r * n + k;
          if (k < n - 1 && g.regions[c] !== g.regions[c + 1]) {
            ctx.moveTo(x + (k + 1) * cell, y + r * cell);
            ctx.lineTo(x + (k + 1) * cell, y + (r + 1) * cell);
          }
          if (r < n - 1 && g.regions[c] !== g.regions[c + n]) {
            ctx.moveTo(x + k * cell, y + (r + 1) * cell);
            ctx.lineTo(x + (k + 1) * cell, y + (r + 1) * cell);
          }
        }
      }
      ctx.stroke();
    }
    ctx.restore();

    // Outer frame.
    ctx.strokeStyle = th.border;
    ctx.lineWidth = bold;
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 10);
    ctx.stroke();

    // Marks and dogs.
    const winT = this.winAt ? now - this.winAt : -1;
    for (let c = 0; c < n * n; c++) {
      const v = g.cells[c];
      const f = this.fx.get(c);
      const r = Math.floor(c / n), k = c % n;
      let cx = x + k * cell + cell / 2, cy = y + r * cell + cell / 2;
      if (f && f.shake && now - f.shake < 450) cx += Math.sin((now - f.shake) * 0.08) * cell * 0.12 * (1 - (now - f.shake) / 450);
      if (v === MARK) {
        let a = 1, s = 1;
        if (f && f.dug && now < f.dug) continue;
        if (f && f.dug && now - f.dug < 300) { s = back((now - f.dug) / 300); a = ease((now - f.dug) / 300); }
        if (f && f.mark && now - f.mark < 180) s = back((now - f.mark) / 180);
        const flashing = f && f.flash && now - f.flash < 900;
        this.drawMark(cx, cy, cell * 0.17 * s, flashing ? 'rgba(200, 20, 40, 0.9)' : hexToRgba(th.ink, 0.5 * a));
      } else if (v === PUP) {
        let s = 1, dy = 0;
        if (f && f.pop && now - f.pop < 420) s = back((now - f.pop) / 420);
        if (winT >= 0) {
          const delay = (r + k) * 60;
          const t = (winT - delay) / 520;
          if (t > 0 && t < 2) dy = -Math.abs(Math.sin(t * Math.PI)) * cell * 0.22;
        }
        const y0 = g.regions[c];
        let blink = 0;
        if (this.blinks[y0] && now > this.blinks[y0]) {
          blink = 1;
          if (now - this.blinks[y0] > 140) this.blinks[y0] = now + 2500 + Math.random() * 5000;
        }
        // Warn ring when a wrong dog clashed with this one.
        if (f && f.warn && now - f.warn < 1100) {
          const p = 1 - (now - f.warn) / 1100;
          ctx.strokeStyle = `rgba(255, 70, 90, ${p})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(cx, cy, cell * 0.46, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.save();
        ctx.translate(cx, cy + dy);
        ctx.scale(s, s);
        drawDog(ctx, 0, 0, cell * 0.98, y0, { mood: winT >= 0 ? 'happy' : 'calm', blink });
        ctx.restore();
      }
      // A wrong dog shows for a moment before it runs off.
      if (f && f.flash && now - f.flash < 650 && v !== PUP) {
        const t = (now - f.flash) / 650;
        ctx.save();
        ctx.globalAlpha = 1 - ease(t);
        ctx.translate(cx + t * cell * 0.6, cy - t * cell * 0.3);
        drawDog(ctx, 0, 0, cell * 0.9, g.regions[c], { mood: 'sad' });
        ctx.restore();
      }
    }

    // Hint target rings and the square to place a dog on.
    if (hint && hint.place != null) {
      const pulse = 0.5 + 0.5 * Math.sin((now - hint.start) * 0.008);
      const r = Math.floor(hint.place / n), k = hint.place % n;
      ctx.strokeStyle = this.themeAccent2();
      ctx.lineWidth = 3 + pulse * 2;
      ctx.beginPath();
      ctx.roundRect(x + k * cell + 3, y + r * cell + 3, cell - 6, cell - 6, cell * 0.2);
      ctx.stroke();
      ctx.save();
      ctx.globalAlpha = 0.35 + pulse * 0.25;
      drawDog(ctx, x + k * cell + cell / 2, y + r * cell + cell / 2, cell * 0.8, g.regions[hint.place]);
      ctx.restore();
    }
    ctx.restore();

    // Confetti.
    if (this.confetti.length) {
      for (const p of this.confetti) {
        p.vy += 0.0012 * dt;
        p.x += p.vx * dt * 0.6;
        p.y += p.vy * dt * 0.6;
        p.rot += p.vr * dt;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.c;
        if (p.bone) this.drawBone(0, 0, p.r * 2.2, '#fff6e6');
        else ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
        ctx.restore();
      }
      this.confetti = this.confetti.filter((p) => p.y < this.h + 40);
    }
  }

  themeAccent2() {
    return this.theme.accent2;
  }

  drawMark(cx, cy, s, color) {
    const ctx = this.ctx;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.6, s * 0.55);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - s, cy - s);
    ctx.lineTo(cx + s, cy + s);
    ctx.moveTo(cx + s, cy - s);
    ctx.lineTo(cx - s, cy + s);
    ctx.stroke();
  }

  drawBone(cx, cy, s, color) {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    ctx.fillRect(cx - s * 0.5, cy - s * 0.12, s, s * 0.24);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx + sx * s * 0.5, cy + sy * s * 0.13, s * 0.17, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
