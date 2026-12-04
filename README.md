# Starlight Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Kamprett92/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Kamprett92/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Pilot the survey ship **SSV Kestrel** across **Sector K-77** and chart all eight of its worlds before your fuel runs out. An original space exploration game for the [make.fun bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200) — plain static files, no network requests, keyboard and mouse.

## The mission

Eight planets drift in a procedurally generated sector: ember worlds, verdant jungles, glacial seas, a gas giant, and one relic world hiding the ruins of the First Cartographers. Fly to a planet, hold **E** inside its survey ring, and the find is written into your discovery log — minerals for the hold, sometimes an artefact worth far more.

Fuel is the whole game. Thrust burns it, scanning burns it, and the tanks start at 100. Dock at **Beacon Station** in the sector's heart to refuel, or grab the fuel cells adrift between worlds. Run dry and the Kestrel drifts — six seconds to coast into safety, or the mission is lost. Finish the survey of all eight planets and the sector is yours, with a time bonus for a fast chart.

## How to play

| Input | Does |
| --- | --- |
| W / ↑ | Thrust |
| A D / ← → | Steer |
| S / ↓ | Reverse thrust |
| Space | Brake |
| E (hold) | Scan a planet in range |
| Click | Set a nav target — the ship steers itself there; click a planet to fly to it and auto-scan |
| R | Restart |
| M | Mute |

The ship has real drift: thrust is a commitment, and braking early is what gets you into a survey ring slow enough to scan. The route is the decision — the nearest planet is rarely the best next stop once fuel and the station's position are counted.

## What is on screen

- **The sector map** — nebulae, a twinkling starfield, eight named planets with survey rings, Beacon Station, drifting fuel cells, and your ship with its engine flame and nav line.
- **The HUD** — fuel gauge (it flashes when low), minerals, artefacts, planets surveyed out of 8, mission time, and speed.
- **The discovery log** — every survey written down with its time, world, and yield, newest first.
- **The sector minimap** — planets, station, and ship at a glance, with the camera's viewport drawn on it.
- **Sound** — scan hums, discovery chimes, fuel pickups, and a low-fuel warning, all synthesized live with WebAudio. No audio files.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Node 22 or later. No build step, no dependencies, nothing to install.

Deterministic screenshots: open `?shot=start|play|survey|end&seed=1` — each stages a real played-forward scene from a fresh seeded sector, so the same seed always gives the same frame.

## Layout

- `game/index.html` — the page; everything the game loads sits under `game/`
- `game/src/config.js` — every tuning number in one place
- `game/src/rng.js` — seeded random source (mulberry32) and helpers
- `game/src/sector.js` — the sector generator: stars, nebulae, planets, station, fuel cells
- `game/src/ship.js` — ship physics: thrust, drift, braking, fuel burn
- `game/src/survey.js` — scanning, the discovery log, and the final score
- `game/src/audio.js` — WebAudio synth: scan hum, chimes, warnings
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — all canvas drawing: sector, ship, HUD, log, screens
- `game/src/shots.js` — deterministic screenshot scenes and the autopilot that plays them
- `game/src/main.js` — the loop and the title → play → over state machine
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `serve.ts` — the local static server
- `screenshots/` — four real renders of the game's own code (title, mid-game, survey, end)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
