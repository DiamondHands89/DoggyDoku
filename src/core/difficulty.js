// Levels, parks, the difficulty curve, the daily puzzle and scoring.
//
// Levels come in parks of 10. Level N is the same board for every player
// (seeded by N). The tenth level of each park is a "Big Walk": one size up and
// one technique harder. Difficulty is set by board size and by the hardest
// logic step a board needs (see TECH in solver.js), and rises slowly.

import { hashSeed } from './rng.js';
import { TECH } from './solver.js';
import { generate } from './generator.js';

export const LEVELS_PER_PARK = 10;

export const PARKS = [
  'Puppy Meadow', 'Bark Park', 'Puddle Lane', 'Fetch Fields', 'Biscuit Bay',
  'Sniffy Woods', 'Tailwag Trail', 'Pawprint Plaza', 'Frisbee Flats', 'Snooze Hill',
  'Squirrel Grove', 'Bone Canyon',
];

export function parkFor(level) {
  const index = Math.floor((level - 1) / LEVELS_PER_PARK);
  const lap = Math.floor(index / PARKS.length);
  const name = PARKS[index % PARKS.length] + (lap ? ` ${['', 'II', 'III', 'IV', 'V'][Math.min(lap, 4)] || lap + 1}` : '');
  return { index, number: index + 1, name, first: index * LEVELS_PER_PARK + 1 };
}

export const isBigWalk = (level) => level % LEVELS_PER_PARK === 0;

/** Board size and technique band for a level. */
export function levelConfig(level) {
  let n, minTech, maxTech;
  if (level <= 2) [n, minTech, maxTech] = [5, 0, TECH.SINGLE];
  else if (level <= 10) [n, minTech, maxTech] = [5, TECH.SINGLE, TECH.CONFINED];
  else if (level <= 30) [n, minTech, maxTech] = [6, TECH.SINGLE, TECH.CONFINED];
  else if (level <= 60) [n, minTech, maxTech] = [7, TECH.CONFINED, TECH.BLOCKER];
  else if (level <= 120) [n, minTech, maxTech] = [8, TECH.CONFINED, TECH.BLOCKER];
  else if (level <= 250) [n, minTech, maxTech] = [8, TECH.BLOCKER, TECH.GROUP];
  else if (level <= 500) [n, minTech, maxTech] = [9, TECH.BLOCKER, TECH.GROUP];
  else [n, minTech, maxTech] = [level % 3 === 0 ? 10 : 9, TECH.BLOCKER, TECH.GROUP];
  if (isBigWalk(level)) {
    n = Math.min(10, n + 1);
    minTech = Math.min(TECH.GROUP, minTech + 1);
    maxTech = Math.max(maxTech, minTech);
  }
  // Yards get stringier (harder to read) as levels rise.
  const shape = Math.min(0.8, 0.3 + level / 1500);
  return { n, minTech, maxTech, shape };
}

const cache = new Map();
function cached(key, make) {
  if (!cache.has(key)) {
    if (cache.size > 24) cache.delete(cache.keys().next().value);
    cache.set(key, make());
  }
  return cache.get(key);
}

export function buildLevel(level) {
  return cached(`L${level}`, () => {
    const cfg = levelConfig(level);
    const p = generate({ ...cfg, seed: hashSeed('doggydoku', level) });
    return { ...p, level, kind: isBigWalk(level) ? 'bigwalk' : 'level', park: parkFor(level) };
  });
}

/** Stars by lives left when the last dog lands. */
export const starsFor = (livesLeft) => Math.max(1, Math.min(3, livesLeft));

export function treatsFor(level, stars) {
  const base = 10 + Math.min(40, Math.floor(level / 10) * 2);
  return Math.round(base * (isBigWalk(level) ? 2 : 1) * [0, 0.6, 0.8, 1][stars]);
}

// ── Daily puzzle ───────────────────────────────────────────────────────────

/** UTC day key, the same for every player at the same moment. */
export function dayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function shiftDay(key, days) {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return dayKey(d);
}

/** Board size by weekday: gentle on Monday, biggest at the weekend. */
export function dailyConfig(key) {
  const wd = new Date(`${key}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  const n = [9, 7, 7, 8, 8, 8, 9][wd];
  return { n, minTech: TECH.BLOCKER, maxTech: TECH.GROUP, shape: 0.55 };
}

export function buildDaily(key) {
  return cached(`D${key}`, () => {
    const p = generate({ ...dailyConfig(key), seed: hashSeed('doggydoku-daily', key) });
    return { ...p, level: 0, kind: 'daily', day: key };
  });
}

/** Daily ranking: lower is better. Time plus penalties, in milliseconds. */
export function dailyScore({ ms, mistakes = 0, dogs = 0, hints = 0, blanks = 0 }, penalties) {
  return Math.round(ms + 1000 * (mistakes * penalties.mistake + dogs * penalties.dog + hints * penalties.hint + blanks * penalties.blanks));
}

export function formatTime(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? h + ':' : ''}${mm}:${String(sec).padStart(2, '0')}`;
}
