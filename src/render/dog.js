// Procedural dogs: ten breeds drawn with canvas paths (no image assets). Each
// yard on the board has its own dog. `drawDog` draws a face for the board;
// `drawRunner` draws a side-on running dog for Squirrel Chase.

export const BREEDS = [
  { name: 'Biscuit', kind: 'Beagle', fur: '#c98a4b', ear: '#6e4122', muzzle: '#f7efe2', ears: 'flop', blaze: true },
  { name: 'Koda', kind: 'Husky', fur: '#8f9bad', ear: '#5d6778', muzzle: '#f4f6fa', ears: 'point', mask: true, eye: '#3f7fc8' },
  { name: 'Honey', kind: 'Golden', fur: '#e6ad57', ear: '#c78b38', muzzle: '#f3d39a', ears: 'flop' },
  { name: 'Domino', kind: 'Dalmatian', fur: '#f5f2ec', ear: '#2b2b2f', muzzle: '#ffffff', ears: 'flop', spots: '#2b2b2f' },
  { name: 'Mochi', kind: 'Shiba', fur: '#e8873a', ear: '#e8873a', muzzle: '#fbeedd', ears: 'point', cheeks: true },
  { name: 'Peanut', kind: 'Pug', fur: '#dcbc8c', ear: '#3a2e2a', muzzle: '#3a2e2a', ears: 'fold', darkMuzzle: true },
  { name: 'Waffles', kind: 'Poodle', fur: '#f1e1c4', ear: '#e6cfa6', muzzle: '#f8eedc', ears: 'fluff', fluffy: true },
  { name: 'Shadow', kind: 'Lab', fur: '#3b3432', ear: '#2a2422', muzzle: '#4a413e', ears: 'flop', nose: '#6b4a3a' },
  { name: 'Professor', kind: 'Schnauzer', fur: '#9fa3a8', ear: '#6f7378', muzzle: '#dedfe1', ears: 'fold', beard: true },
  { name: 'Cocoa', kind: 'Spaniel', fur: '#7a4a2a', ear: '#5c341c', muzzle: '#f3e6d6', ears: 'curl', blaze: true },
];

const TAU = Math.PI * 2;

function ellipse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU);
}

/**
 * A dog's face centred on (x, y), `s` wide.
 * opts: mood 'happy' | 'calm' | 'sad', blink 0..1, outline colour.
 */
export function drawDog(ctx, x, y, s, breedIndex, opts = {}) {
  const b = BREEDS[((breedIndex % BREEDS.length) + BREEDS.length) % BREEDS.length];
  const { mood = 'calm', blink = 0, outline = 'rgba(30, 16, 24, 0.85)' } = opts;
  const r = s * 0.36; // head radius
  const lw = Math.max(1, s * 0.035);
  ctx.save();
  ctx.translate(x, y + s * 0.04);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = outline;
  ctx.lineWidth = lw;

  // Ears behind the head.
  ctx.fillStyle = b.ear;
  if (b.ears === 'point') {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * r * 0.95, -r * 0.2);
      ctx.lineTo(side * r * 0.82, -r * 1.25);
      ctx.lineTo(side * r * 0.2, -r * 0.82);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f2c9c3';
      ctx.beginPath();
      ctx.moveTo(side * r * 0.78, -r * 0.45);
      ctx.lineTo(side * r * 0.76, -r * 1.02);
      ctx.lineTo(side * r * 0.38, -r * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = b.ear;
    }
  } else if (b.ears === 'fluff') {
    for (const side of [-1, 1]) {
      for (const [dx, dy, rr] of [[1.0, -0.1, 0.36], [1.05, 0.3, 0.34], [0.95, 0.65, 0.3]]) {
        ellipse(ctx, side * r * dx, r * dy, r * rr, r * rr);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (b.ears === 'fold') {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * r * 0.35, -r * 0.85);
      ctx.quadraticCurveTo(side * r * 1.25, -r * 1.05, side * r * 1.05, -r * 0.25);
      ctx.quadraticCurveTo(side * r * 0.8, -r * 0.55, side * r * 0.35, -r * 0.85);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // Floppy (and curly) ears hang down the sides.
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * r * 0.82, -r * 0.35);
      ctx.rotate(side * -0.25);
      ellipse(ctx, 0, r * 0.55, r * 0.34, r * 0.72);
      ctx.fill();
      ctx.stroke();
      if (b.ears === 'curl') {
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.arc(0, r * (0.2 + k * 0.32), r * 0.16, 0.3, Math.PI - 0.3);
          ctx.stroke();
        }
        ctx.strokeStyle = outline;
      }
      ctx.restore();
    }
  }

  // Head.
  ctx.fillStyle = b.fur;
  if (b.fluffy) {
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU - Math.PI / 2;
      ellipse(ctx, Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.74 - r * 0.05, r * 0.36, r * 0.36);
      ctx.fill();
      ctx.stroke();
    }
  }
  ellipse(ctx, 0, 0, r, r * 0.92);
  ctx.fill();
  if (!b.fluffy) ctx.stroke();
  else { ellipse(ctx, 0, 0, r * 0.98, r * 0.9); ctx.fill(); }

  // Markings, clipped to the head.
  ctx.save();
  ellipse(ctx, 0, 0, r, r * 0.92);
  ctx.clip();
  if (b.mask) {
    ctx.fillStyle = b.muzzle;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.55);
    ctx.quadraticCurveTo(r * 0.75, -r * 0.45, r * 0.95, r * 0.2);
    ctx.lineTo(r, r);
    ctx.lineTo(-r, r);
    ctx.lineTo(-r * 0.95, r * 0.2);
    ctx.quadraticCurveTo(-r * 0.75, -r * 0.45, 0, -r * 0.55);
    ctx.fill();
  }
  if (b.blaze) {
    ctx.fillStyle = b.muzzle;
    ctx.beginPath();
    ctx.moveTo(-r * 0.12, -r * 0.95);
    ctx.quadraticCurveTo(0, -r * 0.4, -r * 0.2, r * 0.1);
    ctx.lineTo(r * 0.2, r * 0.1);
    ctx.quadraticCurveTo(0, -r * 0.4, r * 0.12, -r * 0.95);
    ctx.fill();
  }
  if (b.spots) {
    ctx.fillStyle = b.spots;
    for (const [sx, sy, sr] of [[-0.55, -0.45, 0.13], [0.5, -0.6, 0.09], [0.62, 0.05, 0.12], [-0.7, 0.2, 0.08], [0.1, -0.78, 0.07]]) {
      ellipse(ctx, sx * r, sy * r, sr * r, sr * r * 0.85);
      ctx.fill();
    }
  }
  ctx.restore();

  // Muzzle.
  ctx.fillStyle = b.muzzle;
  ellipse(ctx, 0, r * 0.38, r * 0.52, r * 0.4);
  ctx.fill();
  if (b.darkMuzzle) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ellipse(ctx, 0, r * 0.3, r * 0.3, r * 0.18);
    ctx.fill();
  }
  if (b.beard) {
    ctx.fillStyle = b.muzzle;
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, r * 0.35);
    ctx.quadraticCurveTo(0, r * 1.35, r * 0.5, r * 0.35);
    ctx.fill();
    ctx.stroke();
    // Bushy eyebrows.
    ctx.strokeStyle = '#e8e9eb';
    ctx.lineWidth = lw * 2.2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * r * 0.18, -r * 0.3);
      ctx.lineTo(side * r * 0.6, -r * 0.42);
      ctx.stroke();
    }
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
  }

  // Eyes.
  const ey = -r * 0.12, ex = r * 0.38, er = r * 0.13;
  for (const side of [-1, 1]) {
    if (blink > 0.5 || mood === 'happy-closed') {
      ctx.beginPath();
      ctx.arc(side * ex, ey + er * 0.2, er * 0.9, Math.PI * 1.1, Math.PI * 1.9);
      ctx.strokeStyle = '#1d1416';
      ctx.lineWidth = lw * 1.4;
      ctx.stroke();
      ctx.strokeStyle = outline;
      ctx.lineWidth = lw;
      continue;
    }
    ctx.fillStyle = b.eye || '#1d1416';
    ellipse(ctx, side * ex, ey, er, er * (mood === 'sad' ? 0.8 : 1.08));
    ctx.fill();
    if (b.eye) {
      ctx.fillStyle = '#1d1416';
      ellipse(ctx, side * ex, ey, er * 0.5, er * 0.55);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ellipse(ctx, side * ex - er * 0.3, ey - er * 0.35, er * 0.36, er * 0.36);
    ctx.fill();
    if (mood === 'sad') {
      ctx.strokeStyle = '#1d1416';
      ctx.beginPath();
      ctx.moveTo(side * ex - er * 1.1 * side, ey - er * 2.1);
      ctx.lineTo(side * ex + er * 0.9 * side, ey - er * 1.5);
      ctx.stroke();
      ctx.strokeStyle = outline;
    }
  }
  if (b.cheeks || mood === 'happy') {
    ctx.fillStyle = 'rgba(255, 120, 140, 0.35)';
    for (const side of [-1, 1]) { ellipse(ctx, side * r * 0.62, r * 0.25, r * 0.14, r * 0.09); ctx.fill(); }
  }

  // Nose and mouth.
  ctx.fillStyle = b.nose || '#231a1c';
  ctx.beginPath();
  ctx.moveTo(-r * 0.17, r * 0.16);
  ctx.quadraticCurveTo(0, r * 0.08, r * 0.17, r * 0.16);
  ctx.quadraticCurveTo(r * 0.16, r * 0.32, 0, r * 0.36);
  ctx.quadraticCurveTo(-r * 0.16, r * 0.32, -r * 0.17, r * 0.16);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ellipse(ctx, -r * 0.05, r * 0.17, r * 0.05, r * 0.03);
  ctx.fill();

  ctx.strokeStyle = b.darkMuzzle ? '#1a1214' : '#3a2a2c';
  ctx.lineWidth = lw * 1.1;
  ctx.beginPath();
  ctx.moveTo(0, r * 0.36);
  ctx.lineTo(0, r * 0.46);
  if (mood === 'sad') {
    ctx.moveTo(-r * 0.2, r * 0.6);
    ctx.quadraticCurveTo(0, r * 0.44, r * 0.2, r * 0.6);
  } else {
    ctx.moveTo(-r * 0.22, r * 0.44);
    ctx.quadraticCurveTo(-r * 0.1, r * 0.56, 0, r * 0.46);
    ctx.quadraticCurveTo(r * 0.1, r * 0.56, r * 0.22, r * 0.44);
  }
  ctx.stroke();
  if (mood === 'happy') {
    ctx.fillStyle = '#ff7f9a';
    ctx.beginPath();
    ctx.moveTo(-r * 0.1, r * 0.5);
    ctx.quadraticCurveTo(-r * 0.12, r * 0.75, 0, r * 0.76);
    ctx.quadraticCurveTo(r * 0.12, r * 0.75, r * 0.1, r * 0.5);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * A side-on dog running to the right. `t` is the run cycle phase (radians),
 * `air` true while jumping (legs tucked).
 */
export function drawRunner(ctx, x, y, s, breedIndex, t, air = false) {
  const b = BREEDS[breedIndex % BREEDS.length];
  const outline = 'rgba(30, 16, 24, 0.85)';
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = outline;
  ctx.lineWidth = Math.max(1.5, s * 0.03);
  const bob = air ? 0 : Math.abs(Math.sin(t)) * s * 0.05;

  // Legs (back pair darker, behind the body).
  const leg = (lx, phase, dark) => {
    const swing = air ? (phase ? 0.9 : -0.9) : Math.sin(t + phase) * 0.75;
    ctx.save();
    ctx.translate(lx, -s * 0.32 - bob);
    ctx.rotate(swing);
    ctx.fillStyle = dark ? b.ear : b.fur;
    ctx.beginPath();
    ctx.roundRect(-s * 0.055, 0, s * 0.11, s * 0.32, s * 0.05);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  leg(-s * 0.28, Math.PI, true);
  leg(s * 0.22, 0, true);

  // Tail.
  ctx.save();
  ctx.translate(-s * 0.42, -s * 0.52 - bob);
  ctx.rotate(-0.9 + Math.sin(t * 2) * 0.35);
  ctx.fillStyle = b.fur;
  ellipse(ctx, 0, -s * 0.12, s * 0.06, s * 0.16);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Body.
  ctx.fillStyle = b.fur;
  ellipse(ctx, 0, -s * 0.48 - bob, s * 0.46, s * 0.2);
  ctx.fill();
  ctx.stroke();
  if (b.spots) {
    ctx.fillStyle = b.spots;
    for (const [sx, sy] of [[-0.2, -0.52], [0.1, -0.42], [0.25, -0.55]]) { ellipse(ctx, sx * s, sy * s - bob, s * 0.04, s * 0.03); ctx.fill(); }
  }
  ctx.fillStyle = b.muzzle;
  ellipse(ctx, s * 0.12, -s * 0.38 - bob, s * 0.22, s * 0.07);
  ctx.fill();

  leg(-s * 0.18, 0, false);
  leg(s * 0.32, Math.PI, false);

  // Head.
  ctx.save();
  ctx.translate(s * 0.5, -s * 0.72 - bob);
  ctx.rotate(Math.sin(t) * 0.06);
  ctx.fillStyle = b.fur;
  ellipse(ctx, 0, 0, s * 0.22, s * 0.2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = b.muzzle;
  ellipse(ctx, s * 0.2, s * 0.06, s * 0.14, s * 0.1);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = b.nose || '#231a1c';
  ellipse(ctx, s * 0.33, s * 0.02, s * 0.045, s * 0.04);
  ctx.fill();
  ctx.fillStyle = '#1d1416';
  ellipse(ctx, s * 0.08, -s * 0.05, s * 0.035, s * 0.04);
  ctx.fill();
  ctx.fillStyle = '#ff7f9a';
  ellipse(ctx, s * 0.22, s * 0.17, s * 0.04, s * 0.06);
  ctx.fill();
  // Ear.
  ctx.fillStyle = b.ear;
  ctx.save();
  if (b.ears === 'point') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.12, -s * 0.12);
    ctx.lineTo(-s * 0.04, -s * 0.34);
    ctx.lineTo(s * 0.06, -s * 0.14);
    ctx.closePath();
  } else {
    ctx.translate(-s * 0.08, -s * 0.04);
    ctx.rotate(0.5 + Math.sin(t) * 0.3);
    ellipse(ctx, 0, s * 0.08, s * 0.07, s * 0.15);
  }
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.restore();
}
