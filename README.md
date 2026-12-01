# Bramble & Bloom — a gardening year

[![make.fun bounty](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/Hasanrdp/best-gardening-game-20261201-2200/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/Hasanrdp/best-gardening-game-20261201-2200/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

A complete gardening game that runs offline in a desktop browser from
static files. You are the keeper of a small plot through a whole year —
28 days, four seasons, six crops — and every choice is a bet on the
weather: plant fast radishes now, or save the bed for a pumpkin that
pays forty coins in autumn? Water is free but daylight is not, weeds
sneak onto empty beds, and snails nibble anything you leave alone.
Winter freezes everything except kale, so the year ends the way it
began: planning.

## How to play

Open `game/index.html` in desktop Chrome (or run `node serve.ts`
and open http://localhost:8080). No network, no build step, no account.

- **Click a bed** to plant, water or pick — the sensible action for
  that bed happens with one click
- **1–6** pick a seed (radish, carrot, tomato, sunflower, pumpkin, kale)
- **W** water · **E** pick · **X** clear weeds and snails · **Q** plant
- **Space** (or the End Day button) closes the day: the basket sells,
  watered crops grow, tomorrow's weather rolls in
- **P** pause · **M** sound on/off · **R** plant a new year (after the
  year ends)

## The loop

**Plant** seeds from the pouch — buy more with the green `+` buttons
when the purse allows. **Water** every planted bed, or the crop stalls:
wet soil is dark soil, and a droplet marks a thirsty bed. **Pick**
ripe crops into the basket; the basket sells itself at dusk, and a
crop pays **double** in its favourite season. **Weeds** sprout on
empty beds and **snails** arrive on planted ones — click to clear
them before they cost you a harvest. **Rain** waters everything for
free; **drought** dries the soil twice as fast; **snow** stops all
growth except kale.

Four seasons of seven days make the year. Earn **4,000¢** across it
to become a **Master Gardener** (S); 3,000¢ is an A, 2,000¢ a B.

## What is in the game

- 40 beds on one screen, six crops with four visible growth stages
  each, drawn from code — no image files, no network
- A gardener with a watering can in hand, who walks to the bed you
  click and tilts the can while the droplets fall
- The season's calendar on screen: all 28 days, today outlined,
  past days dimmed
- A seed pouch and a harvest basket that fill and empty as you play
- Weather that changes the rules: rain, sun, cloud, drought, snow
- Synthesised sound (WebAudio, no files): planting, watering,
  harvest, coins, the dusk jingle — M to mute
- Title, pause and year-end screens with a grade and full totals

## Files

- `game/` — the playable game: `index.html` plus `src/` (config,
  world, render, input, audio, shots, main)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json` with the kit's library
- `screenshots/` — four real renders of the game's own code: spring,
  summer, autumn, and the year-end summary in winter
- `shoot.mjs` — takes the screenshots in headless Chrome and checks
  them the way the gate will
- `sim-test.mjs` — headless checks of the simulation (30 checks)
- `serve.ts` — a tiny static server for local play
- `vendor/makefun-game.ts` — the kit's library, unchanged
- `shots.json` — the four screenshot scenes

## Checks

```
node sim-test.mjs   # 30/30 simulation checks
node shoot.mjs      # 4/4 screenshots, 1280x720, under 256 KiB each
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```
