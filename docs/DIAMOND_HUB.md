# Adding DoggyDoku to the Diamond Hub

The hub lives in its own repository ([DiamondHands89/Diamond-Hub](https://github.com/DiamondHands89/Diamond-Hub)), so these changes have to be made there. There are three small edits.

First, turn on GitHub Pages for this repo (Settings → Pages → `main` / root) so that `https://diamondhands89.github.io/DoggyDoku/` serves the game.

## 1. `js/data.js`: the game card

Add this to `GAMES`, for example right after the Chroma Chisel entry:

```js
  {
    id: 'doggydoku',
    title: 'DoggyDoku',
    status: 'playable',
    url: 'https://diamondhands89.github.io/DoggyDoku/',
    genres: ['Puzzle'],
    platforms: ['Web', 'Mobile'],
    art: 'doggydoku',
    accent: '#ff9ccf',
    tagline: 'One dog per yard. No touching!',
    description:
      'A cosy logic puzzle. Place one dog in every row, every column and every coloured yard, and keep them apart: dogs can’t touch, not even corner to corner. Every board has exactly one answer and can be solved by logic alone, but a dog in the wrong spot costs one of your three lives. Fetch, Sniff, Dig and Rewind power-ups help when you’re stuck, and a Daily Walk leaderboard and a Squirrel Chase mini game earn more.',
    highlights: [
      'Hundreds of boards from 5×5 to 10×10, every one solvable without guessing',
      'Daily Walk: one puzzle for everyone, a leaderboard, and power-up prizes for the top placers',
      'Squirrel Chase, a one-tap runner that earns power-ups',
      'Ten dogs drawn in code and seven colourways, including a colour-blind-friendly one',
    ],
  },
```

To feature it on the home page, add `'doggydoku'` to `FEATURED` in the same file.

## 2. `js/art.js`: the cover art

Paste this function next to the other scenes (it uses the file's own `rng`, `f`, `sparkle`, `glowFilter` and `svg` helpers):

![DoggyDoku cover art](diamond-hub-art.jpg)

```js
// ── DoggyDoku: a park board of coloured yards, dogs settling into their spots ──
function doggydoku(p, align) {
  const r = rng(17);
  const Y = { A: '#ff9ccf', B: '#ffe27a', C: '#9ff0c6', D: '#9fd8ff', E: '#c9a8ff', F: '#ffbe93' };
  const rows = ['AABBBC', 'AABBCC', 'DAEBCC', 'DDEECC', 'DEEFFF', 'DDEFFF'];
  const n = 6, t = 92, x0 = 1150 - (n * t) / 2, y0 = 450 - (n * t) / 2;
  // Dogs placed so far (one per row, column and yard, none touching), and squares blanked out.
  const dogs = [[1, 0, 0], [3, 1, 1], [0, 3, 2], [2, 4, 3]];
  const blanks = ['0,0', '2,0', '0,1', '1,1', '2,1', '4,1', '1,2', '2,2', '3,2', '0,4', '1,4', '3,4', '1,3', '1,5', '3,0', '4,0', '2,3', '3,3', '0,2', '4,2', '0,5'];
  let cells = '', marks = '';
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const px = x0 + x * t, py = y0 + y * t;
    cells += `<rect x="${px + 3}" y="${py + 3}" width="${t - 6}" height="${t - 6}" rx="12" fill="${Y[ch]}"/><rect x="${px + 3}" y="${py + 3}" width="${t - 6}" height="${t - 6}" rx="12" fill="url(#${p}gloss)"/>`;
    if (blanks.includes(`${x},${y}`)) {
      const c = px + t / 2, d = 13;
      marks += `<path d="M${c - d} ${py + t / 2 - d}l${2 * d} ${2 * d}M${c + d} ${py + t / 2 - d}l${-2 * d} ${2 * d}" />`;
    }
  }));
  const BREEDS = [
    { fur: '#c98a4b', ear: '#6e4122', muzzle: '#f7efe2' },
    { fur: '#e8873a', ear: '#e8873a', muzzle: '#fbeedd', point: true },
    { fur: '#f5f2ec', ear: '#2b2b2f', muzzle: '#ffffff', spots: true },
    { fur: '#dcbc8c', ear: '#3a2e2a', muzzle: '#3a2e2a' },
    { fur: '#e6ad57', ear: '#c78b38', muzzle: '#f3d39a' },
  ];
  const dog = (cx, cy, s, b, rot = 0) => {
    const B = BREEDS[b];
    const ears = B.point
      ? `<path d="M-30-14L-24-46-6-28zM30-14L24-46 6-28z" fill="${B.ear}"/><path d="M-25-20L-22-38-12-28zM25-20L22-38 12-28z" fill="#fbeedd"/>`
      : `<ellipse cx="-31" cy="-4" rx="12" ry="24" fill="${B.ear}" transform="rotate(18 -31 -4)"/><ellipse cx="31" cy="-4" rx="12" ry="24" fill="${B.ear}" transform="rotate(-18 31 -4)"/>`;
    const spots = B.spots ? '<circle cx="-14" cy="-20" r="5" fill="#2b2b2f"/><circle cx="17" cy="-12" r="4" fill="#2b2b2f"/>' : '';
    return `<g transform="translate(${f(cx)} ${f(cy)}) rotate(${rot}) scale(${s})">
      <ellipse cy="36" rx="30" ry="7" fill="#000" opacity=".18"/>
      ${ears}<circle r="31" fill="${B.fur}"/>${spots}
      <ellipse cy="12" rx="17" ry="13" fill="${B.muzzle}"/>
      <circle cx="-11" cy="-5" r="4.6" fill="#2a1a16"/><circle cx="11" cy="-5" r="4.6" fill="#2a1a16"/>
      <circle cx="-9.5" cy="-6.6" r="1.6" fill="#fff"/><circle cx="12.5" cy="-6.6" r="1.6" fill="#fff"/>
      <ellipse cy="6" rx="6" ry="4.4" fill="#2a1a16"/>
      <path d="M-7 14q7 6 14 0" fill="none" stroke="#2a1a16" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M-3 16q3 9 6 0" fill="#ff7a8a"/>
      <circle cx="-20" cy="10" r="5" fill="#ff8fb0" opacity=".45"/><circle cx="20" cy="10" r="5" fill="#ff8fb0" opacity=".45"/>
    </g>`;
  };
  let pack = '';
  dogs.forEach(([x, y, b]) => (pack += dog(x0 + (x + 0.5) * t, y0 + (y + 0.5) * t + 2, 1.15, b)));
  // One more dog bounding in towards its spot, with a tennis ball.
  const land = { x: x0 + 5.5 * t, y: y0 + 2.5 * t };
  const jumper = { x: 700, y: 690 };
  const arc = `<path d="M${jumper.x} ${jumper.y}Q${f((jumper.x + land.x) / 2 - 80)} ${f(land.y - 420)} ${f(land.x)} ${f(land.y)}" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="2 16" stroke-linecap="round" opacity=".55"/>`;
  const ring = `<circle cx="${f(land.x)}" cy="${f(land.y)}" r="38" fill="none" stroke="#fff" stroke-width="5" opacity=".75" stroke-dasharray="14 10"/>`;
  const ball = `<g transform="translate(${jumper.x + 74} ${jumper.y - 58})"><circle r="22" fill="#d7f25a"/><path d="M-20-8q14 10 0 26M20 8q-14-10 0-26" fill="none" stroke="#fff" stroke-width="3.5" opacity=".9"/></g>`;
  let paws = '';
  for (let i = 0; i < 9; i++) {
    const x = 120 + i * 62 + r() * 10, y = 820 - i * 22 + (i % 2 ? 18 : -18), op = f(0.08 + i * 0.03);
    paws += `<g transform="translate(${f(x)} ${f(y)}) rotate(${70 - i * 3})" fill="#fff" opacity="${op}"><ellipse cy="8" rx="11" ry="9"/><circle cx="-11" cy="-6" r="4.5"/><circle cx="-4" cy="-12" r="4.5"/><circle cx="4" cy="-12" r="4.5"/><circle cx="11" cy="-6" r="4.5"/></g>`;
  }
  let confetti = '';
  for (let i = 0; i < 26; i++) {
    const c = Object.values(Y)[i % 6], s = 8 + r() * 14;
    confetti += `<rect x="${f(620 + r() * 980)}" y="${f(r() * 900)}" width="${f(s)}" height="${f(s)}" rx="4" fill="${c}" opacity="${f(0.1 + r() * 0.25)}" transform="rotate(${f(r() * 60 - 30)} 1100 450)"/>`;
  }
  const board = n * t + 56;
  const defs = `
    <radialGradient id="${p}bg" cx=".72" cy=".5" r=".8"><stop offset="0" stop-color="#4a1d5e"/><stop offset=".55" stop-color="#1b1430"/><stop offset="1" stop-color="#0b0616"/></radialGradient>
    <linearGradient id="${p}gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".4"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></linearGradient>
    ${glowFilter(`${p}blur`, 14)}
    ${glowFilter(`${p}big`, 60)}`;
  const body = `
    <rect width="1600" height="900" fill="url(#${p}bg)"/>
    <circle cx="980" cy="280" r="230" fill="#ff7ec3" opacity=".2" filter="url(#${p}big)"/>
    <circle cx="1400" cy="680" r="220" fill="#ffd23c" opacity=".13" filter="url(#${p}big)"/>
    <circle cx="1460" cy="130" r="44" fill="#fff6d8" opacity=".9"/><circle cx="1478" cy="118" r="40" fill="#2c1a3e"/>
    ${confetti}${paws}
    <rect x="${1150 - board / 2}" y="${450 - board / 2 + 16}" width="${board}" height="${board}" rx="40" fill="#000" opacity=".45" filter="url(#${p}blur)"/>
    <rect x="${1150 - board / 2}" y="${450 - board / 2}" width="${board}" height="${board}" rx="40" fill="#1a0f2a" stroke="#ff7ec3" stroke-opacity=".35" stroke-width="4"/>
    ${cells}
    <g stroke="#2a0f24" stroke-width="6" stroke-linecap="round" opacity=".38">${marks}</g>
    ${pack}${ring}${arc}
    ${dog(jumper.x, jumper.y, 1.6, 4, -14)}${ball}
    ${sparkle(1395, 210, 1.2, '#fff6d8', 0.95)}${sparkle(880, 230, 0.8, '#fff', 0.8)}${sparkle(1470, 770, 0.7, '#ffd23c', 0.8)}`;
  return svg(body, defs, align);
}
```

## 3. `js/art.js`: register the scene

Add `doggydoku` to the `SCENES` map:

```js
const SCENES = { diamondverse, echolife, lumina, chromachisel, doggydoku, solitaire, corrupted, eidolon, digitdash, pathfinder, conceptvault, wordsmith, wetheplayers };
```

Cards with no matching scene fall back to a gradient poster, so step 1 works on its own if you'd rather skip the art.
