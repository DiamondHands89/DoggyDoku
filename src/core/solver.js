// The rules, a brute-force solution counter and a human-style logic solver.
//
// A puzzle is an n×n board cut into n coloured yards ("regions"). Place n dogs:
//   • one dog in every row and every column,
//   • one dog in every colour,
//   • no two dogs touching, not even diagonally.
//
// Board cells are numbered r * n + c. `regions[cell]` is the yard (0..n-1).
//
// The logic solver works on a cell state array: UNKNOWN, BLANK (ruled out) or
// DOG. `nextStep` returns the easiest deduction available from a state, with
// enough detail for the game to explain it as a hint. Solving a puzzle with
// `logicSolve` tells the generator whether it can be finished without guessing,
// and how hard the hardest step was.

export const UNKNOWN = 0;
export const BLANK = 1;
export const DOG = 2;

// Technique levels, easiest first. Puzzles are graded by the hardest one needed.
export const TECH = {
  CLAIM: 0, //   a dog rules out its row, column, colour and neighbours
  SINGLE: 1, //  a row, column or colour has one square left
  CONFINED: 2, // a colour fits in one row/column (or a row/column in one colour)
  BLOCKER: 3, // a dog here would leave some row, column or colour no room
  GROUP: 4, //   k colours squeezed into k rows/columns (or the other way round)
};

export const TECH_NAMES = ['claim', 'single', 'confined', 'blocker', 'group'];

/** Precomputed units (rows, columns, colours) and neighbour lists for a board. */
export function geometry(n, regions) {
  const rows = [], cols = [], yards = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) {
    rows.push(Array.from({ length: n }, (_, c) => i * n + c));
    cols.push(Array.from({ length: n }, (_, r) => r * n + i));
  }
  for (let cell = 0; cell < n * n; cell++) yards[regions[cell]].push(cell);
  const units = [
    ...rows.map((cells, index) => ({ type: 'row', index, cells })),
    ...cols.map((cells, index) => ({ type: 'col', index, cells })),
    ...yards.map((cells, index) => ({ type: 'yard', index, cells })),
  ];
  const near = [];
  for (let cell = 0; cell < n * n; cell++) {
    const r = Math.floor(cell / n), c = cell % n, list = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const rr = r + dr, cc = c + dc;
        if (rr >= 0 && rr < n && cc >= 0 && cc < n) list.push(rr * n + cc);
      }
    }
    near.push(list);
  }
  return { n, regions, rows, cols, yards, units, near };
}

/** Every cell a dog on `cell` rules out (row, column, colour, neighbours). */
export function claimedBy(geo, cell) {
  const { n, regions, rows, cols, yards, near } = geo;
  const r = Math.floor(cell / n), c = cell % n;
  const out = new Set([...rows[r], ...cols[c], ...yards[regions[cell]], ...near[cell]]);
  out.delete(cell);
  return out;
}

/** Does a set of dogs (array of cells) break any rule? Returns the clashing pair or null. */
export function findClash(geo, dogs) {
  const { n, regions } = geo;
  for (let i = 0; i < dogs.length; i++) {
    for (let j = i + 1; j < dogs.length; j++) {
      const a = dogs[i], b = dogs[j];
      const ra = Math.floor(a / n), ca = a % n, rb = Math.floor(b / n), cb = b % n;
      if (ra === rb) return { a, b, why: 'row' };
      if (ca === cb) return { a, b, why: 'col' };
      if (regions[a] === regions[b]) return { a, b, why: 'yard' };
      if (Math.abs(ra - rb) <= 1 && Math.abs(ca - cb) <= 1) return { a, b, why: 'touch' };
    }
  }
  return null;
}

// ── Brute force ────────────────────────────────────────────────────────────

/**
 * Count solutions (stopping at `limit`). Returns { count, solutions } where
 * solutions holds up to `limit` column-per-row arrays.
 */
export function countSolutions(n, regions, limit = 2) {
  const solutions = [];
  const cols = new Int8Array(n);
  let count = 0;
  const go = (r, colMask, yardMask, prev) => {
    if (count >= limit) return;
    if (r === n) {
      count++;
      solutions.push(Array.from(cols));
      return;
    }
    for (let c = 0; c < n; c++) {
      if (colMask & (1 << c)) continue;
      if (prev >= 0 && Math.abs(prev - c) <= 1) continue;
      const y = regions[r * n + c];
      if (yardMask & (1 << y)) continue;
      cols[r] = c;
      go(r + 1, colMask | (1 << c), yardMask | (1 << y), c);
      if (count >= limit) return;
    }
  };
  go(0, 0, 0, -1);
  return { count, solutions };
}

// ── Logic ──────────────────────────────────────────────────────────────────

const unknownsOf = (cells, state) => cells.filter((c) => state[c] === UNKNOWN);
const hasDog = (cells, state) => cells.some((c) => state[c] === DOG);

function combinations(items, k, fn) {
  const pick = [];
  const rec = (start) => {
    if (pick.length === k) return fn(pick);
    for (let i = start; i <= items.length - (k - pick.length); i++) {
      pick.push(items[i]);
      if (rec(i + 1)) return true;
      pick.pop();
    }
    return false;
  };
  return rec(0);
}

/**
 * The easiest deduction available, or null if the solver is stuck (or done).
 * A step is { tech, place?: cell, blanks: cell[], unit?, units?, lines?, cell? }.
 * `maxTech` limits which techniques may be used.
 */
export function nextStep(geo, state, maxTech = TECH.GROUP) {
  const { n, regions, units, rows, cols, yards } = geo;

  // CLAIM: a dog's row, column, colour and neighbours are blank.
  for (let cell = 0; cell < n * n; cell++) {
    if (state[cell] !== DOG) continue;
    const blanks = [...claimedBy(geo, cell)].filter((c) => state[c] === UNKNOWN);
    if (blanks.length) return { tech: TECH.CLAIM, cell, blanks };
  }
  if (maxTech < TECH.SINGLE) return null;

  // SINGLE: a unit with no dog and one square left.
  for (const unit of units) {
    if (hasDog(unit.cells, state)) continue;
    const u = unknownsOf(unit.cells, state);
    if (u.length === 1) return { tech: TECH.SINGLE, place: u[0], unit, blanks: [] };
    if (u.length === 0) return { tech: -1, broken: unit, blanks: [] }; // contradiction
  }
  if (maxTech < TECH.CONFINED) return null;

  // CONFINED: a colour whose squares all sit in one row/column claims that line;
  // a row/column whose squares all sit in one colour claims that colour.
  for (let y = 0; y < n; y++) {
    if (hasDog(yards[y], state)) continue;
    const u = unknownsOf(yards[y], state);
    for (const axis of ['row', 'col']) {
      const idx = new Set(u.map((c) => (axis === 'row' ? Math.floor(c / n) : c % n)));
      if (idx.size !== 1) continue;
      const line = [...idx][0];
      const lineCells = axis === 'row' ? rows[line] : cols[line];
      const blanks = lineCells.filter((c) => state[c] === UNKNOWN && regions[c] !== y);
      if (blanks.length) return { tech: TECH.CONFINED, unit: units[2 * n + y], line: { type: axis, index: line }, blanks };
    }
  }
  for (const unit of units) {
    if (unit.type === 'yard' || hasDog(unit.cells, state)) continue;
    const u = unknownsOf(unit.cells, state);
    const ys = new Set(u.map((c) => regions[c]));
    if (ys.size !== 1) continue;
    const y = [...ys][0];
    const blanks = yards[y].filter((c) => state[c] === UNKNOWN && !unit.cells.includes(c));
    if (blanks.length) return { tech: TECH.CONFINED, unit, yard: y, blanks };
  }
  if (maxTech < TECH.BLOCKER) return null;

  // BLOCKER: a dog here would wipe out every square left in some unit.
  const open = units.filter((u) => !hasDog(u.cells, state)).map((u) => ({ unit: u, left: unknownsOf(u.cells, state) }));
  for (let cell = 0; cell < n * n; cell++) {
    if (state[cell] !== UNKNOWN) continue;
    const gone = claimedBy(geo, cell);
    for (const { unit, left } of open) {
      if (left.includes(cell)) continue;
      if (left.every((c) => gone.has(c))) return { tech: TECH.BLOCKER, cell, unit, blanks: [cell] };
    }
  }
  if (maxTech < TECH.GROUP) return null;

  // GROUP: k colours whose squares all lie inside k rows (or columns) fill those
  // lines, so nothing else in those lines can hold a dog. And the reverse: k rows
  // (or columns) whose squares all lie inside k colours fill those colours.
  const openYards = [];
  for (let y = 0; y < n; y++) if (!hasDog(yards[y], state)) openYards.push(y);
  for (let k = 2; k < openYards.length; k++) {
    for (const axis of ['row', 'col']) {
      let found = null;
      combinations(openYards, k, (ys) => {
        const lines = new Set();
        for (const y of ys) {
          for (const c of yards[y]) if (state[c] === UNKNOWN) lines.add(axis === 'row' ? Math.floor(c / n) : c % n);
          if (lines.size > k) return false;
        }
        if (lines.size !== k) return false;
        const set = new Set(ys);
        const blanks = [];
        for (const line of lines) {
          for (const c of axis === 'row' ? rows[line] : cols[line]) if (state[c] === UNKNOWN && !set.has(regions[c])) blanks.push(c);
        }
        if (!blanks.length) return false;
        found = { tech: TECH.GROUP, yards: [...ys], lines: { type: axis, list: [...lines].sort((a, b) => a - b) }, blanks };
        return true;
      });
      if (found) return found;
    }
    for (const axis of ['row', 'col']) {
      const lineList = (axis === 'row' ? rows : cols).map((cells, i) => ({ cells, i })).filter((l) => !hasDog(l.cells, state));
      if (k >= lineList.length) continue;
      let found = null;
      combinations(lineList, k, (ls) => {
        const ys = new Set();
        for (const l of ls) {
          for (const c of l.cells) if (state[c] === UNKNOWN) ys.add(regions[c]);
          if (ys.size > k) return false;
        }
        if (ys.size !== k) return false;
        const inLines = new Set(ls.flatMap((l) => l.cells));
        const blanks = [];
        for (const y of ys) for (const c of yards[y]) if (state[c] === UNKNOWN && !inLines.has(c)) blanks.push(c);
        if (!blanks.length) return false;
        found = { tech: TECH.GROUP, yards: [...ys].sort((a, b) => a - b), lines: { type: axis, list: ls.map((l) => l.i) }, reverse: true, blanks };
        return true;
      });
      if (found) return found;
    }
  }
  return null;
}

/** Apply a step to a state array (in place). */
export function applyStep(state, step) {
  if (step.place != null) state[step.place] = DOG;
  for (const c of step.blanks) if (state[c] === UNKNOWN) state[c] = BLANK;
}

/**
 * Solve by logic alone. Returns { solved, hardest, steps, counts, state }.
 * `counts[t]` is how many steps of technique t were needed.
 */
export function logicSolve(geo, maxTech = TECH.GROUP, start = null) {
  const total = geo.n * geo.n;
  const state = start ? Uint8Array.from(start) : new Uint8Array(total);
  const counts = [0, 0, 0, 0, 0];
  let hardest = 0, steps = 0;
  for (let guard = 0; guard < total * 4; guard++) {
    const dogs = state.reduce((a, s) => a + (s === DOG), 0);
    if (dogs === geo.n) {
      // Mark the remaining squares blank so the state is complete.
      for (let c = 0; c < total; c++) if (state[c] === UNKNOWN) state[c] = BLANK;
      return { solved: true, hardest, steps, counts, state };
    }
    const step = nextStep(geo, state, maxTech);
    if (!step || step.tech < 0) break;
    applyStep(state, step);
    steps++;
    counts[step.tech]++;
    if (step.tech > hardest) hardest = step.tech;
  }
  return { solved: false, hardest, steps, counts, state };
}
