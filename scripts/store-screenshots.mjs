// Captures App Store / Play Store screenshots from the running dev server.
//   npm run dev          (in one terminal)
//   npm run screenshots  (in another)
// Output: store/screenshots/<device>/*.png
//   iphone-6.7  → 1290×2796 (required size for current App Store listings)
//   android     → 1080×2340

import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const url = process.argv[2] || 'http://localhost:5173/?debug';

const DEVICES = {
  'iphone-6.7': { viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  android: { viewport: { width: 360, height: 780 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
};

// [file, what, theme, dogs already placed]
const SHOTS = [
  ['1-home', 'home', 'chroma', 0],
  ['2-play', 34, 'chroma', 3],
  ['3-hint', 72, 'lumina', 2],
  ['4-daily', 'daily', 'meadow', 4],
  ['5-colourways', 'settings', 'midnight', 0],
  ['6-chase', 'chase', 'sunset', 0],
];

const browser = await chromium.launch();
for (const [name, opts] of Object.entries(DEVICES)) {
  const dir = join(root, 'store/screenshots', name);
  mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  await page.goto(url);
  await page.waitForFunction(() => window.__dog);
  await page.waitForTimeout(900); // let the first-run How to play sheet open, then hide it below
  // Store screenshots must not show ads: pretend "Remove Ads" was bought.
  await page.evaluate(async () => {
    const D = window.__dog;
    const seen = { howto: 1, dailyTip: 1 };
    for (const k of [1, 2, 3, 11, 31]) seen[`intro${k}`] = 1;
    Object.assign(D.Save.data, { level: 34, adsRemoved: true, seen, stars: '3'.repeat(33), totalStars: 99, powerups: { fetch: 4, sniff: 9, dig: 6, rewind: 3 } });
    await D.ads.hideBanner();
    D.refreshHome();
    D.refreshInventory(false);
  });
  for (const [file, what, theme, dogs] of SHOTS) {
    await page.evaluate(async ([what, theme, dogs]) => {
      const D = window.__dog;
      document.querySelectorAll('.modal').forEach((m) => { m.hidden = true; });
      D.setTheme(theme);
      const place = () => {
        const g = D.game;
        for (let r = 0; r < dogs; r++) { const c = r * g.n + D.puzzle.solution[r]; D.handleTap(c); D.handleTap(c); }
        for (let c = 0; c < g.n * g.n; c++) if (!g.isAnswer(c) && (c * 7) % 5 === 0 && g.cells[c] === 0) g.cells[c] = 1;
      };
      if (what === 'home') D.showScreen('home');
      else if (what === 'settings') { D.showScreen('home'); D.openSettings(); }
      else if (what === 'chase') { D.openChase(); document.querySelector('#chase-start').click(); }
      else if (what === 'daily') { D.startDaily(); await new Promise((r) => setTimeout(r, 300)); place(); D.setElapsed(83000); }
      else { D.startLevel(what); await new Promise((r) => setTimeout(r, 300)); place(); if (what === 72) D.usePower('sniff'); }
      document.querySelector('#intro-toast').hidden = true;
    }, [what, theme, dogs]);
    await page.waitForTimeout(what === 'chase' ? 2600 : 1200);
    await page.screenshot({ path: join(dir, `${file}.png`) });
    console.log(`store/screenshots/${name}/${file}.png`);
  }
  await ctx.close();
}
await browser.close();
