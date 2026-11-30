/** Headless CLI runner: plays a seeded game and prints the result. */
import { createGame, stepGame, placeBuoy, upgradeBuoyAt, canPlaceBuoy, type GameState } from '../src/core/engine'
import { summarizeResult } from '../src/core/result'
import { dailySeed } from '../src/core/rng'
import { buoyStats, effectiveRange, upgradeCost, type BuoyType } from '../src/core/buoys'
import { pathLength, positionAt } from '../src/core/path'

interface CliArgs {
  seed: string
  waveCount: number
  maxSeconds: number
  dt: number
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = { seed: dailySeed(), waveCount: 10, maxSeconds: 600, dt: 0.1 }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--seed') args.seed = argv[++i]
    else if (a === '--wave-count') args.waveCount = Number(argv[++i])
    else if (a === '--max-seconds') args.maxSeconds = Number(argv[++i])
    else if (a === '--dt') args.dt = Number(argv[++i])
    else if (a === '--help' || a === '-h') {
      console.log('Usage: tsx scripts/cli.ts [--seed <seed>] [--wave-count N] [--max-seconds N] [--dt N]')
      process.exit(0)
    } else {
      console.error(`Unknown argument: ${a}`)
      process.exit(2)
    }
  }
  if (!args.seed) { console.error('--seed requires a value'); process.exit(2) }
  if (!Number.isFinite(args.waveCount) || args.waveCount < 1) { console.error('--wave-count must be >= 1'); process.exit(2) }
  return args
}

/** Score a free cell by how many path cells fall within a cannon's range. */
function coverage(state: GameState, x: number, y: number, type: BuoyType): number {
  const stats = buoyStats(type, 1)
  const range = effectiveRange(stats, 1)
  const pathLen = pathLength(state.map)
  let n = 0
  for (let d = 0; d <= pathLen; d += 0.5) {
    const p = positionAt(state.map, d)
    const dx = p.x - (x + 0.5)
    const dy = p.y - (y + 0.5)
    if (Math.sqrt(dx * dx + dy * dy) <= range) n++
  }
  return n
}

/** Simple deterministic auto-player: place best-coverage buoy, else upgrade cheapest. */
function autoPlay(state: GameState): void {
  // Try to place a buoy.
  let best: { x: number; y: number; type: BuoyType; score: number } | null = null
  const types: BuoyType[] = ['cannon', 'sonar', 'reef']
  for (let y = 0; y < state.map.rows; y++) {
    for (let x = 0; x < state.map.cols; x++) {
      for (const t of types) {
        if (!canPlaceBuoy(state, x, y, t).ok) continue
        const s = coverage(state, x, y, t)
        if (!best || s > best.score) best = { x, y, type: t, score: s }
      }
    }
  }
  if (best && best.score > 0 && state.gold >= buoyStats(best.type, 1).cost) {
    placeBuoy(state, best.type, best.x, best.y)
    // Place more while affordable.
    let guard = 0
    while (guard++ < 5) {
      let b2: { x: number; y: number; type: BuoyType; score: number } | null = null
      for (let y = 0; y < state.map.rows; y++) for (let x = 0; x < state.map.cols; x++) for (const t of ['cannon','sonar','reef'] as BuoyType[]) {
        if (!canPlaceBuoy(state, x, y, t).ok) continue
        const sc = coverage(state, x, y, t)
        if (!b2 || sc > b2.score) b2 = { x, y, type: t, score: sc }
      }
      if (!b2 || b2.score <= 0 || state.gold < buoyStats(b2.type, 1).cost) break
      placeBuoy(state, b2.type, b2.x, b2.y)
    }
    // Also try to upgrade after placing.
    upgradeCheapest(state)
    return
  }
  // No placement possible: try upgrades.
  // Otherwise upgrade the cheapest-to-upgrade buoy.
  upgradeCheapest(state)
}

function upgradeCheapest(state: GameState): void {
  let cheapest: { id: number; cost: number } | null = null
  for (const b of state.buoys) {
    const cost = upgradeCost(b)
    if (cost === null || state.gold < cost) continue
    if (!cheapest || cost < cheapest.cost) cheapest = { id: b.id, cost }
  }
  if (cheapest) upgradeBuoyAt(state, cheapest.id)
}

function main(): void {
  const args = parseArgs(process.argv.slice(2))
  const state = createGame(args.seed, { waveCount: args.waveCount })
  let guard = 0
  while (state.status === 'playing' && state.time < args.maxSeconds && guard++ < 100000) {
    // Auto-play decision every 0.25s.
    if (Math.floor(state.time / 0.25) !== Math.floor((state.time + args.dt) / 0.25)) {
      autoPlay(state)
    }
    stepGame(state, args.dt)
  }
  const result = summarizeResult(state)
  console.log('TideTower CLI result')
  console.log(`  seed:          ${result.seed}`)
  console.log(`  status:        ${result.status}`)
  console.log(`  waves cleared: ${result.wavesCleared}/${result.totalWaves}`)
  console.log(`  enemies:       ${result.kills} killed / ${result.leaks} leaked / ${result.totalEnemies} total`)
  console.log(`  score:         ${result.score}`)
  console.log(`  base health:   ${result.baseHealth}/${result.maxBaseHealth}`)
  console.log(`  time:          ${result.time.toFixed(1)}s`)
  console.log(`  buoys:         ${state.buoys.length}`)
  process.exit(0)
}

main()
