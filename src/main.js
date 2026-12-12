// DoggyDoku — game controller: screens, game flow, power-ups, the daily walk
// and its leaderboard, Squirrel Chase, settings and ad placements.

import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';

import { Game, START_LIVES, MARK, EMPTY } from './core/game.js';
import { TECH } from './core/solver.js';
import {
  buildLevel, buildDaily, parkFor, levelConfig, starsFor, isBigWalk, dayKey, shiftDay,
  dailyScore, formatTime, LEVELS_PER_PARK,
} from './core/difficulty.js';
import { parkLevels } from './core/progress.js';
import { Board } from './render/board.js';
import { Ambient } from './render/ambient.js';
import { drawDog, BREEDS } from './render/dog.js';
import { Chase } from './mini/chase.js';
import { THEMES, themeById } from './themes.js';
import { Save, randomName } from './services/storage.js';
import { Sfx } from './services/audio.js';
import { Haptic } from './services/haptics.js';
import { AdManager } from './services/ads.js';
import { Store } from './services/iap.js';
import { Analytics } from './services/analytics.js';
import { Leaderboard, rewardTier } from './services/leaderboard.js';
import { AD_RULES, IAP, APP, POWERUPS, POWERUP_IDS, ECONOMY, LEADERBOARD, DAILY_REWARDS, MINI } from './config.js';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const sfx = new Sfx();
const ambient = new Ambient($('#ambient'));
const board = new Board($('#board'), { onTap: handleTap, onPaint: handlePaint });
const chase = new Chase($('#chase-canvas'), {
  sfx,
  haptic: Haptic,
  onScore: (score) => { $('#chase-score').textContent = score; },
  onEnd: (r) => endChase(r),
});

let theme = THEMES[0];
let game = null; //    the attempt in progress
let puzzle = null; //  the board being played
let mode = 'level'; // 'level' | 'daily'
let screen = 'home';
let ended = null; //   null | 'won' | 'lost'
let busy = false; //   an ad or transition is in progress
let elapsed = 0; //    ms on the clock for this board
let carry = null; //   daily only: penalties from earlier attempts today
let hint = null; //    the hint on screen
let lastSaveTick = 0;

const ads = new AdManager({
  save: Save,
  onBannerHeight: (h) => {
    document.documentElement.style.setProperty('--banner-h', `${Math.round(h)}px`);
    requestAnimationFrame(() => { board.resize(); chase.resize(); });
  },
  onAdOpen: () => { busy = true; sfx.ctx?.suspend(); },
  onAdClose: () => { busy = false; if (Save.data.sound) sfx.ctx?.resume(); },
});

const store = new Store({
  onRemoveAds: () => {
    if (Save.data.adsRemoved) return;
    Save.update((d) => { d.adsRemoved = true; });
    ads.onAdsRemoved();
    refreshNoAdsButtons();
    toast('Ads removed — thank you! ✨');
  },
  onCoins: () => {},
});

const leaderboard = new Leaderboard({
  me: () => ({ id: Save.data.playerId, name: Save.data.playerName, log: Save.data.dailyLog }),
});

// ── Boot ────────────────────────────────────────────────────────────────────

async function boot() {
  await Save.load();
  sfx.enabled = Save.data.sound;
  Haptic.enabled = Save.data.haptics;
  applyTheme(themeById(Save.data.theme));
  refreshHome();
  refreshInventory(false);
  refreshNoAdsButtons();
  $('#set-version').textContent = `${APP.name} v${APP.version}`;

  bindUi();
  requestAnimationFrame(loop);

  if (Capacitor.isNativePlatform()) {
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    if (Capacitor.getPlatform() === 'android') StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
    App.addListener('backButton', onBackButton);
    App.addListener('appStateChange', ({ isActive }) => { if (isActive && screen === 'home') refreshHome(); });
    SplashScreen.hide().catch(() => {});
  }

  if (!Save.data.seen.howto) {
    Save.update((d) => { d.seen.howto = true; });
    setTimeout(openHowto, 500);
  }

  await ads.init();
  await store.init();
  $('#set-privacy').hidden = !ads.privacyOptionsRequired;
  maybeShowBanner();
  retryPendingDaily();
  setTimeout(checkDailyRewards, 900);
}

// ── Main loop ───────────────────────────────────────────────────────────────

let last = performance.now();
let paused = false;

const anyModal = () => $$('.modal').some((m) => !m.hidden);
const clockRunning = () => game && !ended && !busy && screen === 'game' && !anyModal() && !paused;

function loop(now) {
  const dt = Math.min(50, now - last);
  last = now;
  if (!paused) {
    ambient.frame(now, dt);
    if (screen === 'game') {
      if (clockRunning()) {
        elapsed += dt;
        if (Math.floor(elapsed / 1000) !== Math.floor((elapsed - dt) / 1000)) refreshTimer();
        if (mode === 'daily' && now - lastSaveTick > 3000) { lastSaveTick = now; saveDaily(); }
      }
      board.frame(now, dt);
    } else if (screen === 'chase') {
      if (!busy && !anyModal()) chase.frame(now, dt);
    }
  }
  requestAnimationFrame(loop);
}
document.addEventListener('visibilitychange', () => {
  paused = document.hidden;
  last = performance.now();
  if (paused && mode === 'daily' && game && !ended) saveDaily();
});
window.addEventListener('resize', () => { ambient.resize(); board.resize(); chase.resize(); });

// ── Theme ───────────────────────────────────────────────────────────────────

function applyTheme(t) {
  theme = t;
  const root = document.documentElement.style;
  root.setProperty('--accent', t.accent);
  root.setProperty('--accent2', t.accent2);
  root.setProperty('--ink', t.ink);
  root.setProperty('--bg', t.bg[1]);
  root.setProperty('--glass-strong', `color-mix(in srgb, ${t.bg[1]} 78%, transparent)`);
  document.querySelector('meta[name=theme-color]').setAttribute('content', t.bg[1]);
  ambient.setTheme(t);
  board.setTheme(t);
  chase.setTheme(t);
  drawLogoDogs();
}

const yardName = (y) => theme.yards[y][0];
const dogName = (y) => BREEDS[y % BREEDS.length].name;

// ── Screens ─────────────────────────────────────────────────────────────────

function showScreen(name) {
  screen = name;
  $$('.screen').forEach((el) => el.classList.toggle('active', el.id === name));
  if (name === 'home') refreshHome();
  maybeShowBanner();
}

function maybeShowBanner() {
  if (Save.data.level >= AD_RULES.bannerFirstLevel) ads.showBanner();
}

function drawLogoDogs() {
  const c = $('#logo-dogs');
  if (!c) return;
  const ctx = c.getContext('2d');
  const dpr = 2;
  c.width = 300 * dpr;
  c.height = 90 * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const order = [1, 0, 3, 4, 6];
  order.forEach((b, k) => {
    const x = 34 + k * 58, y = 48 + (k % 2 ? -6 : 4);
    ctx.fillStyle = theme.yards[k][1];
    ctx.beginPath();
    ctx.roundRect(x - 27, y - 27, 54, 54, 14);
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 3;
    ctx.stroke();
    drawDog(ctx, x, y, 52, b, { mood: k === 2 ? 'happy' : 'calm' });
  });
}

function refreshHome() {
  const d = Save.data;
  const park = parkFor(d.level);
  let walked = 0;
  for (const L of parkLevels(park.index)) if (Save.starsFor(L) > 0) walked++;
  $('#home-level').textContent = d.level;
  $('#home-park').textContent = park.name;
  $('#home-park-num').textContent = park.number;
  $('#home-park-done').textContent = walked;
  $('#home-park-bar').style.width = `${(walked / LEVELS_PER_PARK) * 100}%`;
  $('#home-stars').textContent = d.totalStars.toLocaleString();
  const n = levelConfig(d.level).n;
  $('#home-size').textContent = `${n}×${n}`;
  $('#home-park-ico').textContent = ['🌼', '🌳', '💧', '🎾', '🏖️', '🌲', '🐾', '⛲', '🥏', '🌙', '🐿️', '🦴'][park.index % 12];
  refreshDailyCard();
  refreshChaseDot();
}

function refreshDailyCard() {
  const today = dayKey();
  const pz = buildDaily(today);
  $('#daily-size').textContent = `${pz.n}×${pz.n}`;
  const log = Save.data.dailyLog[today];
  const d = Save.data.daily;
  const go = $('#daily-go');
  if (log) {
    go.textContent = 'Results';
    go.classList.add('done');
    const rank = log.rank ? ` · #${log.rank} of ${log.total}` : '';
    $('#daily-sub').textContent = `Done in ${formatTime(log.ms)}${rank}`;
  } else if (d.day === today && d.cells) {
    go.textContent = 'Resume';
    go.classList.remove('done');
    $('#daily-sub').textContent = `In progress · ${formatTime(d.ms)} on the clock`;
  } else {
    go.textContent = 'Play';
    go.classList.remove('done');
    $('#daily-sub').textContent = 'Same puzzle for everyone · top placers win power-ups';
  }
  $('#board-dot').classList.toggle('on', !log);
}

// ── Inventory ───────────────────────────────────────────────────────────────

function refreshInventory(bump = true) {
  const inv = Save.data.powerups;
  $$('[data-inv]').forEach((el) => { el.textContent = inv[el.dataset.inv] || 0; });
  $$('[data-count]').forEach((el) => {
    const n = inv[el.dataset.count] || 0;
    el.textContent = n > 0 ? n : 'AD';
    el.classList.toggle('ad', n <= 0);
  });
  if (bump) $$('[data-inv-pill]').forEach((el) => { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); });
}

function give(items, why) {
  Save.give(items);
  refreshInventory();
  sfx.reward();
  Analytics.track('powerups_given', { why, ...items });
}

function rewardChips(items) {
  return Object.entries(items)
    .filter(([, v]) => v > 0)
    .map(([k, v], i) => `<div class="reward-chip" style="animation-delay:${i * 90}ms"><span class="e">${POWERUPS[k].emoji}</span><b>+${v}</b><small>${POWERUPS[k].name}</small></div>`)
    .join('');
}

function refreshNoAdsButtons() {
  const removed = Save.data.adsRemoved;
  $('#btn-noads').hidden = removed;
  $('#set-noads').hidden = removed;
  const price = store.priceOf(IAP.removeAdsProductId);
  if (price) $('#noads-price').textContent = price;
}

let toastTimer = 0;
function toast(msg, ms = 2400) {
  const el = $('#toast');
  el.innerHTML = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

// ── Modals ──────────────────────────────────────────────────────────────────

function openModal(id) {
  $(`#${id}`).hidden = false;
  board.inputEnabled = false;
}

function closeModal(id) {
  $(`#${id}`).hidden = true;
  if (!anyModal() && game && !ended) board.inputEnabled = true;
  if (mode === 'daily' && game && !ended) saveDaily();
}

const openModalId = () => $$('.modal').find((m) => !m.hidden)?.id;

// ── Starting a board ────────────────────────────────────────────────────────

function startLevel(L) {
  mode = 'level';
  puzzle = buildLevel(L);
  game = new Game(puzzle);
  carry = null;
  elapsed = 0;
  ended = null;
  const park = parkFor(L);
  $('#g-title').innerHTML = `Level <b>${L}</b>`;
  const sub = $('#g-sub');
  sub.textContent = isBigWalk(L) ? `★ Big Walk · ${park.name}` : park.name;
  sub.classList.toggle('special', isBigWalk(L));
  enterGame();
  showIntro(L);
  Analytics.track('level_start', { level: L, n: puzzle.n, grade: puzzle.grade.hardest });
}

function startDaily() {
  const today = dayKey();
  if (Save.data.dailyLog[today]) return openBoard('today');
  mode = 'daily';
  puzzle = buildDaily(today);
  game = new Game(puzzle);
  ended = null;
  const d = Save.data.daily;
  if (d.day === today && d.cells) {
    // Resume today's walk exactly where it was left.
    game.cells.set(d.cells);
    game.lives = d.lives;
    game.mistakes = d.mistakes;
    game.used = { ...game.used, ...d.used };
    game.wrong = d.wrong || [];
    elapsed = d.ms;
    carry = d.carry || { mistakes: 0, dogs: 0, hints: 0, blanks: 0 };
  } else {
    elapsed = 0;
    carry = { mistakes: 0, dogs: 0, hints: 0, blanks: 0 };
    Save.update((s) => { s.daily = { day: today, cells: Array.from(game.cells), ms: 0, lives: START_LIVES, mistakes: 0, used: game.used, wrong: [], carry, done: false }; });
  }
  const date = new Date(`${today}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  $('#g-title').innerHTML = 'Daily Walk';
  const sub = $('#g-sub');
  sub.textContent = `${date} · ${puzzle.n}×${puzzle.n}`;
  sub.classList.add('special');
  enterGame();
  if (game.over) setTimeout(onLost, 300);
  else if (!Save.data.seen.dailyTip) {
    Save.update((s) => { s.seen.dailyTip = true; });
    showIntroHtml(`The clock is running! Mistakes and power-ups add time on the <b>leaderboard</b>.`, 5500);
  }
  Analytics.track('daily_start', { day: today, n: puzzle.n, resumed: elapsed > 0 });
}

function enterGame() {
  hideHint();
  showScreen('game');
  $('#btn-undo').disabled = false;
  requestAnimationFrame(() => {
    board.setGame(game, theme);
    board.inputEnabled = true;
  });
  refreshHud();
  refreshTimer();
}

/** Daily totals across today's attempts (a restart keeps the penalties). */
function dailyTotals() {
  const u = game.used;
  return {
    mistakes: carry.mistakes + game.mistakes + u.rewinds,
    dogs: carry.dogs + u.dogs,
    hints: carry.hints + u.hints,
    blanks: carry.blanks + u.blanks,
  };
}

function saveDaily() {
  if (mode !== 'daily' || !game || !puzzle) return;
  Save.update((s) => {
    s.daily = {
      day: puzzle.day, cells: Array.from(game.cells), ms: Math.round(elapsed), lives: game.lives, mistakes: game.mistakes,
      used: { ...game.used }, wrong: game.wrong, carry, done: ended === 'won',
    };
  });
}

function restartBoard() {
  if (!game) return;
  if (mode === 'daily') {
    const t = dailyTotals();
    carry = { ...t };
    game = new Game(puzzle);
    ended = null;
    saveDaily();
    toast('Fresh board. The clock and penalties carry on.');
  } else {
    Analytics.track('level_restart', { level: puzzle.level });
    game = new Game(puzzle);
    elapsed = 0;
    ended = null;
  }
  hideHint();
  board.setGame(game, theme);
  board.inputEnabled = true;
  refreshHud();
  refreshTimer();
}

function refreshHud() {
  if (!game) return;
  $$('#g-lives i').forEach((el, k) => el.classList.toggle('off', k >= game.lives));
  $('#g-dogs').textContent = `${game.dogCount}/${game.n}`;
  $('#btn-undo').disabled = !game.history.length;
}

function refreshTimer() {
  $('#g-timer').textContent = formatTime(elapsed);
  $('#g-timer-pill').classList.toggle('hidden-time', !Save.data.showTimer && mode !== 'daily');
}

function heartFx(kind) {
  const hearts = $$('#g-lives i');
  const el = kind === 'lost' ? hearts[game.lives] : hearts[game.lives - 1];
  if (!el) return;
  el.classList.remove('lost', 'back');
  void el.offsetWidth;
  el.classList.add(kind);
}

let introTimer = 0;
function showIntroHtml(html, ms = 5000) {
  const el = $('#intro-toast');
  clearTimeout(introTimer);
  el.innerHTML = html;
  el.hidden = false;
  introTimer = setTimeout(() => { el.hidden = true; }, ms);
}

function showIntro(L) {
  const intros = {
    1: 'Tap once to blank a square <b>×</b>, twice for a <b>dog</b>.<br>One dog per row, column and colour!',
    2: 'Dogs <b>can’t touch</b>, not even corner to corner.',
    3: 'Drag across squares to <b>blank lots at once</b>.',
    11: 'Stuck? <b>Sniff</b> 👃 explains the next step.',
    31: 'Bigger yards now. Look for colours that fit in <b>one row or column</b>.',
  };
  const el = $('#intro-toast');
  if (intros[L] && !Save.data.seen[`intro${L}`]) {
    Save.update((d) => { d.seen[`intro${L}`] = true; });
    showIntroHtml(intros[L], L === 1 ? 9000 : 5500);
  } else if (isBigWalk(L)) {
    showIntroHtml('<b>Big Walk!</b> A bigger board, and a power-up for your first clear.', 4500);
  } else {
    el.hidden = true;
  }
}

// ── Moves ───────────────────────────────────────────────────────────────────

function handleTap(cell) {
  if (busy || !game || ended) return;
  sfx.unlock();
  const res = game.tap(cell);
  afterMove(res);
}

function handlePaint(cell, to) {
  if (busy || !game || ended) return;
  const res = game.mark(cell, to);
  if (res.type === 'mark') { board.marked(cell); sfx.mark(); }
  else if (res.type === 'clear') sfx.clear();
  refreshHud();
}

function afterMove(res) {
  if (!res || res.type === 'none') return;
  if (hint && res.type !== 'mark') hideHint();
  if (res.type === 'mark') {
    board.marked(res.cell);
    sfx.mark();
    Haptic.light();
  } else if (res.type === 'clear') {
    sfx.clear();
  } else if (res.type === 'dog') {
    dogLanded(res.cell);
  } else if (res.type === 'mistake') {
    onMistake(res);
  }
  refreshHud();
  if (mode === 'daily') saveDaily();
}

function dogLanded(cell) {
  board.dogLanded(cell);
  sfx.dog(game.dogCount - 1);
  Haptic.medium();
  if (Save.data.autoBlank) game.claimAround(cell);
  if (game.solved) onSolved();
}

function onMistake(res) {
  board.mistake(res.cell, res.clash);
  sfx.mistake();
  Haptic.warning();
  heartFx('lost');
  const n = game.n;
  const row = Math.floor(res.cell / n) + 1, col = (res.cell % n) + 1;
  let why = 'No dog belongs there.';
  if (res.clash) {
    const other = res.clash.a === res.cell ? res.clash.b : res.clash.a;
    const name = dogName(puzzle.regions[other]);
    why = {
      row: `${name} already has row ${row}.`,
      col: `${name} already has column ${col}.`,
      yard: `${name} already has the ${yardName(puzzle.regions[res.cell])} yard.`,
      touch: `That would touch ${name}!`,
    }[res.clash.why];
  }
  toast(`${why} ${res.over ? '' : `−1 life`}`);
  Analytics.track('mistake', { mode, level: puzzle.level, lives: game.lives, why: res.clash?.why || 'logic' });
  if (res.over) setTimeout(onLost, 650);
  else if (game.lives === 1 && (Save.data.powerups.rewind || 0) > 0) {
    $('[data-power="rewind"]').classList.add('glow');
    setTimeout(() => $('[data-power="rewind"]').classList.remove('glow'), 3600);
  }
}

function onUndo() {
  if (!game || ended || busy) return;
  const m = game.undo();
  if (!m) return toast('Nothing to undo');
  sfx.clear();
  refreshHud();
  if (mode === 'daily') saveDaily();
}

// ── Power-ups ───────────────────────────────────────────────────────────────

/** Can this power-up do anything right now? Returns an error string or null. */
function powerBlocked(id) {
  if (!game || ended === 'won') return 'Start a puzzle first';
  if (id === 'rewind') return game.canRewind ? null : 'No mistakes to rewind. Nice!';
  if (ended === 'lost') return 'Out of lives. Rewind first!';
  if (id === 'dig') {
    for (let c = 0; c < game.cells.length; c++) if (game.cells[c] === EMPTY && !game.isAnswer(c)) return null;
    return 'Every blank square is already marked';
  }
  return null;
}

function usePower(id) {
  if (busy) return;
  sfx.unlock();
  const err = powerBlocked(id);
  if (err) return toast(err);
  if ((Save.data.powerups[id] || 0) > 0) {
    Save.update((d) => { d.powerups[id]--; });
    refreshInventory(false);
    applyPower(id);
    return;
  }
  // None left: offer a rewarded ad.
  const p = POWERUPS[id];
  $('#power-emoji').textContent = p.emoji;
  $('#power-title').textContent = `Out of ${p.name}`;
  $('#power-sub').innerHTML = `${p.what}<br>Watch a short video to use one now.`;
  $('#power-ad-label').textContent = `${p.verb} free`;
  $('#power-ad').disabled = !ads.canShowRewarded;
  $('#power-ad').dataset.power = id;
  openModal('m-power');
}

async function powerFromAd() {
  const id = $('#power-ad').dataset.power;
  if (!(await rewarded(`power_${id}`))) return;
  closeModal('m-power');
  if (powerBlocked(id)) { give({ [id]: 1 }, 'ad_unused'); return; }
  applyPower(id);
}

function applyPower(id) {
  Analytics.track('power_used', { id, mode, level: puzzle.level });
  if (id === 'fetch') {
    hideHint();
    const cell = game.freeDog();
    if (cell == null) return;
    sfx.powerup();
    toast(`🎾 Fetch! ${dogName(puzzle.regions[cell])} found the spot.`);
    dogLanded(cell);
  } else if (id === 'sniff') {
    const step = game.hint();
    game.used.hints++;
    sfx.hint();
    Haptic.medium();
    showHint(step);
  } else if (id === 'dig') {
    hideHint();
    const cells = game.freeBlanks();
    board.dug(cells);
    sfx.dig();
    Haptic.medium();
    toast(`🦴 Dug up ${cells.length} blank square${cells.length === 1 ? '' : 's'}`);
  } else if (id === 'rewind') {
    const cell = game.rewind();
    if (cell == null) return;
    board.rewound(cell);
    sfx.rewind();
    Haptic.success();
    heartFx('back');
    if (ended === 'lost') {
      ended = null;
      closeModal('m-lose');
      board.inputEnabled = true;
    }
    toast('⏪ Rewound! Your life is back.');
  }
  refreshHud();
  if (mode === 'daily') saveDaily();
}

// ── Hints (Sniff) ───────────────────────────────────────────────────────────

const rc = (cell) => ({ r: Math.floor(cell / puzzle.n), c: cell % puzzle.n });
const lineName = (l) => (l.type === 'row' ? `row ${l.index + 1}` : `column ${l.index + 1}`);
const unitName = (u) => (u.type === 'yard' ? `the <b>${yardName(u.index)}</b> yard` : `<b>${lineName(u)}</b>`);
const listLines = (lines) => {
  const word = lines.type === 'row' ? 'rows' : 'columns';
  const nums = lines.list.map((i) => i + 1);
  return `<b>${word} ${nums.slice(0, -1).join(', ')}${nums.length > 1 ? ' and ' : ''}${nums[nums.length - 1]}</b>`;
};
const listYards = (ys) => {
  const names = ys.map((y) => `<b>${yardName(y)}</b>`);
  return `${names.slice(0, -1).join(', ')}${names.length > 1 ? ' and ' : ''}${names[names.length - 1]}`;
};

function lineCells(type, index) {
  const n = puzzle.n;
  return Array.from({ length: n }, (_, k) => (type === 'row' ? index * n + k : k * n + index));
}

function describe(step) {
  const n = puzzle.n, focus = new Set(), targets = new Set(step.blanks || []);
  let text = '';
  const addYard = (y) => puzzle.regions.forEach((v, c) => { if (v === y) focus.add(c); });
  const addUnit = (u) => u.cells.forEach((c) => focus.add(c));
  switch (step.tech) {
    case 'wrong-blank': {
      targets.add(step.cell);
      for (let c = 0; c < n * n; c++) focus.add(c);
      const { r, c } = rc(step.cell);
      text = `Sniff sniff… the blank in <b>row ${r + 1}, column ${c + 1}</b> is hiding a dog! Clear it and look again.`;
      break;
    }
    case 'reveal':
      text = 'A dog belongs on the highlighted square.';
      break;
    case TECH.CLAIM: {
      const y = puzzle.regions[step.cell];
      const { r, c } = rc(step.cell);
      focus.add(step.cell);
      for (const t of step.blanks) focus.add(t);
      text = `<b>${dogName(y)}</b> owns row ${r + 1}, column ${c + 1} and the ${yardName(y)} yard, and no dog can sit next to it. Blank those squares.`;
      break;
    }
    case TECH.SINGLE:
      addUnit(step.unit);
      text = `${unitName(step.unit)} has just <b>one open square</b> left, so its dog goes there.`;
      break;
    case TECH.CONFINED:
      if (step.line) {
        addYard(step.unit.index);
        lineCells(step.line.type, step.line.index).forEach((c) => focus.add(c));
        text = `Every open square of the <b>${yardName(step.unit.index)}</b> yard is in <b>${lineName(step.line)}</b>. Its dog will take that line, so the rest of ${lineName(step.line)} is blank.`;
      } else {
        addUnit(step.unit);
        addYard(step.yard);
        text = `Every open square in ${unitName(step.unit)} is <b>${yardName(step.yard)}</b>. That line’s dog must be the ${yardName(step.yard)} dog, so the rest of the ${yardName(step.yard)} yard is blank.`;
      }
      break;
    case TECH.BLOCKER: {
      const { r, c } = rc(step.cell);
      addUnit(step.unit);
      focus.add(step.cell);
      text = `A dog on <b>row ${r + 1}, column ${c + 1}</b> would leave no room for a dog in ${unitName(step.unit)}. Blank it.`;
      break;
    }
    case TECH.GROUP:
      step.yards.forEach(addYard);
      step.lines.list.forEach((i) => lineCells(step.lines.type, i).forEach((c) => focus.add(c)));
      text = step.reverse
        ? `${listLines(step.lines)} only have room in the ${listYards(step.yards)} yards. Those yards’ dogs must live in these lines, so their other squares are blank.`
        : `The ${listYards(step.yards)} yards fit inside ${listLines(step.lines)}. Those ${step.yards.length} lines belong to them, so every other square in them is blank.`;
      break;
    default:
      text = 'Have a look at the highlighted squares.';
  }
  if (step.place != null) focus.add(step.place);
  return { text, focus, targets };
}

function showHint(step) {
  if (!step) return toast('No hint needed: you’re done!');
  const d = describe(step);
  hint = step;
  board.showHint({ focus: d.focus, targets: d.targets, place: step.place });
  $('#hint-text').innerHTML = `👃 ${d.text}`;
  // Keep the bubble clear of the squares it talks about.
  const spots = [...d.targets, ...(step.place != null ? [step.place] : [])];
  const meanRow = spots.length ? spots.reduce((a, c) => a + Math.floor(c / puzzle.n), 0) / spots.length : 0;
  $('#hint-bubble').classList.toggle('top', meanRow >= puzzle.n / 2);
  $('#hint-bubble').hidden = false;
  $('#intro-toast').hidden = true;
}

function hideHint() {
  hint = null;
  board.showHint(null);
  $('#hint-bubble').hidden = true;
}

function doHint() {
  if (!hint || !game || ended) return hideHint();
  const step = hint;
  hideHint();
  const before = game.dogCount;
  const changed = game.applyHint(step);
  for (const c of changed) {
    if (game.cells[c] === MARK) board.marked(c);
  }
  if (game.dogCount > before) dogLanded(step.place);
  else sfx.mark();
  refreshHud();
  if (mode === 'daily') saveDaily();
}

// ── Win / lose ──────────────────────────────────────────────────────────────

async function onSolved() {
  ended = 'won';
  board.inputEnabled = false;
  hideHint();
  $('#intro-toast').hidden = true;
  const ms = elapsed;
  await sleep(350);
  const dur = board.celebrate();
  sfx.win();
  Haptic.success();
  if (mode === 'daily') return finishDaily(ms, dur);

  const L = puzzle.level;
  const stars = starsFor(game.lives);
  const replay = L < Save.data.level;
  const prev = Save.starsFor(L);
  let reward = null;
  Save.update((d) => {
    d.level = Math.max(d.level, L + 1);
    Save.recordStars(L, stars);
  });
  if (isBigWalk(L) && !replay) {
    const id = randomPower();
    reward = { [id]: ECONOMY.bigWalkReward };
    Save.give(reward);
    refreshInventory();
  }
  Analytics.track(replay ? 'level_replay_complete' : 'level_complete', { level: L, stars, prev, ms, mistakes: game.mistakes, ...game.used });

  await sleep(dur);
  if (screen !== 'game' || puzzle.level !== L) return;
  $('#win-title').textContent = ['Good pups!', 'Good dogs!', 'Best in show!'][stars - 1];
  const best = $('#win-best');
  best.hidden = !replay && stars === 3;
  best.classList.toggle('muted', replay && stars <= prev);
  if (replay) best.textContent = stars > prev ? `New best! ${prev}★ → ${stars}★` : `Your best: ${prev}★`;
  else if (stars < 3) best.textContent = 'Finish with no mistakes for 3★';
  $('#win-time').hidden = !Save.data.showTimer;
  $('#win-time').innerHTML = `<b>${formatTime(ms)}</b>`;
  const rw = $('#win-reward');
  rw.hidden = !reward;
  if (reward) rw.innerHTML = `Big Walk bonus: ${rewardChips(reward)}`;
  $('#win-next').textContent = 'Next level';
  $('#win-retry').hidden = stars === 3;
  showWinSheet(stars);
}

function showWinSheet(stars) {
  $$('#win-stars i').forEach((el) => el.classList.remove('on'));
  $('#win-stars').hidden = stars == null;
  openModal('m-win');
  requestAnimationFrame(() => drawWinDogs());
  if (stars != null) {
    $$('#win-stars i').forEach((el, k) => {
      if (k < stars) setTimeout(() => { el.classList.add('on'); sfx.tone(880 + k * 220, 0.25, { vol: 0.06 }); Haptic.light(); }, 350 + k * 220);
    });
  }
  maybeShowBanner();
}

function drawWinDogs() {
  const c = $('#win-dogs'), ctx = c.getContext('2d');
  const dpr = 2;
  c.width = 300 * dpr;
  c.height = 80 * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const count = Math.min(5, puzzle.n);
  for (let k = 0; k < count; k++) drawDog(ctx, 150 + (k - (count - 1) / 2) * 56, 42, 58, k, { mood: 'happy' });
}

function onLost() {
  if (!game || !game.over) return;
  ended = 'lost';
  board.inputEnabled = false;
  hideHint();
  sfx.gameOver();
  Analytics.track('level_fail', { mode, level: puzzle.level, dogs: game.dogCount });
  const inv = Save.data.powerups.rewind || 0;
  const btn = $('#lose-rewind');
  btn.innerHTML = inv > 0 ? `⏪ Rewind <small>(${inv} left)</small>` : '<span class="ad-badge">AD</span> Rewind free';
  btn.disabled = inv <= 0 && !ads.canShowRewarded;
  $('#lose-sub').textContent = mode === 'daily'
    ? 'Three dogs went to the wrong spot. Rewind the last one to keep going. Starting over keeps your time and penalties.'
    : 'Three dogs went to the wrong spot. Rewind the last one to keep going.';
  openModal('m-lose');
  const c = $('#lose-dog'), ctx = c.getContext('2d');
  c.width = 240; c.height = 240;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, 120, 120);
  drawDog(ctx, 60, 60, 104, puzzle.regions[game.wrong[game.wrong.length - 1]?.cell ?? 0], { mood: 'sad' });
}

async function loseRewind() {
  if ((Save.data.powerups.rewind || 0) > 0) {
    Save.update((d) => { d.powerups.rewind--; });
    refreshInventory(false);
  } else if (!(await rewarded('power_rewind_lost'))) return;
  applyPower('rewind');
}

async function nextLevel() {
  if (busy) return;
  closeModal('m-win');
  const done = puzzle.level;
  await ads.onLevelComplete(done);
  startLevel(Save.data.level > done ? done + 1 : done);
}

function randomPower() {
  const w = MINI.weights;
  let t = Math.random() * Object.values(w).reduce((a, b) => a + b, 0);
  for (const [k, v] of Object.entries(w)) { t -= v; if (t <= 0) return k; }
  return 'sniff';
}

// ── Daily walk & leaderboard ────────────────────────────────────────────────

async function finishDaily(ms, dur) {
  const day = puzzle.day;
  const t = dailyTotals();
  const score = dailyScore({ ms, ...t }, LEADERBOARD.penalties);
  const entry = { ms: Math.round(ms), score, ...t, pending: true };
  Save.update((d) => {
    d.dailyLog[day] = entry;
    d.daily.done = true;
    // Streak of consecutive days played.
    const s = d.dailyStreak;
    s.count = s.last === shiftDay(day, -1) ? s.count + 1 : s.last === day ? s.count : 1;
    s.last = day;
    // Keep two weeks of results.
    for (const k of Object.keys(d.dailyLog)) if (k < shiftDay(day, -14)) delete d.dailyLog[k];
  });
  Analytics.track('daily_complete', { day, ms, score, ...t });
  const standing = await leaderboard.submit(day, entry);
  if (standing) {
    Save.update((d) => { Object.assign(d.dailyLog[day], { rank: standing.rank, total: standing.total, pending: false }); });
  }
  await sleep(dur);
  if (screen !== 'game' || mode !== 'daily') return;
  $('#win-title').textContent = 'Walk complete!';
  $('#win-best').hidden = false;
  $('#win-best').classList.remove('muted');
  $('#win-best').textContent = standing
    ? `#${standing.rank} of ${standing.total}${leaderboard.live ? '' : ' (preview board)'} · 🔥 ${Save.data.dailyStreak.count}-day streak`
    : 'Saved. Your score will be sent when you’re back online.';
  const pen = score - Math.round(ms);
  $('#win-time').hidden = false;
  $('#win-time').innerHTML = `<b>${formatTime(score)}</b>${pen > 0 ? `${formatTime(ms)} + ${Math.round(pen / 1000)}s penalties` : 'No penalties. Clean walk!'}`;
  $('#win-reward').hidden = false;
  $('#win-reward').innerHTML = '<span style="font-size:14px;color:var(--muted)">Top placers win power-ups tomorrow 🏆</span>';
  $('#win-next').textContent = 'See the leaderboard';
  $('#win-retry').hidden = true;
  showWinSheet(null);
}

async function retryPendingDaily() {
  for (const [day, e] of Object.entries(Save.data.dailyLog)) {
    if (!e.pending || day < shiftDay(dayKey(), -1)) continue;
    const st = await leaderboard.submit(day, e);
    if (st) Save.update((d) => { Object.assign(d.dailyLog[day], { rank: st.rank, total: st.total, pending: false }); });
  }
}

let boardTab = 'today';
async function openBoard(tab = 'today') {
  boardTab = tab;
  $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === tab));
  openModal('m-board');
  const list = $('#board-list'), note = $('#board-note'), me = $('#board-me'), play = $('#board-play');
  me.hidden = true;
  play.hidden = true;
  if (tab === 'prizes') {
    note.innerHTML = 'Finish the Daily Walk to get on the board. Your score is your time <b>plus penalties</b>. When the day ends (midnight UTC), the top placers win:';
    list.innerHTML = DAILY_REWARDS.map((t) => `<div class="prize"><span>${t.label}</span><span>${Object.entries(t.give).map(([k, v]) => `${POWERUPS[k].emoji}×${v}`).join(' ')}</span></div>`).join('')
      + `<div class="prize"><span>Penalties</span><span style="font-size:12px;color:var(--muted)">mistake +${LEADERBOARD.penalties.mistake}s · 🎾 +${LEADERBOARD.penalties.dog}s · 👃 +${LEADERBOARD.penalties.hint}s · 🦴 +${LEADERBOARD.penalties.blanks}s</span></div>`;
    return;
  }
  const day = tab === 'today' ? dayKey() : shiftDay(dayKey(), -1);
  list.innerHTML = '<div class="board-empty">Fetching the board…</div>';
  note.innerHTML = leaderboard.live ? '' : '<b>Preview board:</b> sample players until the online leaderboard is switched on.';
  const res = await leaderboard.top(day);
  if (boardTab !== tab || $('#m-board').hidden) return;
  if (!res) {
    list.innerHTML = '<div class="board-empty">Couldn’t reach the leaderboard. Check your connection and try again.</div>';
    return;
  }
  if (!res.rows.length) list.innerHTML = '<div class="board-empty">No finishers yet. Be the first! 🐾</div>';
  else {
    list.innerHTML = res.rows.map((r) => {
      const extras = [];
      if (r.mistakes) extras.push(`${r.mistakes}✗`);
      if (r.hints) extras.push(`👃${r.hints}`);
      if (r.dogs) extras.push(`🎾${r.dogs}`);
      if (r.blanks) extras.push(`🦴${r.blanks}`);
      return `<div class="row ${r.rank <= 3 ? `top${r.rank}` : ''} ${r.me ? 'me' : ''}"><span class="rk">${r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</span><span class="nm">${esc(r.name)}${r.me ? ' (you)' : ''}<small>${formatTime(r.ms)}${extras.length ? ' · ' + extras.join(' ') : ''}</small></span><span class="tm">${formatTime(r.score)}</span></div>`;
    }).join('');
  }
  const total = res.total;
  if (res.standing) {
    me.hidden = false;
    const tier = rewardTier(DAILY_REWARDS, res.standing.rank, total);
    me.innerHTML = `You: <b>#${res.standing.rank}</b> of ${total} · ${formatTime(res.standing.score)}${tier ? ` · ${tab === 'today' ? 'on track for' : 'won'} <b>${tier.label}</b> prizes` : ''}`;
  } else if (tab === 'today') {
    play.hidden = false;
    play.textContent = Save.data.daily.day === day && Save.data.daily.cells ? 'Resume today’s walk' : 'Play today’s walk';
  }
  const mine = list.querySelector('.me');
  if (mine) mine.scrollIntoView({ block: 'center' });
}

/** Hand out prizes for finished days the player placed on. */
async function checkDailyRewards() {
  if (screen !== 'home' || anyModal()) return;
  const today = dayKey();
  for (const [day, e] of Object.entries(Save.data.dailyLog)) {
    if (day >= today || Save.data.claimed[day]) continue;
    const st = await leaderboard.standing(day);
    if (!st) continue;
    const tier = rewardTier(DAILY_REWARDS, st.rank, st.total);
    if (!tier) {
      Save.update((d) => { d.claimed[day] = 'none'; });
      continue;
    }
    $('#reward-title').textContent = `${tier.label}!`;
    const date = new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
    $('#reward-sub').innerHTML = `You finished <b>#${st.rank} of ${st.total}</b> on the ${date} Daily Walk${leaderboard.live ? '' : ' (preview board)'}. Here are your prizes:`;
    $('#reward-grid').innerHTML = rewardChips(tier.give);
    $('#reward-claim').dataset.day = day;
    $('#reward-claim').dataset.tier = DAILY_REWARDS.indexOf(tier);
    openModal('m-reward');
    sfx.win();
    Analytics.track('daily_reward_offer', { day, rank: st.rank, total: st.total });
    return; // one at a time
  }
}

function claimReward() {
  const btn = $('#reward-claim');
  const day = btn.dataset.day, tier = DAILY_REWARDS[Number(btn.dataset.tier)];
  if (!day || !tier || Save.data.claimed[day]) return closeModal('m-reward');
  Save.update((d) => { d.claimed[day] = true; });
  give(tier.give, 'daily_rank');
  closeModal('m-reward');
  toast('Prizes added to your kit! 🐾');
  setTimeout(checkDailyRewards, 600);
}

// ── Squirrel Chase ──────────────────────────────────────────────────────────

function chaseState() {
  const today = dayKey();
  if (Save.data.mini.day !== today) Save.update((d) => { d.mini = { day: today, runs: 0, best: d.mini.best || 0 }; });
  return Save.data.mini;
}

const freeRunsLeft = () => Math.max(0, MINI.freeRunsPerDay - chaseState().runs);

function refreshChaseDot() {
  $('#chase-dot').classList.toggle('on', freeRunsLeft() > 0);
}

function openChase() {
  showScreen('chase');
  chase.breed = Math.floor(Math.random() * BREEDS.length);
  requestAnimationFrame(() => chase.resize());
  $('#chase-overlay').hidden = false;
  refreshChaseCard();
}

function refreshChaseCard() {
  const left = freeRunsLeft();
  $('#chase-runs').textContent = left ? `${left} free run${left === 1 ? '' : 's'} today` : 'No free runs left today';
  $('#chase-best').textContent = chaseState().best;
  $('#chase-tiers').innerHTML = MINI.rewardAt.map((s, k) => `<span><b>${s}</b> → ${k + 1} 🎁</span>`).join('');
  $('#chase-start').hidden = left <= 0;
  $('#chase-ad').hidden = left > 0;
  $('#chase-ad').disabled = !ads.canShowRewarded;
  $('#chase-score').textContent = '0';
}

async function startChase(viaAd = false) {
  if (busy) return;
  sfx.unlock();
  if (viaAd) {
    if (!(await rewarded('chase_run'))) return;
  } else {
    if (freeRunsLeft() <= 0) return refreshChaseCard();
    Save.update((d) => { d.mini.runs++; });
  }
  closeModal('m-chase-end');
  $('#chase-overlay').hidden = true;
  chase.breed = Math.floor(Math.random() * BREEDS.length);
  chase.start();
  Analytics.track('chase_start', { viaAd });
}

function endChase({ score, bones, catches, metres }) {
  const st = chaseState();
  const best = score > st.best;
  if (best) Save.update((d) => { d.mini.best = score; });
  const earned = MINI.rewardAt.filter((s) => score >= s).length;
  const items = {};
  for (let k = 0; k < earned; k++) { const id = randomPower(); items[id] = (items[id] || 0) + 1; }
  if (earned) give(items, 'chase');
  Analytics.track('chase_end', { score, bones, catches, earned });
  $('#chase-end-title').textContent = earned ? (best ? 'New best!' : 'Good chase!') : 'Oops, tripped!';
  const next = MINI.rewardAt.find((s) => score < s);
  $('#chase-end-sub').innerHTML = `<b>${score}</b> points · ${metres} m · 🦴 ${bones} · 🐿️ ${catches}`
    + (earned ? '<br>You earned:' : `<br>Reach <b>${next}</b> points to win a power-up.`);
  $('#chase-end-grid').innerHTML = earned ? rewardChips(items) : '';
  const left = freeRunsLeft();
  $('#chase-again').hidden = left <= 0;
  $('#chase-again').textContent = `Run again (${left} free left)`;
  $('#chase-again-ad').hidden = left > 0;
  $('#chase-again-ad').disabled = !ads.canShowRewarded;
  openModal('m-chase-end');
  refreshChaseCard();
}

// ── How to play ─────────────────────────────────────────────────────────────

let howtoBoard = null;
function openHowto() {
  $('#howto-powers').innerHTML = POWERUP_IDS.map((id) => `<div><b>${POWERUPS[id].emoji} ${POWERUPS[id].name}</b>${POWERUPS[id].what}</div>`).join('');
  openModal('m-howto');
  requestAnimationFrame(() => {
    const ex = buildLevel(4);
    const g = new Game(ex);
    for (let r = 0; r < ex.n; r++) g.placeDog(r * ex.n + ex.solution[r], { free: true });
    for (let c = 0; c < ex.n * ex.n; c++) if (!g.isAnswer(c) && c % 3 === 0) g.cells[c] = MARK;
    if (!howtoBoard) howtoBoard = new Board($('#howto-board'));
    howtoBoard.setGame(g, theme);
    howtoBoard.appearAt = 0;
    howtoBoard.frame(performance.now(), 16);
  });
}

// ── Settings ────────────────────────────────────────────────────────────────

function openSettings() {
  $('#set-sound').checked = Save.data.sound;
  $('#set-haptics').checked = Save.data.haptics;
  $('#set-autoblank').checked = Save.data.autoBlank;
  $('#set-timer').checked = Save.data.showTimer;
  $('#set-name').value = Save.data.playerName;
  $('#set-reset').textContent = 'Reset level progress';
  renderThemes();
  openModal('m-settings');
}

function renderThemes() {
  $('#theme-grid').innerHTML = THEMES.map((t) => `
    <button class="theme-opt ${t.id === theme.id ? 'on' : ''}" data-theme="${t.id}" aria-label="${t.name} colourway">
      <span class="theme-swatch" style="background:linear-gradient(135deg, ${t.bg[0]}, ${t.bg[2]})">${t.yards.slice(0, 5).map((y) => `<i style="background:${y[1]}"></i>`).join('')}</span>
      <b style="color:${t.accent}">${t.name}</b><small>${t.blurb}</small>
    </button>`).join('');
}

function saveName() {
  const v = $('#set-name').value.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24);
  const name = v || randomName();
  $('#set-name').value = name;
  if (name !== Save.data.playerName) Save.update((d) => { d.playerName = name; });
}

// ── Android back button ─────────────────────────────────────────────────────

function leaveGame() {
  if (mode === 'daily' && game && !ended) saveDaily();
  hideHint();
  showScreen('home');
}

function onBackButton() {
  const open = openModalId();
  if (open && open !== 'm-lose' && open !== 'm-reward') return closeModal(open);
  if (open) return;
  if (screen === 'game') return leaveGame();
  if (screen === 'chase') { chase.stop(); return showScreen('home'); }
  if (screen === 'home') App.minimizeApp();
}

// ── UI bindings ─────────────────────────────────────────────────────────────

async function rewarded(placement) {
  if (busy) return false;
  const ok = await ads.showRewarded(placement);
  if (!ok) toast('No reward — the video didn’t finish');
  return ok;
}

function bindUi() {
  const on = (sel, fn) => $(sel).addEventListener('click', (e) => { sfx.unlock(); fn(e); });
  document.addEventListener('pointerdown', () => sfx.unlock(), { once: true });
  $$('.btn, .icon-btn, .tool, .daily-card, .tab').forEach((b) => b.addEventListener('click', () => sfx.click()));
  $$('[data-close]').forEach((b) => b.addEventListener('click', () => closeModal(b.closest('.modal').id)));

  on('#btn-play', () => startLevel(Save.data.level));
  on('#btn-daily', startDaily);
  on('#btn-board', () => openBoard('today'));
  on('#btn-chase', openChase);
  on('#btn-howto', openHowto);
  on('#btn-settings', openSettings);
  on('#btn-noads', () => openModal('m-noads'));
  $$('[data-inv-pill]').forEach((el) => el.addEventListener('click', () => {
    toast(POWERUP_IDS.map((id) => `${POWERUPS[id].emoji} <b>${POWERUPS[id].name}</b>: ${POWERUPS[id].verb.toLowerCase()}`).join('<br>'), 3600);
  }));

  on('#btn-back', leaveGame);
  on('#btn-restart', () => { if (ended !== 'won') restartBoard(); });
  on('#btn-undo', onUndo);
  $$('[data-power]').forEach((b) => b.addEventListener('click', () => usePower(b.dataset.power)));
  on('#power-ad', powerFromAd);
  on('#hint-do', doHint);
  on('#hint-close', hideHint);

  on('#win-next', () => {
    if (mode === 'daily') { closeModal('m-win'); showScreen('home'); openBoard('today'); }
    else nextLevel();
  });
  on('#win-retry', () => { closeModal('m-win'); startLevel(puzzle.level); });
  on('#win-home', () => { closeModal('m-win'); showScreen('home'); });
  on('#lose-rewind', loseRewind);
  on('#lose-restart', () => { closeModal('m-lose'); restartBoard(); });
  on('#lose-home', () => { closeModal('m-lose'); leaveGame(); });

  $$('.tab').forEach((t) => t.addEventListener('click', () => openBoard(t.dataset.tab)));
  on('#board-play', () => { closeModal('m-board'); startDaily(); });
  on('#reward-claim', claimReward);

  on('#btn-chase-back', () => { chase.stop(); closeModal('m-chase-end'); showScreen('home'); });
  on('#chase-start', () => startChase(false));
  on('#chase-ad', () => startChase(true));
  on('#chase-again', () => startChase(false));
  on('#chase-again-ad', () => startChase(true));
  on('#chase-end-back', () => { closeModal('m-chase-end'); showScreen('home'); });

  $('#theme-grid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme]');
    if (!b) return;
    sfx.click();
    Save.update((d) => { d.theme = b.dataset.theme; });
    applyTheme(themeById(b.dataset.theme));
    renderThemes();
    Analytics.track('theme', { id: b.dataset.theme });
  });
  $('#set-name').addEventListener('change', saveName);
  $('#set-name').addEventListener('blur', saveName);
  on('#set-name-dice', () => { $('#set-name').value = randomName(); saveName(); });
  on('#set-noads', () => { closeModal('m-settings'); openModal('m-noads'); });
  on('#noads-buy', async () => {
    const ok = await store.buy(IAP.removeAdsProductId);
    if (ok) closeModal('m-noads');
    else if (!store.available) toast('Store unavailable right now');
  });
  on('#set-restore', async () => {
    toast((await store.restore()) ? 'Purchases restored' : 'Store unavailable right now');
  });
  on('#set-privacy', () => ads.showPrivacyOptions());
  on('#set-reset', (e) => {
    const btn = e.currentTarget;
    if (btn.dataset.armed !== '1') {
      btn.dataset.armed = '1';
      btn.textContent = 'Tap again to confirm';
      setTimeout(() => { btn.dataset.armed = ''; btn.textContent = 'Reset level progress'; }, 3000);
      return;
    }
    btn.dataset.armed = '';
    Save.reset();
    refreshHome();
    refreshInventory(false);
    closeModal('m-settings');
    toast('Level progress reset');
  });
  $('#set-sound').addEventListener('change', (e) => {
    Save.update((d) => { d.sound = e.target.checked; });
    sfx.enabled = Save.data.sound;
  });
  $('#set-haptics').addEventListener('change', (e) => {
    Save.update((d) => { d.haptics = e.target.checked; });
    Haptic.enabled = Save.data.haptics;
    Haptic.light();
  });
  $('#set-autoblank').addEventListener('change', (e) => { Save.update((d) => { d.autoBlank = e.target.checked; }); });
  $('#set-timer').addEventListener('change', (e) => { Save.update((d) => { d.showTimer = e.target.checked; }); refreshTimer(); });
}

boot();

// Dev-only hook for automated play-testing (stripped from production builds).
if (import.meta.env?.DEV || new URLSearchParams(location.search).has('debug')) {
  window.__dog = {
    get game() { return game; }, get puzzle() { return puzzle; }, get mode() { return mode; },
    board, chase, Save, ads, leaderboard,
    startLevel, startDaily, showScreen, openBoard, openChase, openSettings, openHowto, refreshHome, refreshInventory,
    handleTap, usePower, checkDailyRewards, setElapsed: (ms) => { elapsed = ms; },
    setTheme: (id) => { Save.update((d) => { d.theme = id; }); applyTheme(themeById(id)); },
  };
}
