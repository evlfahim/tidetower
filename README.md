# TideTower

A browser tower defense where **tide pressure** and **upgradeable buoys** shape the waves — with a **daily seed** that makes every run a fresh, shareable puzzle.

![TideTower desktop](docs/screenshots/desktop.png)

![TideTower mobile](docs/screenshots/mobile.png)

## Why TideTower?

Most tower defenses treat the battlefield as static. TideTower adds a living ocean: the tide rises and falls through ebb/flood/high/low phases, shifting enemy speed, spawn rate, and buoy range every wave — and a daily seed makes every run a unique, shareable puzzle.

| | TideTower | oldj/html5-tower-defense | techwithtim/Tower-Defense-Game | Brackeys/Tower-Defense-Tutorial | DrFlower/TowerDefense-GameFramework-Demo | Anuken/Mindustry |
|---|---|---|---|---|---|---|
| Water/tide pressure | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Daily seed mode | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Upgradeable buoys (3 types × 3 tiers) | ✅ | partial | ❌ | ❌ | partial | partial |
| Browser / web | ✅ | ✅ | ❌ (pygame) | ❌ (Unity) | ❌ (framework) | ✅ |
| Modular, dependency-free core | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |

## Features

- **Tide pressure meter** — rising/falling tide shifts enemy speed, spawn rate, and buoy range each wave
- **Upgradeable buoys** — cannon (damage), sonar (slow), reef (AoE), each with 3 upgrade tiers
- **Daily seed mode** — seeded RNG generates wave layout, enemy mix, and tide curve; share the seed string to replay the same run
- **Wave system** — escalating pressure with an ebb/flood/high/low tide-phase timeline
- **Base health, gold economy, placement rules** — cannot fully block the path
- **Score and streak tracking** — persisted in localStorage
- **Canvas rendering, zero runtime dependencies** — plus a headless, dependency-free core for testing
- **Plugin-ready core** — pure TypeScript engine with no DOM/canvas dependencies

## Install and run

```bash
npm install
npm run dev        # start the Vite dev server
npm run build      # typecheck + production build into dist/
npm run preview    # preview the production build
```

Open the printed local URL in a browser. The game boots with today's daily seed (`YYYY-MM-DD`).

## Tests

```bash
npm test           # vitest run (unit + headless engine tests)
npm run typecheck  # tsc --noEmit
```

## Headless CLI

Play a seeded game from the terminal with a deterministic auto-player:

```bash
npm run cli                                  # daily seed
npm run cli -- --seed 2026-11-30             # specific seed
npm run cli -- --seed my-seed --wave-count 5 --max-seconds 300
```

Prints status, waves cleared, kills/leaks, score, base health, time, and buoy count.

## Project layout

```
src/core/      Pure TypeScript engine — no DOM/canvas dependencies
  rng.ts       mulberry32 seeded RNG + daily seed helpers
  tide.ts      Tide curve (ebb/flood/high/low) and pressure modifiers
  waves.ts     Seeded wave/enemy generation
  buoys.ts     Buoy types, tiers, firing/range logic
  path.ts      Grid/path model
  engine.ts    Game loop: spawn, move, collide, damage, economy, placement rules
  daily.ts     Streak tracking (injected storage) + share text
  result.ts    Result summary
src/ui/        Canvas UI shell (thin, wired to core)
src/main.ts    Browser entry point
scripts/cli.ts Headless CLI runner
test/          Vitest unit tests
```

## Becoming a plugin

The core in `src/core` is dependency-free pure TypeScript — no DOM, no canvas, no browser globals. To reuse it as a plugin:

1. **Import the core** in your host app (or publish `src/core` as an npm package, e.g. `tidetower-core`):

   ```ts
   import { createGame, stepGame, placeBuoy, upgradeBuoyAt, sellBuoy, canPlaceBuoy } from 'tidetower-core'
   import { summarizeResult } from 'tidetower-core'
   import { dailySeed } from 'tidetower-core'
   ```

2. **Drive it with your own loop** — the host owns the clock and rendering:

   ```ts
   const state = createGame(dailySeed())
   // each frame:
   stepGame(state, dt)
   // render state.enemies / state.buoys / state.tide / state.gold ...
   ```

3. **Host-provided canvas/input**: draw `state.map`, `state.buoys`, `state.enemies`, and the tide meter yourself; translate pointer events into `placeBuoy(state, type, x, y)` / `upgradeBuoyAt(state, id)` / `sellBuoy(state, id)` calls, validating with `canPlaceBuoy(state, x, y, type)`.

4. **Storage**: `daily.ts` takes an injected `StreakStorage` (`{ getItem, setItem }`), so the host can plug in localStorage, IndexedDB, or in-memory storage.

5. **Web Component option**: wrap the canvas shell in a custom element (`<tidetower-game seed="2026-11-30">`) that creates a canvas, runs the loop, and forwards events — the core stays unchanged.

## CI

`.github/workflows/ci.yml` runs `npm ci`, typecheck, tests, build, and a CLI smoke run on every push/PR.
