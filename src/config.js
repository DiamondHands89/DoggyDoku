// ─────────────────────────────────────────────────────────────────────────────
//  Monetisation, leaderboard & app configuration — the one file to edit before
//  release.
// ─────────────────────────────────────────────────────────────────────────────
//
//  1. Create the app in AdMob (https://apps.admob.com) for iOS and Android.
//  2. Create one Banner, one Interstitial and one Rewarded unit per platform.
//  3. Paste the unit IDs below and set USE_TEST_ADS = false for release builds.
//  4. Put the AdMob *App* IDs in AndroidManifest.xml / Info.plist (see README).
//
//  Until then Google's official test units are used, which always fill and
//  never generate invalid-traffic strikes against your account.

export const USE_TEST_ADS = true;

const GOOGLE_TEST_UNITS = {
  android: {
    banner: 'ca-app-pub-3940256099942544/9214589741',
    interstitial: 'ca-app-pub-3940256099942544/1033173712',
    rewarded: 'ca-app-pub-3940256099942544/5224354917',
  },
  ios: {
    banner: 'ca-app-pub-3940256099942544/2435281174',
    interstitial: 'ca-app-pub-3940256099942544/4411468910',
    rewarded: 'ca-app-pub-3940256099942544/1712485313',
  },
};

const PRODUCTION_UNITS = {
  android: {
    banner: 'ca-app-pub-XXXXXXXXXXXXXXXX/NNNNNNNNNN',
    interstitial: 'ca-app-pub-XXXXXXXXXXXXXXXX/NNNNNNNNNN',
    rewarded: 'ca-app-pub-XXXXXXXXXXXXXXXX/NNNNNNNNNN',
  },
  ios: {
    banner: 'ca-app-pub-XXXXXXXXXXXXXXXX/NNNNNNNNNN',
    interstitial: 'ca-app-pub-XXXXXXXXXXXXXXXX/NNNNNNNNNN',
    rewarded: 'ca-app-pub-XXXXXXXXXXXXXXXX/NNNNNNNNNN',
  },
};

export const AD_UNITS = USE_TEST_ADS ? GOOGLE_TEST_UNITS : PRODUCTION_UNITS;

export const AD_RULES = {
  // Interstitials: shown between levels, never mid-puzzle.
  interstitialFirstLevel: 6,        // let new players get hooked first
  interstitialEveryNLevels: 3,      // at most once per N completed levels
  interstitialMinSeconds: 75,       // and at most once per this many seconds
  interstitialAfterRewardedSec: 45, // grace period after a rewarded view
  // Banner on the home and game screens, from this level on.
  showBanner: true,
  bannerFirstLevel: 3,
  // Web builds (browser preview) show clearly-labelled simulated ads.
  simulateOnWeb: true,
};

// The four power-ups. Each is an inventory item; when you have none, a
// rewarded ad gives you one on the spot.
export const POWERUPS = {
  fetch: { name: 'Fetch', emoji: '🎾', verb: 'Place a dog', what: 'A dog runs to a square where one belongs.' },
  sniff: { name: 'Sniff', emoji: '👃', verb: 'Get a hint', what: 'Shows the next logical step and explains it.' },
  dig: { name: 'Dig', emoji: '🦴', verb: 'Free blanks', what: 'Fills in blank squares that can’t hold a dog.' },
  rewind: { name: 'Rewind', emoji: '⏪', verb: 'Take back a mistake', what: 'Undoes your last wrong dog and gives the life back.' },
};
export const POWERUP_IDS = Object.keys(POWERUPS);

export const ECONOMY = {
  startingPowerups: { fetch: 1, sniff: 3, dig: 2, rewind: 1 },
  // Every Big Walk (each 10th level) cleared for the first time gives this many.
  bigWalkReward: 1,
};

// ── Daily puzzle & leaderboard ──────────────────────────────────────────────
//
// Leave supabaseUrl empty to run the leaderboard in preview mode (sample
// players, clearly labelled, nothing leaves the device). To go live, create a
// Supabase project, run supabase/migrations/*_daily_leaderboard.sql, and paste
// the project URL and its public "anon" key here. See README → Leaderboard.

export const LEADERBOARD = {
  supabaseUrl: '',
  anonKey: '',
  // Seconds added to your time, per use, on the daily leaderboard.
  // (These must match the SQL function, which recomputes the score.)
  penalties: { mistake: 30, dog: 60, hint: 20, blanks: 25 },
  shown: 50,
};

// Rewards for the top placers on the previous day's board, claimed in-game.
// `top` is a rank (1 = first place) or a fraction of all players (0.25 = top
// 25%). The first tier that matches wins.
export const DAILY_REWARDS = [
  { label: '1st place', top: 1, give: { fetch: 3, sniff: 3, dig: 3, rewind: 3 } },
  { label: 'Top 3', top: 3, give: { fetch: 2, sniff: 2, dig: 2, rewind: 2 } },
  { label: 'Top 10', top: 10, give: { fetch: 1, sniff: 1, dig: 1, rewind: 1 } },
  { label: 'Top 25%', top: 0.25, give: { sniff: 1, dig: 1 } },
];

// ── Squirrel Chase (mini game) ──────────────────────────────────────────────

export const MINI = {
  freeRunsPerDay: 3,
  // Score thresholds: one random power-up for each threshold passed.
  rewardAt: [100, 250, 500, 900],
  // Odds of each power-up when one is handed out.
  weights: { sniff: 35, dig: 30, rewind: 20, fetch: 15 },
};

export const IAP = {
  // Non-consumable product, created in App Store Connect and Play Console.
  removeAdsProductId: 'doggydoku_remove_ads',
  coinPacks: [],
};

export const APP = {
  name: 'DoggyDoku',
  version: '1.0.0',
  privacyPolicyUrl: 'https://example.com/doggydoku/privacy',
};
