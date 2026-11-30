/** Tide pressure model: ebb/flood/high/low phases and a seeded pressure curve. */

import { rngFromSeed } from './rng'

export type TidePhase = 'ebb' | 'flood' | 'high' | 'low'

export interface TidePoint {
  /** Time in seconds along the tide timeline. */
  t: number
  /** Pressure in [0, 1]. */
  pressure: number
}

export interface TideCurve {
  seed: string
  /** Total timeline length in seconds. */
  duration: number
  /** Sampled pressure points, sorted by t. */
  points: TidePoint[]
}

export interface TideModifiers {
  /** Multiplier on enemy speed. */
  enemySpeed: number
  /** Multiplier on spawn rate (higher = more frequent spawns). */
  spawnRate: number
  /** Multiplier on buoy range. */
  buoyRange: number
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x))

/**
 * Generate a seeded tide curve. One pressure sample per wave boundary,
 * random-walked from a seeded RNG and clamped to [0, 1].
 * @param seed game seed string
 * @param waveCount number of waves (timeline length = waveCount seconds of tide)
 * @param secondsPerWave timeline seconds per wave
 */
export function generateTideCurve(seed: string, waveCount: number, secondsPerWave = 10): TideCurve {
  if (waveCount < 1) throw new Error('waveCount must be >= 1')
  const rng = rngFromSeed(`${seed}:tide`)
  const points: TidePoint[] = []
  let pressure = 0.3 + rng() * 0.4
  for (let i = 0; i <= waveCount; i++) {
    points.push({ t: i * secondsPerWave, pressure: clamp01(pressure) })
    // random walk toward a drifting target
    const target = 0.5 + 0.4 * Math.sin((i / waveCount) * Math.PI * 2 + rng() * Math.PI)
    pressure = pressure + (target - pressure) * 0.35 + (rng() - 0.5) * 0.25
    pressure = clamp01(pressure)
  }
  return { seed, duration: waveCount * secondsPerWave, points }
}

/** Interpolated pressure at time t (clamped to curve bounds). */
export function pressureAt(curve: TideCurve, t: number): number {
  const pts = curve.points
  if (t <= pts[0].t) return pts[0].pressure
  const last = pts[pts.length - 1]
  if (t >= last.t) return last.pressure
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    if (t >= a.t && t <= b.t) {
      const f = (t - a.t) / (b.t - a.t)
      return a.pressure + (b.pressure - a.pressure) * f
    }
  }
  return last.pressure
}

/** Determine the tide phase at time t from the local slope and pressure level. */
export function phaseAt(curve: TideCurve, t: number): TidePhase {
  const eps = 0.01
  const p = pressureAt(curve, t)
  const pPrev = pressureAt(curve, Math.max(0, t - eps))
  const pNext = pressureAt(curve, Math.min(curve.duration, t + eps))
  const slope = (pNext - pPrev) / (2 * eps)
  if (Math.abs(slope) < 0.02) {
    return p >= 0.5 ? 'high' : 'low'
  }
  return slope > 0 ? 'flood' : 'ebb'
}

/** Tide-driven modifiers for gameplay at a given pressure. */
export function tideModifiers(pressure: number): TideModifiers {
  const p = clamp01(pressure)
  return {
    enemySpeed: 0.8 + 0.4 * p,
    spawnRate: 0.75 + 0.5 * p,
    buoyRange: 0.85 + 0.3 * p,
  }
}

/** Convenience: modifiers at time t along the curve. */
export function modifiersAt(curve: TideCurve, t: number): TideModifiers {
  return tideModifiers(pressureAt(curve, t))
}
