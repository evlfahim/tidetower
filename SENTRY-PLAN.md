# TideTower

> A browser tower defense where tide pressure and upgradeable buoys shape the waves, with a daily seed that makes every run a fresh, shareable puzzle.

Task: TideTower: browser tower defense where tide pressure and upgradeable buoys shape the waves; better than generic TD by adding water pressure and daily seeds #game #web _(idea from Jarvis)_

## Why it is better than what exists
- oldj/html5-tower-defense (no water pressure, no daily seed, no upgrade depth)
- techwithtim/Tower-Defense-Game (pygame-only, no modular core, no daily challenge)
- Brackeys/Tower-Defense-Tutorial (Unity-centric, no daily seed or pressure mechanic)
- DrFlower/TowerDefense-GameFramework-Demo (heavy framework, no water/tide theme)
- Anuken/Mindustry (large RTS, not a focused daily-seed browser TD)

## Features
- Tide pressure meter: rising/falling tide shifts enemy speed, spawn rate, and buoy range each wave
- Upgradeable buoys: 3 buoy types (cannon, sonar, reef) with 3 upgrade tiers each
- Daily seed mode: seeded RNG generates the wave layout, enemy mix, and tide curve; shareable seed string
- Wave system with escalating pressure and a tide-phase timeline (ebb/flood/high/low)
- Base health, gold economy, and buoy placement rules (cannot fully block the path)
- Score and streak tracking with localStorage persistence
- Canvas-based rendering with zero runtime dependencies, plus a headless core for testing
- Plugin-ready core: pure TypeScript engine with no DOM/canvas dependencies

## Stack
TypeScript + Vite + Vitest (plain web, no paid services; core engine is dependency-free)

## Becoming a plugin
Core logic lives in src/core (pure TS, no DOM); the browser UI in src/ui is a thin shell. Wrap the core as a plugin by importing tidetower-core and driving it with a host-provided canvas/input loop, or expose it as an npm package / Web Component.

## Steps
- [x] 1. Set up Vite + TypeScript + Vitest project; add npm scripts for dev, build, test
- [x] 2. Implement seeded RNG (mulberry32) and daily-seed generator from date string; unit test determinism
- [x] 3. Implement tide pressure model (ebb/flood/high/low phases, pressure curve from seed); unit test
- [x] 4. Implement wave/enemy generation from seed (types, HP, speed, spawn schedule); unit test
- [ ] 5. Implement buoy types, upgrade tiers, and firing/range logic; unit test
- [ ] 6. Implement game loop: spawn, move, collide, damage, base health, gold economy; unit test headless
- [ ] 7. Implement placement rules (path not fully blocked) and upgrade/sell actions; unit test
- [ ] 8. Build canvas UI shell: grid, path, buoys, enemies, tide meter, HUD; wire to core
- [ ] 9. Add daily-seed mode UI: seed display, share button, streak tracking in localStorage
- [ ] 10. Add score/result screen and restart-with-same-seed flow
- [ ] 11. Add headless CLI runner (node) that plays a seeded game and prints result; wire into CI
- [ ] 12. Write README: how to run locally, how to run tests, how to turn the core into a plugin
