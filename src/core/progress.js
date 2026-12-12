// Per-level best stars, stored as a compact string: character k is the best
// star count ('0'–'3') for level k+1, where 0 means not cleared (never played,
// or skipped). One byte per level keeps saves tiny even for players thousands
// of levels deep (no cap, no trimming).

import { LEVELS_PER_PARK as LEVELS_PER_WORLD } from './difficulty.js';

export function getStars(str, level) {
  const c = str.charCodeAt(level - 1);
  return c >= 48 && c <= 51 ? c - 48 : 0;
}

/** Returns the new string; never lowers an existing best. */
export function setStars(str, level, stars) {
  const s = Math.max(0, Math.min(3, stars | 0));
  if (s <= getStars(str, level)) return str;
  const padded = str.length >= level ? str : str + '0'.repeat(level - str.length);
  return padded.slice(0, level - 1) + s + padded.slice(level);
}

export function totalStars(str) {
  let t = 0;
  for (let i = 0; i < str.length; i++) t += getStars(str, i + 1);
  return t;
}

/** Lowest unlocked, already-reached level with fewer than 3 stars. */
export function nextToPerfect(str, frontier) {
  for (let L = 1; L < frontier; L++) if (getStars(str, L) < 3) return L;
  return null;
}

export function parkLevels(worldIndex) {
  const first = worldIndex * LEVELS_PER_WORLD + 1;
  return Array.from({ length: LEVELS_PER_WORLD }, (_, k) => first + k);
}

/** Stars earned in a park and the max available among its unlocked levels. */
export function parkSummary(str, worldIndex, frontier) {
  let earned = 0, unlocked = 0, perfect = 0;
  for (const L of parkLevels(worldIndex)) {
    if (L > frontier) continue;
    unlocked++;
    const s = getStars(str, L);
    earned += s;
    if (s === 3) perfect++;
  }
  return { earned, max: unlocked * 3, unlocked, perfect };
}
