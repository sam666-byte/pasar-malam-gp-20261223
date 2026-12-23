# Pasar Malam Grand Prix

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/sam666-byte/pasar-malam-gp-20261223/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/sam666-byte/pasar-malam-gp-20261223/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

Entered in make.fun's best kart racer game bounty:
https://make.fun/bounty/best-kart-racer-game-20261222-1600

A kart race around an Indonesian night market (pasar malam): three laps
past sate carts, kopi and gorengan stalls, string lights and the
bianglala ferris wheel, against seven rival drivers.

- **Drive** with the arrow keys or WASD, **SPACE** uses your item,
  **R** restarts, **M** mutes.
- **Items:** 🌶 cabai (chilli boost with flames), 🧋 es teh (iced-tea
  slick dropped behind you), 🧨 petasan (firecracker that homes in and
  spins the kart ahead).
- Baskets of chillies on the asphalt bounce you off line, puddles and
  es teh make the kart slide, grass slows you down, and the pack
  rubber-bands just enough to stay honest.
- HUD shows position, lap, race time, speed and your held item; engine
  hum, countdown beeps and item sounds are synthesized with WebAudio.

Open `game/index.html` in a browser to play. Add `?demo=1` and the
player kart drives itself.

## Screenshots

![Countdown at the start line](screenshots/1-start.jpg)
![Racing past the stalls](screenshots/2-race.jpg)
![Boosting under the string lights](screenshots/3-boost.jpg)
![Final lap by the bianglala](screenshots/4-final-lap.jpg)

## Layout

- `game/` — the playable game (plain canvas, no libraries).
- `main.ts` — builds the make.fun dossier with `vendor/makefun-game.ts`.
- `screenshots/` — real captures from the running game.
