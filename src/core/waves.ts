/** Wave/enemy generation from a seed: types, HP, speed, spawn schedule. */

import { rngFromSeed, randInt } from './rng'

export type EnemyType = 'drifter' | 'gull' | 'crab' | 'leviathan'

export interface EnemySpec {
  type: EnemyType
  /** Base HP (before wave scaling). */
  hp: number
  /** Base speed in path-units per second. */
  speed: number
  /** Gold reward on kill. */
  reward: number
}

export interface EnemySpawn {
  type: EnemyType
  /** Spawn time in seconds from game start. */
  time: number
  hp: number
  speed: number
  reward: number
}

export interface Wave {
  index: number
  /** Start time in seconds from game start. */
  startTime: number
  enemies: EnemySpawn[]
}

export interface WavePlan {
  seed: string
  waves: Wave[]
  totalEnemies: number
  duration: number
}

export const ENEMY_SPECS: Record<EnemyType, EnemySpec> = {
  drifter: { type: 'drifter', hp: 30, speed: 1.0, reward: 6 },
  gull: { type: 'gull', hp: 18, speed: 1.6, reward: 5 },
  crab: { type: 'crab', hp: 55, speed: 0.7, reward: 9 },
  leviathan: { type: 'leviathan', hp: 140, speed: 0.5, reward: 22 },
}

/**
 * Generate the full wave plan for a seed.
 * @param seed game seed string
 * @param waveCount number of waves
 * @param secondsPerWave timeline seconds per wave (spawn schedule spans this)
 */
export function generateWaves(seed: string, waveCount: number, secondsPerWave = 10): WavePlan {
  if (waveCount < 1) throw new Error('waveCount must be >= 1')
  const rng = rngFromSeed(`${seed}:waves`)
  const waves: Wave[] = []
  let totalEnemies = 0

  for (let w = 0; w < waveCount; w++) {
    const startTime = w * secondsPerWave
    // Wave size grows with index; boss-ish wave every 5th.
    const isBoss = (w + 1) % 5 === 0
    const count = isBoss ? 3 + Math.floor(w / 2) : 4 + Math.floor(w * 1.5) + randInt(rng, 0, 2)
    // HP scaling: ~18% per wave
    const hpScale = 1 + w * 0.18
    const speedScale = 1 + w * 0.03

    const enemies: EnemySpawn[] = []
    for (let i = 0; i < count; i++) {
      // Boss waves lean toward heavy types.
      let type: EnemyType
      if (isBoss && i === count - 1) {
        type = 'leviathan'
      } else {
        const r = rng()
        if (w < 2) type = r < 0.6 ? 'drifter' : r < 0.85 ? 'gull' : 'crab'
        else if (w < 5) type = r < 0.35 ? 'drifter' : r < 0.6 ? 'gull' : r < 0.85 ? 'crab' : 'leviathan'
        else type = r < 0.25 ? 'drifter' : r < 0.45 ? 'gull' : r < 0.75 ? 'crab' : 'leviathan'
      }
      const spec = ENEMY_SPECS[type]
      const jitter = 0.9 + rng() * 0.2
      const hp = Math.round(spec.hp * hpScale * jitter)
      const speed = spec.speed * speedScale * (0.9 + rng() * 0.2)
      const reward = Math.round(spec.reward * (1 + w * 0.1))
      // Spread spawns across the wave window, with slight jitter.
      const frac = count === 1 ? 0.5 : i / (count - 1)
      const time = startTime + 0.5 + frac * (secondsPerWave - 1.5) + rng() * 0.3
      enemies.push({ type, time, hp, speed, reward })
    }
    // Boss wave: final enemy is a leviathan with a HP bonus.
    if (isBoss) {
      const boss = enemies[enemies.length - 1]
      boss.hp = Math.round(boss.hp * 1.6)
      boss.reward = Math.round(boss.reward * 1.5)
    }
    enemies.sort((a, b) => a.time - b.time)
    waves.push({ index: w, startTime, enemies })
    totalEnemies += enemies.length
  }

  return { seed, waves, totalEnemies, duration: waveCount * secondsPerWave }
}

/** Spawns due in the interval (since, t] (for the game loop). */
export function spawnsDueAt(plan: WavePlan, t: number, since = 0): EnemySpawn[] {
  const out: EnemySpawn[] = []
  for (const wave of plan.waves) {
    for (const e of wave.enemies) {
      if (e.time > since && e.time <= t) out.push(e)
    }
  }
  return out
}
