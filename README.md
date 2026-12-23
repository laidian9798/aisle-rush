# AISLE RUSH · Midnight Supermarket GP

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/laidian9798/aisle-rush/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/laidian9798/aisle-rush/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

The supermarket closed at midnight. Nobody told the karts. Four racers —
you in red, plus MOCHI, PUDDING and TARO — run **3 laps** around the shelf
islands, past the freezer aisle and the tills, and the first kart back to
checkout wins the Midnight GP.

## How to play

| Key | Action |
| --- | --- |
| `W` / `↑` | drive |
| `A` `D` / `←` `→` | steer |
| `S` / `↓` | brake, then reverse |
| `SPACE` (hold, steering) | drift — release for a mini-turbo |
| `E` | use item |
| `R` | restart · `M` mute · `ENTER` start |

The HUD always shows your **lap (x/3)**, **position (x/4)** with live
standings, race and best-lap times, your **item slot** and a speed gauge,
so the race state reads at a glance. Laps only count through ordered
checkpoints — no farming the finish line backwards — and a flashing
**WRONG WAY!** tells you when you are facing the freezers.

## Items

Glowing **? baskets** sit in rows across the aisle at three spots and
respawn after 6 seconds. What you pull depends on your position: the
leader mostly finds banana peels, last place finds the good stuff.

- **Banana peel** — drop it behind you; whoever touches it spins out.
- **Milk boost** — two seconds of fresh speed, flames included.
- **Cart shield** — blocks one hit, and bumps any rival you touch into a spin.
- **Price tag** — the kart ahead is marked down 45% for 2.6 seconds.

## The track

A closed loop around stocked shelf islands (SNACKS, DRINKS, NOODLES,
SWEETS, FRESH) under hanging aisle signs, kerbed in red and white, with
the start/finish checker on the checkout straight. The tight corners
reward a held drift. And if you are brave: the **STAFF ONLY** corridor
cuts the bottom-left corner — narrow, crate-guarded, and exactly where
someone will leave a banana peel.

Rivals follow the racing line with wandering lanes, brake for curvature,
drift the tight corners, dodge peels and use their items; gentle
rubber-banding keeps all four karts in one race without feeling rigged.

## Run it

Open `game/index.html` in a desktop browser — plain ES modules, canvas 2D,
synthesised WebAudio sounds, no network, no external assets, system fonts.
Or serve it:

```sh
node serve.ts          # http://localhost:8080
```

Deterministic screenshot states: `?shot=1` the grid under the countdown;
`?shot=2` drifting the top aisle, lap 1/3, milk boost ready; `?shot=3`
item chaos in first place, banana out and cart shield up; `?shot=4` the
FINISH receipt. `?selftest=1` auto-drives a full race in logic (laps,
checkpoints, banana spin, shield block, comeback item weighting) and
writes the results into the page title.

## Structure

- `game/src/track.js` — circuit spline, shelf islands, signs, checkpoints, item rows
- `game/src/race.js` — kart physics, drift mini-turbo, AI rivals, items, standings
- `game/src/render.js` — the supermarket, karts, particles, HUD and overlays
- `game/src/audio.js` — tiny WebAudio synth, no sound files
- `game/src/main.js` — loop, input, screenshot states, self-test

## Entry plumbing

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored make.fun library in `vendor/makefun-game.ts` (copied unchanged
from the official kit). It refuses to pack if any of the four race
screenshots is missing or oversized, or if the cover is not the grid frame:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed — see `LICENSE`.
