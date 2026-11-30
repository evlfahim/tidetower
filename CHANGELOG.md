# Changelog

## 0.1.0

First release.

- Tide pressure meter: ebb/flood/high/low phases shifting enemy speed, spawn rate, and buoy range each wave
- Upgradeable buoys: cannon (damage), sonar (slow), reef (AoE), 3 tiers each
- Daily seed mode: seeded RNG generates wave layout, enemy mix, and tide curve; shareable seed string
- Wave system with escalating pressure and tide-phase timeline
- Base health, gold economy, and placement rules (path cannot be fully blocked)
- Score and streak tracking with localStorage persistence
- Canvas-based rendering with zero runtime dependencies; headless pure-TypeScript core
- Headless CLI runner (`npm run cli`) with deterministic auto-player
- Result screen with restart-with-same-seed flow
- CI workflow: typecheck, tests, build, CLI smoke run
