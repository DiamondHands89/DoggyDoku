import test from 'node:test';
import assert from 'node:assert/strict';
import { countSolutions, geometry, logicSolve, findClash, TECH } from '../src/core/solver.js';
import { generate } from '../src/core/generator.js';
import { buildLevel, buildDaily, levelConfig, dailyConfig, dayKey, shiftDay, dailyScore, formatTime, parkFor, starsFor } from '../src/core/difficulty.js';
import { Game, MARK, PUP, EMPTY } from '../src/core/game.js';
import { getStars, setStars, totalStars } from '../src/core/progress.js';

function checkPuzzle(p) {
  const { n, regions, solution } = p;
  assert.equal(regions.length, n * n);
  // n yards, each connected.
  for (let y = 0; y < n; y++) {
    const cells = regions.map((v, c) => (v === y ? c : -1)).filter((c) => c >= 0);
    assert.ok(cells.length > 0, `yard ${y} exists`);
    const seen = new Set([cells[0]]), stack = [cells[0]];
    while (stack.length) {
      const c = stack.pop(), r = Math.floor(c / n), k = c % n;
      for (const d of [r > 0 && c - n, r < n - 1 && c + n, k > 0 && c - 1, k < n - 1 && c + 1]) {
        if (d !== false && regions[d] === y && !seen.has(d)) { seen.add(d); stack.push(d); }
      }
    }
    assert.equal(seen.size, cells.length, `yard ${y} is in one piece`);
  }
  // The stored solution obeys every rule.
  const geo = geometry(n, regions);
  const dogs = solution.map((c, r) => r * n + c);
  assert.equal(findClash(geo, dogs), null);
  assert.equal(new Set(dogs.map((c) => regions[c])).size, n, 'one dog per colour');
  // Unique, and solvable by logic.
  const { count, solutions } = countSolutions(n, regions, 2);
  assert.equal(count, 1, 'exactly one solution');
  assert.deepEqual(solutions[0], solution);
  const res = logicSolve(geo);
  assert.ok(res.solved, 'solvable without guessing');
}

test('rule checker spots every kind of clash', () => {
  const n = 4, regions = [0, 0, 1, 1, 0, 0, 1, 1, 2, 2, 3, 3, 2, 2, 3, 3];
  const geo = geometry(n, regions);
  assert.equal(findClash(geo, [0, 3]).why, 'row');
  assert.equal(findClash(geo, [0, 12]).why, 'col');
  assert.equal(findClash(geo, [0, 5]).why, 'yard');
  assert.equal(findClash(geo, [5, 10]).why, 'touch');
  assert.equal(findClash(geo, [1, 7, 8, 14]), null);
});

test('generated boards are valid, unique and logic-solvable (levels 1–120)', () => {
  for (let L = 1; L <= 120; L++) checkPuzzle(buildLevel(L));
});

test('a sample of deep levels is valid too', () => {
  for (const L of [150, 200, 250, 300, 333, 499, 500, 501, 750, 1000, 2500]) checkPuzzle(buildLevel(L));
});

test('levels are deterministic', () => {
  const a = generate({ n: 7, seed: 1234 }), b = generate({ n: 7, seed: 1234 });
  assert.deepEqual(a, b);
});

test('difficulty bands are respected', () => {
  for (let L = 1; L <= 80; L++) {
    const cfg = levelConfig(L), p = buildLevel(L);
    assert.equal(p.n, cfg.n);
    assert.ok(p.grade.hardest <= cfg.maxTech, `level ${L} too hard`);
  }
  assert.equal(levelConfig(1).n, 5);
  assert.equal(levelConfig(10).n, 6, 'Big Walk is one size up');
  assert.ok(levelConfig(600).n >= 9);
  assert.equal(parkFor(1).name, 'Puppy Meadow');
  assert.equal(parkFor(11).number, 2);
});

test('the daily puzzle is the same for everyone and changes each day', () => {
  const k = '2026-12-12';
  const a = buildDaily(k), b = buildDaily(k), c = buildDaily(shiftDay(k, 1));
  assert.deepEqual(a.regions, b.regions);
  assert.notDeepEqual(a.regions, c.regions);
  checkPuzzle(a);
  assert.equal(a.n, dailyConfig(k).n);
  assert.ok(a.grade.hardest >= TECH.BLOCKER || a.n <= 7);
  assert.equal(shiftDay('2026-12-31', 1), '2027-01-01');
  assert.match(dayKey(), /^\d{4}-\d{2}-\d{2}$/);
});

test('a week of daily puzzles is valid', () => {
  for (let d = 0; d < 7; d++) checkPuzzle(buildDaily(shiftDay('2026-12-07', d)));
});

test('scoring and time formatting', () => {
  const pen = { mistake: 30, dog: 60, hint: 20, blanks: 25 };
  assert.equal(dailyScore({ ms: 90000 }, pen), 90000);
  assert.equal(dailyScore({ ms: 90000, mistakes: 1, hints: 2 }, pen), 160000);
  assert.equal(formatTime(65000), '1:05');
  assert.equal(formatTime(3725000), '1:02:05');
  assert.equal(starsFor(3), 3);
  assert.equal(starsFor(0), 1);
});

test('game: taps cycle, right dogs stay, wrong dogs cost a life', () => {
  const p = buildLevel(5);
  const g = new Game(p);
  const right = p.solution[0];
  const wrong = (right + 2) % p.n === right ? 0 : (right + 2) % p.n;
  assert.equal(g.tap(right).type, 'mark');
  assert.equal(g.cells[right], MARK);
  assert.equal(g.tap(right).type, 'dog');
  assert.equal(g.cells[right], PUP);
  const res = g.placeDog(wrong);
  assert.equal(res.type, 'mistake');
  assert.equal(g.lives, 2);
  assert.equal(res.clash.why, 'row', 'explains the clash with the dog already down');
  assert.equal(g.cells[wrong], MARK);
  // Rewind gives the life back and clears the square.
  assert.ok(g.canRewind);
  assert.equal(g.rewind(), wrong);
  assert.equal(g.lives, 3);
  assert.equal(g.cells[wrong], EMPTY);
  // Undo takes back ordinary moves.
  g.undo();
  assert.equal(g.cells[right], MARK);
});

test('game: three mistakes end the attempt', () => {
  const p = buildLevel(12);
  const g = new Game(p);
  let k = 0;
  for (let c = 0; c < p.n * p.n && !g.over; c++) if (!g.isAnswer(c)) { g.placeDog(c); k++; }
  assert.equal(k, 3);
  assert.ok(g.over);
  assert.equal(g.tap(0).type, 'none');
  g.rewind();
  assert.ok(!g.over, 'a rewind brings the player back');
});

test('game: hints, Fetch and Dig only ever reveal the truth, and finish the board', () => {
  for (const L of [3, 25, 77, 140]) {
    const p = buildLevel(L);
    const g = new Game(p);
    // A wrong blank on a dog square is pointed out first.
    g.mark(p.solution[0], MARK);
    assert.equal(g.hint().tech, 'wrong-blank');
    g.applyHint(g.hint());
    const dug = g.freeBlanks();
    assert.ok(dug.length > 0);
    for (const c of dug) assert.ok(!g.isAnswer(c), 'Dig never blanks a dog square');
    let guard = 0;
    while (!g.solved && guard++ < 400) {
      const h = g.hint();
      assert.ok(h, 'a hint is always available');
      g.applyHint(h);
    }
    assert.ok(g.solved, `hints alone solve level ${L}`);
    assert.equal(g.lives, 3, 'hints never cost a life');
    const g2 = new Game(p);
    for (let k = 0; k < p.n; k++) assert.ok(g2.isAnswer(g2.freeDog()));
    assert.ok(g2.solved);
  }
});

test('auto-blank claims a dog’s squares and undoes as one move', () => {
  const p = buildLevel(8);
  const g = new Game(p);
  const cell = p.solution[0];
  g.placeDog(cell);
  const blanks = g.claimAround(cell);
  assert.ok(blanks.length >= p.n);
  g.undo();
  for (const c of blanks) assert.equal(g.cells[c], EMPTY);
});

test('star storage', () => {
  let s = '';
  s = setStars(s, 3, 2);
  assert.equal(getStars(s, 3), 2);
  s = setStars(s, 3, 1);
  assert.equal(getStars(s, 3), 2, 'never lowers a best');
  assert.equal(totalStars(setStars(s, 1, 3)), 5);
});

test('leaderboard prize tiers and the preview board', async () => {
  const { rewardTier, Leaderboard } = await import('../src/services/leaderboard.js');
  const { DAILY_REWARDS } = await import('../src/config.js');
  assert.equal(rewardTier(DAILY_REWARDS, 1, 50).label, '1st place');
  assert.equal(rewardTier(DAILY_REWARDS, 3, 50).label, 'Top 3');
  assert.equal(rewardTier(DAILY_REWARDS, 9, 50).label, 'Top 10');
  assert.equal(rewardTier(DAILY_REWARDS, 12, 50).label, 'Top 25%');
  assert.equal(rewardTier(DAILY_REWARDS, 13, 50), null);
  assert.equal(rewardTier(DAILY_REWARDS, 1, 1).label, '1st place');
  assert.equal(rewardTier(DAILY_REWARDS, null, 10), null);

  const log = {};
  const lb = new Leaderboard({ me: () => ({ id: 'x', name: 'Test Pup', log }) });
  assert.equal(lb.live, false);
  const day = '2026-12-12';
  assert.equal(lb.previewStanding(day), null, 'no standing before finishing');
  const a = lb.previewTop(day, 10), b = lb.previewTop(day, 10);
  assert.deepEqual(a.rows.map((r) => r.name), b.rows.map((r) => r.name), 'sample board is stable');
  log[day] = { ms: 1000, score: 1000, mistakes: 0, dogs: 0, hints: 0, blanks: 0 };
  const st = lb.previewStanding(day);
  assert.equal(st.rank, 1);
  assert.equal(lb.previewTop(day, 5).rows[0].me, true);
  const sorted = lb.previewTop(day, 500).rows.map((r) => r.score);
  assert.deepEqual(sorted, [...sorted].sort((x, y) => x - y));
});
