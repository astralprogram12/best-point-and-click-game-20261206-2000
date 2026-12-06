[![make.fun · best-point-and-click-game-20261206-2000](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/astralprogram12/best-point-and-click-game-20261206-2000/rank.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/astralprogram12/best-point-and-click-game-20261206-2000/reward.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)

Built for the [make.fun "Make the best point and click game" bounty](https://make.fun/bounty/best-point-and-click-game-20261206-2000).

# Tide-Skiff — a point and click game

A riverside boathouse at dusk. The tide is going out, and Wren the
boatwright has one skiff to launch before the water leaves. Find the
oversized brass key, open the padlocked shed door, and work three
parallel branches — bail the leaking hull, haul the tide-gate open
with the rope, ship the oar — then launch the skiff at dawn.

## How to play

Open `game/index.html` in a desktop browser (served over HTTP, no
network needed — every file the game loads is under `game/`). Click
what glints: the key by the window, the padlocked door, the rope, the
bucket, the oar, the tide-gate wheel, the skiff. Wren walks to what
you click, then the action fires. Arrow keys move her; Enter uses the
nearest hotspot. The goal is stated in frame 1, and Wren's lines
change with what you have already done.

The chain: window reveals the key; the padlock needs the key and
consumes it; the door reveals rope, bucket and oar together; the hull
needs the bucket; the tide-gate needs the rope; the skiff needs the
oar; the launch needs all three branches. The branches open together,
so any order works and nothing soft-locks.

## Files

- `main.ts` — the entrypoint (Node 22): copies `game/` and
  `screenshots/` to `/output` and writes `/output/dossier.json` with
  the vendored make.fun library.
- `game/` — the playable game as static files: `index.html` plus ES
  modules under `game/src/` (one clear job each: config, world,
  render, input, shots, random, main).
- `screenshots/` — four real renders of the game's own code in a
  browser; the first by name is the cover.
- `vendor/makefun-game.ts` — the kit's copy, unchanged.

## Screenshots

The game freezes deterministic states for its screenshots:
`?shot=start` (frame 1, goal line), `?shot=mid` (the cover: door
open, two objects in the inventory strip), `?shot=bail` (the hull
just bailed), `?shot=launch` (the skiff afloat at dawn).
`?selftest=1` runs the scripted nine-step playthrough through the
real click handlers and writes its verdict into the page.
