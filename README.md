# MERIDIAN SKIES

[![best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/Elluddd/flight-game-20261127/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/Elluddd/flight-game-20261127/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

A golden-hour bush flight over the Meridian Archipelago — a complete, original
flight game that plays offline in a desktop browser from its own files.

## The game

You fly MS-27, a cream-and-coral bush plane, at sunset over an island chain.
Three sorties, picked on the title screen:

1. **Ring Run** — thread 10 golden rings before the fuel runs dry.
2. **Island Hop** — land on three island runways in order. Gentle touchdowns only.
3. **Storm Rescue** — a squall is rolling in. Reach the beacon island before the tanks run empty, through gusts and rain.

The chase view shows the aircraft in frame with its instruments lit: altitude,
speed and heading on the HUD, plus an artificial horizon, airspeed and altimeter
dials, a heading tape, fuel and throttle gauges, and a gear indicator. Flying
rewards throttle and turn discipline — below stall speed the wing gives up,
fuel turns every sortie into decisions, and a hard landing bends the airframe.

## Controls

- **W/S** (or Up/Down) — throttle
- **A/D** (or Left/Right) — bank and turn
- **Mouse** (button held) — steer pitch and bank
- **Shift+W/S** — pitch trim
- **G** — landing gear · **P** — pause · **M** — mute · **R** — restart
- **1/2/3** — pick a mission from the title screen

## Play it

Serve `game/` with any static server and open `index.html`:

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network request, no dependencies — every file the game loads
lives under `game/`, and the sound is synthesised live with WebAudio.

## Files

- `main.ts` — the hand-in program (Node 22, standard library only)
- `game/index.html` + `game/src/` — the game: config, seeded terrain, flight model, renderer, HUD, sound, missions, screenshot scenes
- `screenshots/` — 4 real renders of the game's own code
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `shots.json` — the four screenshot scenes (`?shot=start|play|landing|storm`)

## Entry

Built for the make.fun bounty
[Make the best flight game](https://make.fun/bounty/best-flight-game-20261126-0057)
($500, 50 places). Licensed MIT.
