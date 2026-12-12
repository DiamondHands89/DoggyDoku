// Save game. localStorage is the synchronous working copy; on native builds
// it is mirrored to Capacitor Preferences (UserDefaults / SharedPreferences),
// which the OS will not evict under storage pressure the way it may evict
// WebView storage.

import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { ECONOMY } from '../config.js';
import { getStars, setStars, totalStars } from '../core/progress.js';

const KEY = 'doggydoku.save.v1';

const ADJ = ['Brave', 'Fluffy', 'Zoomy', 'Sleepy', 'Happy', 'Waggy', 'Bouncy', 'Sniffy', 'Speedy', 'Cosy', 'Jolly', 'Clever'];
const NOUN = ['Beagle', 'Husky', 'Pug', 'Poodle', 'Corgi', 'Collie', 'Puppy', 'Spaniel', 'Terrier', 'Shiba', 'Lab', 'Pointer'];

export function randomName() {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  return `${pick(ADJ)} ${pick(NOUN)} ${Math.floor(10 + Math.random() * 90)}`;
}

function randomId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return 'p-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

const defaults = () => ({
  level: 1,               // the frontier: highest unlocked level
  stars: '',              // best stars per level, one char per level (see core/progress.js)
  totalStars: 0,
  powerups: { ...ECONOMY.startingPowerups },
  sound: true,
  haptics: true,
  autoBlank: false,       // blank a dog's row, column, colour and neighbours when it lands
  showTimer: true,
  theme: 'chroma',
  adsRemoved: false,
  playerId: randomId(),
  playerName: randomName(),
  // Today's daily puzzle, saved as you go so it resumes where you left it.
  daily: { day: null, cells: null, ms: 0, lives: 3, mistakes: 0, used: null, wrong: [], done: false, result: null },
  dailyStreak: { last: null, count: 0 },
  // Daily results by day key (kept ~2 weeks) and reward claims.
  dailyLog: {},
  claimed: {},
  mini: { day: null, runs: 0, best: 0 },
  ads: { levelsSinceInterstitial: 0, lastInterstitialAt: 0, lastRewardedAt: 0 },
  seen: {},
  installedAt: Date.now(),
});

function merge(base, extra) {
  const out = { ...base };
  for (const [k, v] of Object.entries(extra || {})) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object'
      ? { ...base[k], ...v }
      : v;
  }
  return out;
}

export const Save = {
  data: defaults(),

  async load() {
    let local = null;
    try { local = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* corrupt */ }
    let native = null;
    if (Capacitor.isNativePlatform()) {
      try {
        const { value } = await Preferences.get({ key: KEY });
        native = value ? JSON.parse(value) : null;
      } catch { /* ignore */ }
    }
    // Prefer whichever copy has progressed further.
    const pick = [local, native].filter(Boolean).sort((a, b) => (b.level || 0) - (a.level || 0))[0];
    this.data = merge(defaults(), pick);
    this.data.totalStars = totalStars(this.data.stars);
    if (!pick) this.save();
    return this.data;
  },

  save() {
    const json = JSON.stringify(this.data);
    try { localStorage.setItem(KEY, json); } catch { /* quota / private mode */ }
    if (Capacitor.isNativePlatform()) Preferences.set({ key: KEY, value: json }).catch(() => {});
  },

  update(fn) {
    fn(this.data);
    this.save();
  },

  starsFor(level) {
    return getStars(this.data.stars, level);
  },

  /** Records a result; returns the previous best. */
  recordStars(level, stars) {
    const prev = getStars(this.data.stars, level);
    this.data.stars = setStars(this.data.stars, level, stars);
    this.data.totalStars = totalStars(this.data.stars);
    return prev;
  },

  give(items) {
    for (const [k, v] of Object.entries(items)) this.data.powerups[k] = (this.data.powerups[k] || 0) + v;
    this.save();
  },

  reset() {
    const d = this.data;
    const keep = {
      sound: d.sound, haptics: d.haptics, autoBlank: d.autoBlank, showTimer: d.showTimer, theme: d.theme,
      adsRemoved: d.adsRemoved, playerId: d.playerId, playerName: d.playerName,
      // Keep today's daily as it is, so a reset can't buy a second leaderboard try.
      daily: d.daily, dailyLog: d.dailyLog, claimed: d.claimed, mini: d.mini,
    };
    this.data = { ...defaults(), ...keep };
    this.save();
  },
};
