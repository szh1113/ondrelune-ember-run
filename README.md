# ondrelune-ember-run

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/szh1113/ondrelune-ember-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/szh1113/ondrelune-ember-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**Ondrelune — The Ember Run.** A dusk mail flight over salt terraces and a river
delta. You fly a brass-and-canvas post plane, thread the glowing ember rings strung
over the Ondrelune flats, then bring her home to the lamp-lit strip before the light
goes. Three routes (8, 11 and 14 rings) with rising crosswind, a chase view and a
lit-gauge cockpit, stall and flap handling, landing judged on sink rate and
centreline, a north-up moving map, and fully synthesized engine, wind and chime
sound. No libraries and no network requests: one hand-written software 3D renderer
on a canvas, deterministic procedural terrain (mesas, terraced salt pans, a winding
river, patchwork fields), and original names, art and audio throughout.

## Controls

- Mouse steers (bank and climb), arrow keys or A/D also steer, Q/E rudder
- W/S throttle, F flaps, B brake, C camera (chase / cockpit), T mouse steering
- P pause, R restart the route, M sound on/off
- On the route board press 1, 2 or 3 (or click a card)

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or serve the `game/` folder with any static file server and open `index.html`.
`main.ts` (Node 22) copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
