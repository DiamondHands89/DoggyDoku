// Puzzle generator. Every board it returns has exactly one solution, and that
// solution can be reached by logic alone (no guessing) using techniques up to
// the level's limit, which is what makes "3 lives" fair.
//
//   1. Place n dogs: one per row and column, none touching (a random
//      permutation with neighbouring rows at least two columns apart).
//   2. Grow a coloured yard out from each dog until the board is covered.
//   3. While a second solution exists, take a square that solution uses and
//      hand it to a neighbouring yard. That breaks the second solution
//      (one colour now holds two of its dogs) without touching ours.
//   4. Grade the board with the logic solver; keep it if it is solvable and
//      its hardest step is within the requested band.
//
// Everything is driven by a seeded RNG, so a given seed always yields the
// same puzzle on every device.

import { mulberry32, shuffle } from './rng.js';
import { countSolutions, geometry, logicSolve } from './solver.js';

function placeDogs(n, rnd) {
  const cols = new Int8Array(n).fill(-1);
  const used = new Array(n).fill(false);
  const go = (r) => {
    if (r === n) return true;
    for (const c of shuffle([...Array(n).keys()], rnd)) {
      if (used[c] || (r > 0 && Math.abs(cols[r - 1] - c) <= 1)) continue;
      used[c] = true;
      cols[r] = c;
      if (go(r + 1)) return true;
      used[c] = false;
    }
    return false;
  };
  return go(0) ? Array.from(cols) : null;
}

const orth = (n, cell) => {
  const r = Math.floor(cell / n), c = cell % n, out = [];
  if (r > 0) out.push(cell - n);
  if (r < n - 1) out.push(cell + n);
  if (c > 0) out.push(cell - 1);
  if (c < n - 1) out.push(cell + 1);
  return out;
};

/** Grow yards from the dogs. `shape` in [0,1]: low = blobby, high = stringy. */
function growYards(n, sol, rnd, shape) {
  const regions = new Int8Array(n * n).fill(-1);
  const frontier = Array.from({ length: n }, () => []);
  const size = new Array(n).fill(1);
  for (let r = 0; r < n; r++) {
    const cell = r * n + sol[r];
    regions[cell] = r;
    frontier[r].push(cell);
  }
  let left = n * n - n;
  // Each yard gets a random appetite, so sizes vary from snug to sprawling.
  const appetite = Array.from({ length: n }, () => 0.35 + rnd() * 1.3);
  while (left > 0) {
    // Pick a yard, favouring hungry and small ones.
    let total = 0;
    const w = frontier.map((f, y) => (f.length ? appetite[y] / Math.sqrt(size[y]) : 0));
    for (const x of w) total += x;
    if (total === 0) break;
    let t = rnd() * total, y = 0;
    while (t > w[y]) { t -= w[y]; y++; }
    const f = frontier[y];
    // Stringy yards grow from their newest edge; blobby ones from anywhere.
    const i = rnd() < shape ? f.length - 1 - Math.floor(rnd() * Math.min(3, f.length)) : Math.floor(rnd() * f.length);
    const from = f[i];
    const opts = orth(n, from).filter((c) => regions[c] < 0);
    if (!opts.length) { f.splice(i, 1); continue; }
    const cell = opts[Math.floor(rnd() * opts.length)];
    regions[cell] = y;
    size[y]++;
    f.push(cell);
    left--;
  }
  return regions;
}

/** Is yard `y` still in one piece if `without` is taken away? */
function connectedWithout(n, regions, y, without) {
  const cells = [];
  for (let c = 0; c < n * n; c++) if (regions[c] === y && c !== without) cells.push(c);
  if (!cells.length) return false;
  const seen = new Set([cells[0]]);
  const stack = [cells[0]];
  while (stack.length) {
    const c = stack.pop();
    for (const d of orth(n, c)) {
      if (d !== without && regions[d] === y && !seen.has(d)) { seen.add(d); stack.push(d); }
    }
  }
  return seen.size === cells.length;
}

/** Steps 3: break every rival solution. Returns false if it can't. */
function makeUnique(n, regions, sol, rnd) {
  const solCells = new Set(sol.map((c, r) => r * n + c));
  for (let iter = 0; iter < n * 6; iter++) {
    const { count, solutions } = countSolutions(n, regions, 2);
    if (count === 1) return true;
    const alt = solutions.find((s) => s.some((c, r) => c !== sol[r]));
    if (!alt) return false;
    // Squares the rival uses that ours doesn't, in random order.
    const cand = shuffle(alt.map((c, r) => r * n + c).filter((cell) => !solCells.has(cell)), rnd);
    let moved = false;
    for (const cell of cand) {
      const y = regions[cell];
      if (!connectedWithout(n, regions, y, cell)) continue;
      const targets = shuffle([...new Set(orth(n, cell).map((d) => regions[d]).filter((t) => t !== y))], rnd);
      if (!targets.length) continue;
      regions[cell] = targets[0];
      moved = true;
      break;
    }
    if (!moved) return false;
  }
  return countSolutions(n, regions, 2).count === 1;
}

/**
 * Build a puzzle.
 *   n        board size (4..10)
 *   seed     32-bit seed
 *   minTech  the hardest step must be at least this (when achievable)
 *   maxTech  and at most this
 * Returns { n, regions, solution, grade } where solution[r] is the dog's column
 * in row r and grade = { hardest, steps, counts }.
 */
export function generate({ n, seed, minTech = 0, maxTech = 4, shape = 0.5, attempts = 400 }) {
  const rnd = mulberry32(seed);
  let fallback = null;
  for (let a = 0; a < attempts; a++) {
    const sol = placeDogs(n, rnd);
    if (!sol) continue;
    const regions = growYards(n, sol, rnd, shape);
    if (regions.includes(-1)) continue;
    if (!makeUnique(n, regions, sol, rnd)) continue;
    const geo = geometry(n, regions);
    const res = logicSolve(geo, maxTech);
    if (!res.solved) continue;
    const puzzle = { n, regions: Array.from(regions), solution: sol, grade: { hardest: res.hardest, steps: res.steps, counts: res.counts } };
    if (res.hardest >= minTech) return puzzle;
    if (!fallback || res.hardest > fallback.grade.hardest) fallback = puzzle;
  }
  if (fallback) return fallback;
  // Practically unreachable; relax the limits rather than fail.
  return generate({ n, seed: (seed * 2654435761) >>> 0, minTech: 0, maxTech: 4, shape, attempts });
}
