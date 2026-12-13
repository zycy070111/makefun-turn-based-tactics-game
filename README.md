# makefun-turn-based-tactics-game

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/zycy070111/makefun-turn-based-tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/zycy070111/makefun-turn-based-tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Banner of the Ember Vale** — an original turn-based tactics game that plays offline in a desktop browser from static files, with keyboard and mouse. Five named heroes — Mira the Dawnblade, Tovin the Longbow (range 2–3, cannot shoot adjacent foes), Sable the Ember Sage, Pell the Lantern Cleric who heals at range, and Wren the fast, crit-happy Thorn Scout — carry their banner against the Ashen Host across three hand-built 12×9 grid chapters: the Ford of Bells, the Pinewood Ambush, and the Ember Fort, where the crowned Vale Warden waits. Every hero acts once per player phase in any order, then the whole enemy force answers: the AI scores every reachable tile and target by expected damage, kill value, terrain shelter and counterattack risk, finishes the wounded, hunts your cleric, and keeps its ranged units at firing distance.

## How a turn works

- **Move** — click a hero (or Tab / 1–5): blue tiles are movement range, computed by Dijkstra over terrain costs (forest and hills cost 2, rivers and crags are impassable, enemies block, allies can be passed but not landed on). Red tiles are attack range from where the hero stands; green outlines are Pell's heal range.
- **Fight** — click a foe in range to open the forecast card (damage, hit %, crit %, whether it is lethal, and the counterattack you would eat), click again to strike. Defenders counter if you end inside their range, so archers and sages earn their keep. Hits, misses, crits and level-ups float over the board and land in the battle log.
- **Terrain** — pinewood gives +1 DEF and +20 avoid, high hills give +1 ATK and +10 hit, the Ember Fort gives +2 DEF and heals 4 HP a turn, and the old road is the fast way across the map.
- **Campaign** — heroes gain XP for fighting and healing, level up (+3 HP, +1 ATK, sometimes +1 DEF), and keep their levels between chapters; the fallen return at level 1, so veterans are worth protecting. Clearing all three chapters gives a score and an S/A/B/C/D grade; losing every hero ends the campaign. Seeded runs (`?seed=`), original canvas art and synthesized WebAudio cues, no external assets and no network requests.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
# or simply open game/index.html in a desktop browser
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/game, out/screenshots, out/dossier.json
node tools/simulate.mjs                               # headless commander: 8 full campaigns + invariants
```

Controls: mouse selects, moves and attacks; Arrows/WASD move the cursor, Enter/Space confirm, Tab next hero, 1–5 select hero, E end turn, X toggles the purple enemy threat zone (every tile a foe could strike next phase), Esc cancels a forecast or undoes a move not yet acted on, H help, M mute, R restart campaign.

## Code layout

- `game/src/engine.js` — all rules, DOM-free: seeded RNG, terrain and class tables, the three chapter maps, Dijkstra movement, attack/heal ranges, combat forecasts and counterattacks, XP and level-ups, phase flow, the enemy AI, scoring. The same module runs in the browser and the headless tools.
- `game/src/render.js` — every screen drawn to a 1280×720 canvas with plain 2D calls (no images, no gradients): terrain, unit tokens with weapons and HP bars, blue/red/green range highlights, the turn-order strip, unit and forecast cards, battle log, help and end-of-chapter overlays. Returns clickable hit-regions each frame.
- `game/src/presets.js` — deterministic screenshot states (`?shot=battle|forecast|boss|victory`), shared by the browser shell and the screenshot tools.
- `game/src/audio.js` — synthesized WebAudio cues for select, move, strike, heal, level-up, phases and fanfares.
- `game/src/main.js` — canvas sizing, mouse + keyboard input, enemy-phase timing, `?seed=`/`?shot=` handling.
- `tools/simulate.mjs` — a heuristic commander plays eight full campaigns through the real engine and asserts termination, no stacked units, HP in bounds, nobody standing on impassable terrain, and that the game is winnable.
- `tools/record-shots.mjs` + `tools/rasterize-shots.py` — screenshot pipeline (below).

## Screenshots

No browser was available in the build environment, so `screenshots/` are real renders of the game's own `render()` code: `tools/record-shots.mjs` records its draw calls for the four pinned `?shot=` preset states (built through the real engine), and `tools/rasterize-shots.py` rasterizes those commands with PIL. The identical states open in a browser at `game/index.html?shot=battle`, `?shot=forecast`, `?shot=boss` and `?shot=victory`.
