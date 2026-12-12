// Renders store/launcher artwork from vector sources into ./resources, ready
// for `npx capacitor-assets generate` (which produces every iOS/Android size).
//
//   resources/icon.png               1024×1024  (iOS + legacy Android)
//   resources/icon-foreground.png    1024×1024  (Android adaptive, transparent)
//   resources/icon-background.png    1024×1024  (Android adaptive)
//   resources/splash.png             2732×2732
//   resources/splash-dark.png        2732×2732
//   resources/feature-graphic.png    1024×500   (Google Play listing)
//
// Requires Playwright (npm i -D playwright && npx playwright install chromium).

import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'resources');
mkdirSync(out, { recursive: true });

const iconSvg = readFileSync(join(root, 'public/icon.svg'), 'utf8');
const inner = iconSvg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const withoutBg = inner.replace(/<rect width="1024" height="1024" fill="url\(#bg\)"\/>/, '');

const bgGradient = 'linear-gradient(135deg, #3a1850 0%, #1b1430 60%, #2a1236 100%)';

const pages = {
  'icon.png': { w: 1024, h: 1024, html: iconSvg },
  'icon-foreground.png': {
    w: 1024, h: 1024, transparent: true,
    // Full-bleed: capacitor-assets already insets adaptive-icon layers by 16.7%,
    // which places the glyph inside Android's 66dp safe zone.
    html: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${withoutBg}</svg>`,
  },
  'icon-background.png': { w: 1024, h: 1024, html: `<div style="width:100%;height:100%;background:${bgGradient}"></div>` },
  'splash.png': { w: 2732, h: 2732, html: splash() },
  'splash-dark.png': { w: 2732, h: 2732, html: splash() },
  'feature-graphic.png': { w: 1024, h: 500, html: feature() },
};

function splash() {
  return `<div style="width:100%;height:100%;background:${bgGradient};display:grid;place-items:center">
    <div style="width:640px;height:640px">${iconSvg.replace('<rect width="1024" height="1024" fill="url(#bg)"/>', '')}</div>
  </div>`;
}

function feature() {
  const tiles = ['#ff9ccf', '#ffe27a', '#9ff0c6', '#9fd8ff', '#c9a8ff', '#ffbe93'];
  const paws = Array.from({ length: 22 }, (_, k) => {
    const x = 380 + ((k * 137) % 620), y = 30 + ((k * 89) % 440), r = (k * 47) % 60 - 30;
    return `<div style="position:absolute;left:${x}px;top:${y}px;font-size:26px;opacity:.16;transform:rotate(${r}deg);color:${tiles[k % tiles.length]}">🐾</div>`;
  }).join('');
  return `<div style="position:relative;width:100%;height:100%;background:${bgGradient};display:flex;align-items:center;gap:30px;padding:0 50px;box-sizing:border-box;font-family:ui-rounded,'SF Pro Rounded','Nunito',system-ui,sans-serif;color:#fff;overflow:hidden">
    ${paws}
    <div style="position:relative;width:320px;height:320px;flex:none">${iconSvg.replace('<rect width="1024" height="1024" fill="url(#bg)"/>', '')}</div>
    <div style="position:relative">
      <div style="font-size:86px;font-weight:900;letter-spacing:.02em;line-height:1"><span style="background:linear-gradient(100deg,#ff7ec3,#ffd23c);-webkit-background-clip:text;color:transparent">DOGGY</span><span style="background:linear-gradient(180deg,#fff,#ffe27a 55%,#ffd23c);-webkit-background-clip:text;color:transparent">DOKU</span></div>
      <div style="margin-top:16px;font-size:30px;font-weight:700;opacity:.85;letter-spacing:.02em">One dog per row, column &amp; colour.<br/>A cosy daily logic puzzle.</div>
    </div>
  </div>`;
}

const browser = await chromium.launch();
for (const [file, spec] of Object.entries(pages)) {
  const page = await browser.newPage({ viewport: { width: spec.w, height: spec.h }, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><html><head><style>html,body{margin:0;width:100%;height:100%;background:transparent}svg{width:100%;height:100%;display:block}</style></head><body>${spec.html}</body></html>`);
  await page.screenshot({ path: join(out, file), omitBackground: !!spec.transparent });
  await page.close();
  console.log('wrote resources/' + file);
}
await browser.close();
