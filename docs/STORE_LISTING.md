# Store listing kit

## Name / subtitle

- **App name:** DoggyDoku: Dog Logic Puzzle
- **Subtitle (iOS, 30 chars):** One dog per yard. No touching!
- **Short description (Play, 80 chars):** Place one dog in every row, column and yard, and don't let them touch. Daily race!

## Description

> Every yard needs a dog. Every dog needs its space.
>
> DoggyDoku is a cosy logic puzzle. Each board is a park cut into colourful yards. Place one dog in every row, every column and every yard, and keep them apart: dogs can't touch, not even corner to corner. Blank out the squares that can't work, spot the yard that only fits one way, and watch the pack settle in.
>
> 🐾 EASY TO LEARN, DEEP TO MASTER: three simple rules, hundreds of boards from 5×5 to 10×10
> 🐾 3 LIVES: a dog in the wrong place costs a life, so think before you place
> 🐾 FAIR BY DESIGN: every board has exactly one answer and can be solved by logic alone, no guessing
> 🐾 TEN LOVABLE DOGS: Biscuit the beagle, Mochi the shiba, Peanut the pug and friends
> 🐾 POWER-UPS: Fetch a dog into place, Sniff out a hint, Dig up blank squares, Rewind a mistake
> 🐾 DAILY WALK: one puzzle a day for everyone. Race the clock, top the leaderboard and win prizes
> 🐾 SQUIRREL CHASE: a quick one-tap runner that earns power-ups
> 🐾 SEVEN COLOURWAYS, including a colour-blind-friendly one
> 🐾 PLAYS OFFLINE
>
> Clever, calm and full of wagging tails. Who's a good puzzler?

## Keywords (iOS, 100 chars)

`dog,logic,puzzle,queens,star battle,brain,daily,sudoku,grid,relaxing,casual,offline,puppy,leaderboard`

## Category / rating

- **Primary:** Games › Puzzle. **Secondary:** Games › Casual.
- **Age rating:** 4+ (iOS) / Everyone (IARC). No violence, no gambling. Leaderboard names are picked from a word list or typed by the player (cleaned and length-limited on the server), so answer the user-generated-content questions accordingly. Answer "Yes" to *contains ads*.
- **Target audience (Play):** 13+. Choosing under-13 triggers the Families policy and limits ad networks. If you target children, set `tagForChildDirectedTreatment` in `src/services/ads.js`.

## Data safety (Play) / App Privacy (iOS)

Collected **by the AdMob SDK** (third party):

- Device or other IDs (advertising ID): advertising, analytics
- Approximate location (derived from IP): advertising
- App interactions / diagnostics: advertising, analytics
- Purchase history (if IAP): app functionality

Collected **by the game**, only once the online leaderboard is turned on (Supabase):

- A random player ID made on the device (not linked to the person's identity): app functionality
- The leaderboard name the player chose: app functionality
- Daily Walk results (time, mistakes, power-ups used): app functionality

Everything else (progress, settings, power-ups) stays on the device. Data is encrypted in transit. There are no accounts, so deletion requests go to the contact email in the privacy policy (give the player ID from Settings if you add a way to show it). Uninstalling removes local data.

On iOS, answer **"Yes, used for tracking"** for the advertising identifier (the app requests ATT).

## Assets in this repo

| Asset | Path |
|---|---|
| Icon 1024×1024 | `resources/icon.png` |
| Play feature graphic 1024×500 | `resources/feature-graphic.png` |
| iPhone 6.7" screenshots 1290×2796 | `store/screenshots/iphone-6.7/` |
| Android phone screenshots 1080×2340 | `store/screenshots/android/` |
