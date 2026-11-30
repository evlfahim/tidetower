/** Headless game engine: spawn, move, collide, damage, base health, gold economy. */

import { generateWaves, type WavePlan, type EnemyType } from './waves'
import { generateTideCurve, modifiersAt, type TideCurve } from './tide'
import { createBuoy, fireBuoy, buoyStats, distanceTo, upgradeBuoy, upgradeCost, sellValue, type Buoy, type BuoyType } from './buoys'
import { defaultMap, pathLength, positionAt, type GameMap } from './path'

export interface Enemy {
  id: number
  type: EnemyType
  hp: number
  maxHp: number
  /** Base speed in path-units per second. */
  speed: number
  reward: number
  /** Distance along path in cells. */
  distance: number
  slowUntil: number
  slowFactor: number
  alive: boolean
}

export type GameStatus = 'playing' | 'won' | 'lost'

export interface GameState {
  seed: string
  time: number
  gold: number
  baseHealth: number
  maxBaseHealth: number
  map: GameMap
  plan: WavePlan
  tide: TideCurve
  enemies: Enemy[]
  buoys: Buoy[]
  spawnedCount: number
  kills: number
  leaks: number
  score: number
  status: GameStatus
  nextEnemyId: number
  nextBuoyId: number
  spawnedKeys: Set<string>
}

export interface GameOptions {
  waveCount?: number
  secondsPerWave?: number
  startGold?: number
  maxBaseHealth?: number
  map?: GameMap
}

export function createGame(seed: string, opts: GameOptions = {}): GameState {
  const waveCount = opts.waveCount ?? 10
  const secondsPerWave = opts.secondsPerWave ?? 10
  const map = opts.map ?? defaultMap()
  return {
    seed,
    time: 0,
    gold: opts.startGold ?? 120,
    baseHealth: opts.maxBaseHealth ?? 20,
    maxBaseHealth: opts.maxBaseHealth ?? 20,
    map,
    plan: generateWaves(seed, waveCount, secondsPerWave),
    tide: generateTideCurve(seed, waveCount, secondsPerWave),
    enemies: [],
    buoys: [],
    spawnedCount: 0,
    kills: 0,
    leaks: 0,
    score: 0,
    status: 'playing',
    nextEnemyId: 1,
    nextBuoyId: 1,
    spawnedKeys: new Set(),
  }
}

/** Add a buoy if affordable and the cell is free (not on path, not occupied). */
export function addBuoy(state: GameState, type: BuoyType, x: number, y: number): Buoy | null {
  if (state.status !== 'playing') return null
  const stats = buoyStats(type, 1)
  if (state.gold < stats.cost) return null
  if (state.map.path.some((p) => p.x === x && p.y === y)) return null
  if (state.buoys.some((b) => b.x === x && b.y === y)) return null
  if (x < 0 || y < 0 || x >= state.map.cols || y >= state.map.rows) return null
  const buoy = createBuoy(state.nextBuoyId++, type, x, y)
  state.gold -= stats.cost
  state.buoys.push(buoy)
  return buoy
}

/** Advance the game by dt seconds. */
export function stepGame(state: GameState, dt: number): GameState {
  if (state.status !== 'playing') return state
  state.time += dt

  // Spawn due enemies (tide spawnRate scales the schedule).
  const mods = modifiersAt(state.tide, state.time)
  const rate = Math.max(0.1, mods.spawnRate)
  for (let wi = 0; wi < state.plan.waves.length; wi++) {
    const wave = state.plan.waves[wi]
    for (let ei = 0; ei < wave.enemies.length; ei++) {
      const s = wave.enemies[ei]
      const key = `${wi}:${ei}`
      if (state.spawnedKeys.has(key)) continue
      if (s.time / rate <= state.time) {
        state.spawnedKeys.add(key)
        state.enemies.push({
          id: state.nextEnemyId++,
          type: s.type,
          hp: s.hp,
          maxHp: s.hp,
          speed: s.speed,
          reward: s.reward,
          distance: 0,
          slowUntil: 0,
          slowFactor: 1,
          alive: true,
        })
        state.spawnedCount++
      }
    }
  }

  // Move enemies.
  const pathLen = pathLength(state.map)
  const speedMult = mods.enemySpeed
  for (const e of state.enemies) {
    if (!e.alive) continue
    const slow = state.time < e.slowUntil ? e.slowFactor : 1
    e.distance += e.speed * speedMult * slow * dt
    if (e.distance >= pathLen) {
      e.alive = false
      state.leaks++
      state.baseHealth -= e.type === 'leviathan' ? 3 : 1
    }
  }

  // Buoys fire.
  for (let i = 0; i < state.buoys.length; i++) {
    const buoy = state.buoys[i]
    const fired = fireBuoy(buoy, state.time, mods.buoyRange)
    if (!fired) continue
    state.buoys[i] = fired.buoy
    const shot = fired.shot
    // Target: furthest-along enemy within range.
    let target: Enemy | null = null
    for (const e of state.enemies) {
      if (!e.alive) continue
      const pos = positionAt(state.map, e.distance)
      if (distanceTo(buoy, pos.x, pos.y) <= shot.range) {
        if (!target || e.distance > target.distance) target = e
      }
    }
    if (!target) continue
    const targetPos = positionAt(state.map, target.distance)
    if (shot.effect === 'aoe') {
      const radius = (shot.aoeRadius ?? 0) + 0.5
      for (const e of state.enemies) {
        if (!e.alive) continue
        const pos = positionAt(state.map, e.distance)
        if (Math.sqrt((pos.x - targetPos.x) ** 2 + (pos.y - targetPos.y) ** 2) <= radius) {
          applyDamage(state, e, shot.damage)
        }
      }
    } else {
      applyDamage(state, target, shot.damage)
      if (shot.effect === 'slow' && target.alive && shot.slowFactor !== undefined) {
        target.slowUntil = state.time + 1.5
        target.slowFactor = shot.slowFactor
      }
    }
    state.buoys[i].totalDamage += shot.damage
  }

  // Remove dead/leaked enemies.
  state.enemies = state.enemies.filter((e) => e.alive)

  // End conditions.
  if (state.baseHealth <= 0) {
    state.baseHealth = 0
    state.status = 'lost'
  } else if (state.spawnedCount >= state.plan.totalEnemies && state.enemies.length === 0) {
    state.status = 'won'
  }
  return state
}

function applyDamage(state: GameState, enemy: Enemy, damage: number): void {
  if (!enemy.alive) return
  enemy.hp -= damage
  if (enemy.hp <= 0) {
    enemy.alive = false
    state.kills++
    state.gold += enemy.reward
    state.score += enemy.reward * 10
  }
}

/** Play the game to completion (or until maxSeconds). Returns final state. */
export function playToEnd(state: GameState, maxSeconds = 600, dt = 0.1): GameState {
  let guard = 0
  while (state.status === 'playing' && state.time < maxSeconds && guard++ < 100000) {
    stepGame(state, dt)
  }
  return state
}

export type PlacementError =
  | 'not-playing'
  | 'out-of-bounds'
  | 'on-path'
  | 'occupied'
  | 'insufficient-gold'

export interface PlacementCheck {
  ok: boolean
  reason?: PlacementError
}

/** Check whether a buoy can be placed at (x, y). */
export function canPlaceBuoy(state: GameState, x: number, y: number, type: BuoyType = 'cannon'): PlacementCheck {
  if (state.status !== 'playing') return { ok: false, reason: 'not-playing' }
  if (x < 0 || y < 0 || x >= state.map.cols || y >= state.map.rows) return { ok: false, reason: 'out-of-bounds' }
  if (state.map.path.some((p) => p.x === x && p.y === y)) return { ok: false, reason: 'on-path' }
  if (state.buoys.some((b) => b.x === x && b.y === y)) return { ok: false, reason: 'occupied' }
  const stats = buoyStats(type, 1)
  if (state.gold < stats.cost) return { ok: false, reason: 'insufficient-gold' }
  // Path must remain fully traversable: every path cell must be free of buoys.
  if (pathBlocked(state)) return { ok: false, reason: 'on-path' }
  return { ok: true }
}

/** True if any path cell is occupied by a buoy (path fully blocked). */
export function pathBlocked(state: GameState): boolean {
  return state.buoys.some((b) => state.map.path.some((p) => p.x === b.x && p.y === b.y))
}

/** Place a buoy if valid; returns the buoy or null. */
export function placeBuoy(state: GameState, type: BuoyType, x: number, y: number): Buoy | null {
  const check = canPlaceBuoy(state, x, y, type)
  if (!check.ok) return null
  return addBuoy(state, type, x, y)
}

/** Upgrade a buoy in place. Returns the upgraded buoy or null. */
export function upgradeBuoyAt(state: GameState, buoyId: number): Buoy | null {
  if (state.status !== 'playing') return null
  const idx = state.buoys.findIndex((b) => b.id === buoyId)
  if (idx === -1) return null
  const buoy = state.buoys[idx]
  const cost = upgradeCost(buoy)
  if (cost === null) return null
  if (state.gold < cost) return null
  const upgraded = upgradeBuoy(buoy)
  if (!upgraded) return null
  state.gold -= cost
  state.buoys[idx] = upgraded
  return upgraded
}

/** Sell a buoy; returns gold refund or null. */
export function sellBuoy(state: GameState, buoyId: number): number | null {
  if (state.status !== 'playing') return null
  const idx = state.buoys.findIndex((b) => b.id === buoyId)
  if (idx === -1) return null
  const buoy = state.buoys[idx]
  const refund = sellValue(buoy)
  state.gold += refund
  state.buoys.splice(idx, 1)
  return refund
}
