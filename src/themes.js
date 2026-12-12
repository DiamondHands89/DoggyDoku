// Colourways, picked in Settings. Each one sets the backdrop, the UI accents
// and the ten yard colours on the board (with names, used in hint text).
//
// "Chroma" and "Lumina" match the looks of Diamond Hands' other two puzzle
// games; the rest are new. "Clear View" uses a colour-blind-safe palette
// (Okabe–Ito based) with extra-strong yard borders.

export const THEMES = [
  {
    id: 'chroma',
    name: 'Chroma',
    blurb: 'Candy pink and gold',
    bg: ['#2a1236', '#1b1430', '#120c22'],
    accent: '#ff7ec3',
    accent2: '#ffd23c',
    ink: '#2a0f24',
    board: '#1a0f2a',
    border: 'rgba(32, 12, 40, 0.92)',
    yards: [
      ['Bubblegum', '#ff9ccf'], ['Lemon', '#ffe27a'], ['Mint', '#9ff0c6'], ['Sky', '#9fd8ff'], ['Lilac', '#c9a8ff'],
      ['Peach', '#ffbe93'], ['Lime', '#d4f27f'], ['Coral', '#ff8f8f'], ['Seafoam', '#7fe3e0'], ['Cream', '#f6ecd6'],
    ],
  },
  {
    id: 'lumina',
    name: 'Lumina',
    blurb: 'Glowing teal and blue',
    bg: ['#0a2a3f', '#071526', '#050b18'],
    accent: '#5ef2d6',
    accent2: '#7aa8ff',
    ink: '#03221c',
    board: '#06121f',
    border: 'rgba(4, 12, 26, 0.92)',
    yards: [
      ['Aqua', '#6ff0dc'], ['Azure', '#86b6ff'], ['Violet', '#b79cff'], ['Glow', '#e6f77a'], ['Rose', '#ff9ec0'],
      ['Ice', '#c8f2ff'], ['Teal', '#3fc9b4'], ['Indigo', '#8d8cf2'], ['Amber', '#ffc978'], ['Jade', '#8fe39a'],
    ],
  },
  {
    id: 'sunset',
    name: 'Sunset Walk',
    blurb: 'Warm evening light',
    bg: ['#4a1d2a', '#2a1225', '#170a17'],
    accent: '#ff9a5c',
    accent2: '#ffd36e',
    ink: '#2b1206',
    board: '#21101a',
    border: 'rgba(36, 10, 20, 0.92)',
    yards: [
      ['Apricot', '#ffb27a'], ['Honey', '#ffd36e'], ['Rosé', '#ff9aa8'], ['Plum', '#d59ad8'], ['Dusk', '#9aa6e8'],
      ['Sand', '#f2d3a6'], ['Ember', '#ff7f6b'], ['Olive', '#c9cf7f'], ['Mauve', '#c7a1b9'], ['Gold', '#f6c04d'],
    ],
  },
  {
    id: 'meadow',
    name: 'Meadow',
    blurb: 'Grass, flowers and sunshine',
    bg: ['#173a2a', '#0f2419', '#08140e'],
    accent: '#9be36b',
    accent2: '#ffe066',
    ink: '#0f2408',
    board: '#0c1d13',
    border: 'rgba(8, 24, 14, 0.92)',
    yards: [
      ['Clover', '#a6e37a'], ['Buttercup', '#ffe27a'], ['Bluebell', '#9fc4ff'], ['Poppy', '#ff9e8a'], ['Heather', '#d2a8ef'],
      ['Moss', '#7cc98f'], ['Daisy', '#f8f3e1'], ['Fern', '#c9e88a'], ['Pond', '#7fd3d6'], ['Tulip', '#ffb3d1'],
    ],
  },
  {
    id: 'midnight',
    name: 'Midnight',
    blurb: 'Moonlit and calm',
    bg: ['#1c2140', '#111428', '#080a16'],
    accent: '#a7b4ff',
    accent2: '#ffe6a3',
    ink: '#121633',
    board: '#0b0e1e',
    border: 'rgba(6, 8, 20, 0.95)',
    yards: [
      ['Moon', '#e7e3c8'], ['Starlight', '#b7c3ff'], ['Nebula', '#c9a3e6'], ['Comet', '#8fd0e6'], ['Aurora', '#9ee6b9'],
      ['Dawn', '#f2b5a6'], ['Slate', '#9ea8c4'], ['Orchid', '#e3a6d2'], ['Glacier', '#cfe6f2'], ['Saturn', '#e6c58f'],
    ],
  },
  {
    id: 'bubble',
    name: 'Bath Time',
    blurb: 'Bright, bubbly and splashy',
    bg: ['#173c5c', '#0f2742', '#091628'],
    accent: '#5cc8ff',
    accent2: '#ffb3e1',
    ink: '#06233a',
    board: '#0a1a2e',
    border: 'rgba(6, 18, 34, 0.92)',
    yards: [
      ['Bubble', '#a9e4ff'], ['Duck', '#ffe45c'], ['Soap', '#ffb3e1'], ['Splash', '#5cc8ff'], ['Towel', '#ff9f7a'],
      ['Foam', '#e9f7ff'], ['Sponge', '#ffd27a'], ['Tile', '#8ee6c9'], ['Grape', '#bfa3ff'], ['Kiwi', '#b8e85c'],
    ],
  },
  {
    id: 'clear',
    name: 'Clear View',
    blurb: 'Colour-blind friendly',
    bg: ['#262626', '#181818', '#0e0e0e'],
    accent: '#56b4e9',
    accent2: '#f0e442',
    ink: '#0b1a24',
    board: '#000000',
    border: 'rgba(0, 0, 0, 1)',
    strongBorders: true,
    yards: [
      ['Orange', '#e69f00'], ['Sky Blue', '#56b4e9'], ['Green', '#009e73'], ['Yellow', '#f0e442'], ['Blue', '#3a7fc4'],
      ['Vermilion', '#d55e00'], ['Pink', '#cc79a7'], ['Grey', '#bbbbbb'], ['White', '#f7f7f7'], ['Tan', '#a6835a'],
    ],
  },
];

export const themeById = (id) => THEMES.find((t) => t.id === id) || THEMES[0];
