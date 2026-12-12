// Daily leaderboard.
//
// Live mode (LEADERBOARD.supabaseUrl set): scores go to Supabase through the
// SQL functions in supabase/migrations/. The server re-computes each score from
// the raw time and power-up counts, keeps only a player's first finish per day,
// and never exposes player ids.
//
// Preview mode (no URL): nothing leaves the device. The board is filled with
// sample players generated from the day's seed, and the UI labels it as a
// preview, so the whole flow (ranks, rewards) can be tried before launch.

import { LEADERBOARD } from '../config.js';
import { dailyScore } from '../core/difficulty.js';
import { hashSeed, mulberry32 } from '../core/rng.js';

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

const ADJ = ['Brave', 'Fluffy', 'Zoomy', 'Sleepy', 'Happy', 'Waggy', 'Bouncy', 'Sniffy', 'Speedy', 'Cosy', 'Jolly', 'Clever', 'Tiny', 'Mighty', 'Lucky'];
const NOUN = ['Beagle', 'Husky', 'Pug', 'Poodle', 'Corgi', 'Collie', 'Puppy', 'Spaniel', 'Terrier', 'Shiba', 'Lab', 'Pointer', 'Hound', 'Setter', 'Retriever'];

export class Leaderboard {
  /** `me()` returns { id, name, log } where log is the player's daily results by day. */
  constructor({ me }) {
    this.me = me;
    this.cfg = LEADERBOARD;
  }

  get live() {
    return !!(this.cfg.supabaseUrl && this.cfg.anonKey);
  }

  async rpc(fn, body) {
    const res = await withTimeout(fetch(`${this.cfg.supabaseUrl.replace(/\/$/, '')}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: this.cfg.anonKey, Authorization: `Bearer ${this.cfg.anonKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }), 7000);
    if (!res.ok) throw new Error(`leaderboard ${fn}: ${res.status}`);
    return res.json();
  }

  /** Submit a finished daily. Returns { rank, total, score } or null if offline. */
  async submit(day, entry) {
    const me = this.me();
    if (!this.live) return this.previewStanding(day);
    try {
      const rows = await this.rpc('submit_daily_score', {
        p_day: day, p_player: me.id, p_name: me.name,
        p_ms: Math.round(entry.ms), p_mistakes: entry.mistakes, p_dogs: entry.dogs, p_hints: entry.hints, p_blanks: entry.blanks,
      });
      return normStanding(rows);
    } catch (err) {
      console.warn('[leaderboard] submit failed', err);
      return null;
    }
  }

  /** Where the player stands on a day's board, or null. */
  async standing(day) {
    if (!this.live) return this.previewStanding(day);
    try {
      return normStanding(await this.rpc('daily_standing', { p_day: day, p_player: this.me().id }));
    } catch {
      return null;
    }
  }

  /** The top of a day's board: { rows, total, preview } or null if offline. */
  async top(day, limit = this.cfg.shown) {
    if (!this.live) return this.previewTop(day, limit);
    try {
      const [rows, standing] = await Promise.all([this.rpc('daily_top', { p_day: day, p_limit: limit }), this.standing(day)]);
      const me = this.me();
      const total = rows.length ? Number(rows[0].total) : standing?.total || 0;
      return {
        preview: false,
        total,
        standing,
        rows: rows.map((r) => ({
          rank: Number(r.rank), name: r.player_name, ms: r.ms, score: r.score,
          mistakes: r.mistakes, dogs: r.dogs, hints: r.hints, blanks: r.blanks,
          me: !!standing && Number(r.rank) === standing.rank && r.player_name === me.name,
        })),
      };
    } catch (err) {
      console.warn('[leaderboard] top failed', err);
      return null;
    }
  }

  // ── Preview ──────────────────────────────────────────────────────────────

  /** Sample players for a day: deterministic, so the board is stable. */
  sample(day) {
    const rnd = mulberry32(hashSeed('doggydoku-board', day));
    const count = 60 + Math.floor(rnd() * 90);
    const median = 150 + rnd() * 120; // seconds
    const pen = this.cfg.penalties;
    const rows = [];
    for (let k = 0; k < count; k++) {
      // Log-normal finishing times around the median.
      const z = Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());
      const ms = Math.max(25, median * Math.exp(z * 0.45)) * 1000;
      const mistakes = rnd() < 0.6 ? 0 : rnd() < 0.7 ? 1 : 2;
      const hints = rnd() < 0.75 ? 0 : 1 + Math.floor(rnd() * 2);
      const dogs = rnd() < 0.9 ? 0 : 1;
      const blanks = rnd() < 0.85 ? 0 : 1;
      const name = `${ADJ[Math.floor(rnd() * ADJ.length)]} ${NOUN[Math.floor(rnd() * NOUN.length)]} ${10 + Math.floor(rnd() * 90)}`;
      rows.push({ name, ms, mistakes, hints, dogs, blanks, score: dailyScore({ ms, mistakes, dogs, hints, blanks }, pen) });
    }
    return rows;
  }

  previewRows(day) {
    const rows = this.sample(day);
    const mine = this.me().log?.[day];
    if (mine && mine.score != null) {
      rows.push({ name: this.me().name, ms: mine.ms, mistakes: mine.mistakes, hints: mine.hints, dogs: mine.dogs, blanks: mine.blanks, score: mine.score, me: true });
    }
    rows.sort((a, b) => a.score - b.score || (a.me ? -1 : 0));
    rows.forEach((r, i) => { r.rank = i + 1; });
    return rows;
  }

  previewStanding(day) {
    const rows = this.previewRows(day);
    const mine = rows.find((r) => r.me);
    return mine ? { rank: mine.rank, total: rows.length, score: mine.score } : null;
  }

  previewTop(day, limit) {
    const rows = this.previewRows(day);
    const mine = rows.find((r) => r.me);
    return {
      preview: true,
      total: rows.length,
      standing: mine ? { rank: mine.rank, total: rows.length, score: mine.score } : null,
      rows: rows.slice(0, limit),
    };
  }
}

function normStanding(rows) {
  const r = Array.isArray(rows) ? rows[0] : rows;
  if (!r || r.rank == null) return null;
  return { rank: Number(r.rank), total: Number(r.total), score: Number(r.score) };
}

/** The reward tier a rank earns (first match wins), or null. */
export function rewardTier(tiers, rank, total) {
  if (!rank || !total) return null;
  for (const t of tiers) {
    const limit = t.top >= 1 ? t.top : Math.max(1, Math.floor(total * t.top));
    if (rank <= limit) return t;
  }
  return null;
}
