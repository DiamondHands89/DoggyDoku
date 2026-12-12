# DoggyDoku

A cosy dog-themed logic puzzle for **iOS, Android and the web**, built with web tech and shipped natively through [Capacitor](https://capacitorjs.com). The third puzzle game from Diamond Hands Development, after [Lumina](https://github.com/DiamondHands89/Puzzle1) and [Chroma Chisel](https://github.com/DiamondHands89/Puzzle2), with the same glass-and-glow look. Monetised with **AdMob** (banner, interstitial, rewarded) and a **Remove Ads** in-app purchase, and made to be listed on the **Diamond Hub**.

<p align="center">
  <img src="store/screenshots/iphone-6.7/1-home.png" width="160" />
  <img src="store/screenshots/iphone-6.7/2-play.png" width="160" />
  <img src="store/screenshots/iphone-6.7/3-hint.png" width="160" />
  <img src="store/screenshots/iphone-6.7/5-colourways.png" width="160" />
  <img src="store/screenshots/iphone-6.7/6-chase.png" width="160" />
</p>

## The game

The board is an n×n grid cut into n coloured **yards**. Place n dogs so that:

- there is **one dog in every row and every column**,
- there is **one dog in every colour**,
- **no two dogs touch**, not even diagonally.

Tap a square once to **blank** it (×), twice to place a **dog**, three times to clear it. Drag across squares to blank lots at once (drag from a blank to rub blanks out). **Undo** takes back ordinary moves.

**3 lives.** Every board has exactly one solution, so a dog in the wrong place is always a mistake: it costs a life, the square is blanked, and the game says why when the dog clashed with one already down ("Biscuit already has column 4", "That would touch Mochi!"). Lose all three and you can **Rewind** the last mistake or start over. Stars are lives left (3 lives = 3★).

Each colour has its own dog (ten breeds, all drawn in code, no image assets): Biscuit the beagle, Koda the husky, Honey the golden, Domino the dalmatian, Mochi the shiba, Peanut the pug, Waffles the poodle, Shadow the lab, Professor the schnauzer and Cocoa the spaniel.

### Fair, logic-only boards

`src/core/generator.js` places the dogs, grows a yard out from each one, then breaks every rival solution until the board has **exactly one**. Then a human-style logic solver (`src/core/solver.js`) must finish the board **without guessing** before it is ever shown. The solver's hardest step sets the difficulty:

| Technique | What it spots |
|---|---|
| Claim | A dog rules out its row, column, colour and neighbours |
| Single | A row, column or colour has one open square left |
| Confined | A colour fits in one row/column (or a row/column fits in one colour) |
| Blocker | A dog here would leave some row, column or colour no room |
| Group | k colours squeezed into k rows/columns, or the other way round |

Levels come in **parks** of 10 (Puppy Meadow, Bark Park, Puddle Lane, …). Boards grow from 5×5 to 10×10 and the techniques get harder slowly (`src/core/difficulty.js`). Every 10th level is a **Big Walk**: one size up, one technique harder, and a free power-up for the first clear. Level *N* is the same board for every player. Tests check levels 1–120, a sample out to 2,500, and a week of daily puzzles.

### Power-ups (ads for features)

| Power-up | Does | Inventory / ad |
|---|---|---|
| 🎾 **Fetch** | A dog runs to a square where one belongs (free dog placement) | One from stock, or a rewarded ad when you have none |
| 👃 **Sniff** | Highlights the next logical step and explains it in words, with **Do it** to apply it (hint) | Same |
| 🦴 **Dig** | Blanks every square your dogs rule out, plus more that logic rules out (free blank squares) | Same |
| ⏪ **Rewind** | Takes back your last wrong dog and gives the life back (move/life reversal). Also offered on the Out of lives sheet | Same |

Players start with a few of each. More come from **rewarded ads**, the **daily leaderboard**, **Squirrel Chase** and Big Walk clears.

### Daily Walk and the leaderboard

One puzzle a day, the same for everyone (seeded by the UTC date; 7×7 on Monday and Tuesday, 8×8 midweek, 9×9 at the weekend). The clock runs while you play, and the walk saves as you go, so leaving and coming back resumes it. Your score is **your time plus penalties**: +30s per mistake (rewound ones still count), +60s per Fetch, +20s per Sniff, +25s per Dig. Starting over keeps the clock and penalties.

When the day ends (midnight UTC), the **top placers win power-ups**, claimed in-game the next time they open the app:

| Place | Prize |
|---|---|
| 1st | 3 of every power-up |
| Top 3 | 2 of each |
| Top 10 | 1 of each |
| Top 25% | 1 Sniff + 1 Dig |

All in `DAILY_REWARDS` in `src/config.js`. Players get a random dog-themed name ("Zoomy Pug 12") that they can change in Settings.

### Squirrel Chase (mini game)

A one-tap runner: the dog chases a squirrel through the park at night. Tap to jump, tap again in the air for a second jump, hop the bushes, logs, rocks and hydrants, and grab bones. Every 8 bones the dog catches the squirrel (+50). One trip ends the run. Score thresholds **100 / 250 / 500 / 900** each pay one random power-up. There are **3 free runs a day**, and a rewarded ad buys another.

### Colourways

Settings has seven colourways that restyle everything: backdrop, buttons, glow and the yard colours on the board.

| Colourway | Look |
|---|---|
| **Chroma** (default) | Candy pink and gold, like Chroma Chisel |
| **Lumina** | Glowing teal and blue, like Lumina |
| **Sunset Walk** | Warm evening light |
| **Meadow** | Grass, flowers and sunshine |
| **Midnight** | Moonlit and calm |
| **Bath Time** | Bright, bubbly and splashy |
| **Clear View** | Colour-blind friendly (Okabe–Ito palette, extra-bold yard borders) |

Add or change one in `src/themes.js`. Hints name yards by colour ("the Bubblegum yard"), so each colour has a name there too.

Settings also has sound, haptics, **auto-blank around dogs**, show timer, leaderboard name, Remove Ads, restore purchases, privacy options and reset.

## Monetisation

| Placement | Type | When |
|---|---|---|
| Fetch / Sniff / Dig / Rewind | **Rewarded** | When you tap one with none in stock |
| Out of lives | **Rewarded** Rewind | When all 3 lives are gone and you have no Rewinds |
| Squirrel Chase | **Rewarded** extra run | After the 3 free runs of the day |
| Home and game screens | Adaptive **banner** | From level 3 |
| Between levels | **Interstitial** | Level 6+, at most every 3 levels and every 75s, with a 45s grace period after a rewarded ad. Never on the Daily Walk |
| Remove Ads | **IAP** (non-consumable) | Home and Settings |

Everything is tuned in **`src/config.js`**. See [`docs/MONETIZATION.md`](docs/MONETIZATION.md). GDPR/US-state consent (Google UMP) and iOS App Tracking Transparency are handled in `src/services/ads.js`.

## Project layout

```
src/
  core/           pure game logic (unit-tested, no DOM)
    solver.js         the rules, a solution counter, and the step-by-step logic solver
    generator.js      unique, logic-solvable boards from a seed
    game.js           one attempt: dogs, blanks, lives, undo and the four power-ups
    difficulty.js     parks, the difficulty curve, the daily puzzle, scoring
    progress.js       compact per-level star storage
    rng.js            seeded RNG
  render/
    board.js          canvas board: yards, blanks, dogs, hints, effects, tap/drag input
    dog.js            the ten breeds, drawn with canvas paths
    ambient.js        animated background with wandering paw prints
  mini/chase.js     Squirrel Chase
  services/         ads, IAP, save game, sound, haptics, analytics, leaderboard
  themes.js         the colourways
  config.js       ★ ad unit IDs, ad rules, power-ups, leaderboard, prizes, mini game
  main.js           screens and game flow
supabase/         leaderboard SQL (migration + tests on a throwaway Postgres)
scripts/          icon/splash/feature-graphic renderer, store screenshots
resources/        source art for `capacitor-assets`
store/            store screenshots
docs/             monetisation, store listing, privacy policy, Diamond Hub entry
```

## Develop

```bash
npm install
npm run dev        # http://localhost:5173 (simulated, clearly labelled ads)
npm test           # rules, generator, solver, game and leaderboard tests
npm run build      # production web bundle → dist/
supabase/tests/run.sh   # leaderboard SQL tests on a throwaway PostgreSQL
```

Add `?debug` to the URL to get `window.__dog` in the console for play-testing.

## Play on the web (GitHub Pages)

The game runs straight from the source files, with no build step, so GitHub Pages can serve the repo as it is:

**Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / `(root)`.**

The site will live at `https://diamondhands89.github.io/DoggyDoku/`, which is the address for the Diamond Hub card.

How that works: `index.html` uses relative paths, and an import map points the `@capacitor/...` imports at small web stand-ins in `src/web/capacitor-shim.js`. Vite builds (`npm run build`, and the native apps) ignore the import map and bundle the real plugins. Keep new imports relative (`./x.js`), and add any new npm package to the import map or the raw site will break.

On the web, ads are simulated and clearly labelled, and purchases are simulated too. `.github/workflows/ci.yml` runs the tests, the SQL tests and a production build on every push.

## Leaderboard: going live

Out of the box the leaderboard runs in **preview mode**: nothing leaves the device, the board is filled with sample players generated from the day's seed, and the UI says "Preview board" on it. That lets you try the whole flow, prizes included. To go live:

1. Create a free project at [supabase.com](https://supabase.com).
2. In its SQL editor, run `supabase/migrations/20261212000000_daily_leaderboard.sql`.
3. Copy the project URL and the public **anon** key (Project Settings → API) into `LEADERBOARD` in `src/config.js`.

The table is closed to the public. The app only calls three SQL functions: `submit_daily_score`, `daily_standing` and `daily_top`. They check the day and the numbers, **work out the score on the server** from the raw time and power-up counts, keep only a player's **first** finish each day, clean up names, and never return player ids. If you change the penalties, change them in both `LEADERBOARD.penalties` and `doggydoku_score()` in the SQL.

There are no accounts: a player is a random id stored on the device. That keeps sign-up friction at zero, but a determined cheater could still post a fake time through the API. If the prizes ever become valuable, add Supabase anonymous sign-in and a minimum-time check per board size.

## Ship to the stores

### 1. Native projects

**Android is already set up** in `./android`. It's configured with:

- AdMob app ID wiring: debug builds use Google's test ID, and release builds take yours from a Gradle property (see step 2)
- portrait lock and a dark launch theme, so there's no white flash
- Android 12+ system splash and adaptive icons for every density
- release signing read from `android/keystore.properties`

The current app id is the placeholder **`com.yourstudio.doggydoku`**. It can't be changed after you publish, so set your own before the first upload. Change it in `capacitor.config.json` (`appId`), and in `android/app/build.gradle` (`namespace` and `applicationId`). Then move `android/app/src/main/java/com/yourstudio/doggydoku/MainActivity.java` to the matching package path and update its `package` line.

Every time you change web code, sync it into the native project:

```bash
npm run sync               # vite build + copy into android/ (and ios/)
```

To build from the command line, you need JDK 21 and the Android SDK (`ANDROID_HOME`, or `sdk.dir` in `android/local.properties`):

```bash
cd android
./gradlew assembleDebug                      # → app/build/outputs/apk/debug/app-debug.apk
adb install -r app/build/outputs/apk/debug/app-debug.apk
./gradlew bundleRelease -PADMOB_APP_ID=ca-app-pub-XXXXXXXXXXXXXXXX~NNNNNNNNNN
                                             # → app/build/outputs/bundle/release/app-release.aab
```

For signed release builds, copy `android/keystore.properties.example` to `android/keystore.properties`. The comments in that file explain how to create the key. The properties file and `*.jks` keys are git-ignored. Use **Play App Signing** so that losing your upload key isn't fatal.

**iOS** (needs a Mac with Xcode): run `npx cap add ios && npm run assets`, then follow step 2.

To regenerate icons and splash screens after changing the art (`public/icon.svg`), run `npm run assets`.

### 2. AdMob

1. Create the app twice (iOS and Android) at [apps.admob.com](https://apps.admob.com), with one Banner, one Interstitial and one Rewarded unit each.
2. Paste the unit IDs into `PRODUCTION_UNITS` in `src/config.js` and set `USE_TEST_ADS = false` for release builds. Never click your own live ads; use test devices.
3. **Android:** the manifest is already wired up. Give release builds your AdMob **app** ID (the one with `~`) in one of these ways:
   - `./gradlew bundleRelease -PADMOB_APP_ID=ca-app-pub-…~…`
   - add `ADMOB_APP_ID=ca-app-pub-…~…` to `android/gradle.properties` or `~/.gradle/gradle.properties`

   If you don't, release builds fall back to Google's test app ID, which serves no paid ads.
4. **iOS:** in `ios/App/App/Info.plist`:
   ```xml
   <key>GADApplicationIdentifier</key>
   <string>ca-app-pub-XXXXXXXXXXXXXXXX~NNNNNNNNNN</string>
   <key>NSUserTrackingUsageDescription</key>
   <string>This lets us show ads that are more relevant to you and keeps DoggyDoku free.</string>
   ```
   Also add Google's `SKAdNetworkItems` list ([current list](https://developers.google.com/admob/ios/privacy/strategies)).
5. In AdMob → *Privacy & messaging*, create a **GDPR** message and a **US states** message. The app shows them automatically through UMP.
6. Upload `public/app-ads.txt` (with your publisher id) to the root of the developer website listed in your store pages.

### 3. Remove Ads IAP

```bash
npm i cordova-plugin-purchase && npx cap sync
```

Create a **non-consumable** product `doggydoku_remove_ads` in App Store Connect and Play Console. If you use a different id, change it in `src/config.js`. Without the plugin installed, the button says the store is unavailable instead of crashing.

### 4. Build and submit

```bash
npm run android    # opens Android Studio (or use ./gradlew bundleRelease, above)
npm run ios        # opens Xcode → Product → Archive → Distribute
```

Store copy, keywords, age-rating answers and data-safety answers are in [`docs/STORE_LISTING.md`](docs/STORE_LISTING.md). A privacy policy template, which both stores require for apps with ads (and this one has an online leaderboard once it's live), is in [`docs/PRIVACY_POLICY.md`](docs/PRIVACY_POLICY.md). Screenshots are in `store/screenshots/`. Regenerate them with `npm run dev` and then `npm run screenshots`.

## Diamond Hub

DoggyDoku is made to sit in the Gaming section of the [Diamond Hub](https://github.com/DiamondHands89/Diamond-Hub) as a playable Puzzle game that opens the GitHub Pages build above. The hub lives in its own repository, so its entry isn't added from here: [`docs/DIAMOND_HUB.md`](docs/DIAMOND_HUB.md) has the `js/data.js` entry and a cover-art scene for `js/art.js`, ready to paste.
