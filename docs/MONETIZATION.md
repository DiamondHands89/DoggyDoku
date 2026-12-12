# Monetisation design

Casual puzzle games earn most of their revenue from **rewarded video**. Players choose to watch it, so it pays the highest eCPMs and causes no churn. Interstitials come second, and banners bring in a small, steady amount. DoggyDoku is built around that order and around four moments when a player wants help: not knowing the next move, being tired of blanking squares, being one square away, and losing a life to a slip.

## The four power-ups

Each one is an inventory item. Tap it with stock left and it's used at once. Tap it with none and the sheet offers a **rewarded ad** that gives one on the spot.

| Power-up | Moment it sells to | What it does |
|---|---|---|
| 🎾 **Fetch** | "I'm stuck and I just want progress" | A dog runs to a correct square |
| 👃 **Sniff** | "I don't see the next move" | Highlights the next logical step, explains it in words, and offers **Do it** |
| 🦴 **Dig** | "Blanking is tedious" | Blanks every square that can't hold a dog |
| ⏪ **Rewind** | "That was a slip!" | Removes the last wrong dog and refunds the life |

Players start with Fetch 1, Sniff 3, Dig 2, Rewind 1 (`ECONOMY.startingPowerups`). That's enough to learn what each does and to want more.

## The core offer: out of lives

3 lives, and a wrong dog is always a mistake, because every board has exactly one solution. When the third life goes, the sheet offers **Rewind** (from stock, or for a rewarded ad) or **Start over**. This is the moment of strongest loss aversion: the board is often nearly solved, and one clear ask saves it.

Stars are lives left, so Rewind is worth it for completionists too.

## Free sources (so non-watchers progress)

| Source | Gives |
|---|---|
| Daily leaderboard (claimed the next day) | 1st: 3 of each · Top 3: 2 of each · Top 10: 1 of each · Top 25%: Sniff + Dig |
| Squirrel Chase | 1 random power-up at each of 100 / 250 / 500 / 900 points |
| Big Walk (every 10th level, first clear) | 1 random power-up |

Squirrel Chase has 3 free runs a day, and a rewarded ad buys another. That's a second rewarded placement that players enjoy rather than tolerate.

The daily leaderboard adds the competitive pull: power-ups used on the Daily Walk **add time** to your score (Fetch +60s, Dig +25s, Sniff +20s, each mistake +30s), so strong players avoid them there and spend them on levels instead.

## Interstitials (capped)

`AD_RULES` in `src/config.js`:

- none before level 6, so new players get hooked first (this protects D1 retention)
- at most one every 3 completed levels **and** every 75 seconds
- none within 45 seconds of a rewarded view
- only *between* levels, never mid-puzzle and never on the Daily Walk

## Banner

An adaptive banner sits at the bottom of the home and game screens from level 3. The layout reserves its height (`--banner-h`), so it never covers the board or the toolbar.

## Remove Ads IAP

A non-consumable (`doggydoku_remove_ads`) that removes banners and interstitials. Rewarded ads stay available because they are opt-in, which both stores and players expect. A good starting price is $2.99–$4.99.

## After launch: what to tune

Analytics hooks fire through `src/services/analytics.js` for `level_start`, `level_complete`, `level_fail`, `level_restart`, `mistake`, `power_used`, `powerups_given`, `daily_start`, `daily_complete`, `daily_reward_offer`, `chase_start`, `chase_end`, `theme`, plus `ad_*` and `iap_*`. Connect them to Firebase or GameAnalytics and watch:

1. **Fail rate per level.** If players quit after losing, ease the curve in `levelConfig` (`src/core/difficulty.js`).
2. **Rewind take-up after a fail** (`power_used` with Rewind / `level_fail`). Aim for 30%+.
3. **Rewarded views per DAU.** Aim for 2–4. If it's low, lower the starting stock or the chase rewards.
4. **D1 / D7 retention vs. interstitial frequency.** Lower `interstitialEveryNLevels` only while retention holds.
5. **Daily Walk participation and streaks.** The prizes are the hook; tune `DAILY_REWARDS` if few players come back to claim them.

## Increasing eCPM

- Turn on **AdMob mediation** (AppLovin, Unity Ads, ironSource, Meta, Liftoff, and others). It typically adds 20–50% revenue.
- Publish `app-ads.txt`. Without it, many buyers won't bid.
- On iOS, a clear ATT prompt raises opt-in. The pre-prompt text is in `Info.plist`.
- Set up GDPR/US-state consent messages in AdMob so the EU/UK and US states can serve ads.
