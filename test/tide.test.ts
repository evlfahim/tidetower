import { describe, it, expect } from 'vitest'
import {
  generateTideCurve,
  pressureAt,
  phaseAt,
  tideModifiers,
  modifiersAt,
} from '../src/core/tide'

describe('generateTideCurve', () => {
  it('is deterministic for the same seed', () => {
    const a = generateTideCurve('tidetower-2026-11-30', 5)
    const b = generateTideCurve('tidetower-2026-11-30', 5)
    expect(a).toEqual(b)
  })

  it('differs across seeds', () => {
    const a = generateTideCurve('seed-a', 5)
    const b = generateTideCurve('seed-b', 5)
    expect(a.points.map(p => p.pressure)).not.toEqual(b.points.map(p => p.pressure))
  })

  it('produces waveCount+1 points within [0,1]', () => {
    const c = generateTideCurve('seed', 7)
    expect(c.points).toHaveLength(8)
    for (const p of c.points) {
      expect(p.pressure).toBeGreaterThanOrEqual(0)
      expect(p.pressure).toBeLessThanOrEqual(1)
    }
    expect(c.duration).toBe(70)
  })

  it('rejects waveCount < 1', () => {
    expect(() => generateTideCurve('s', 0)).toThrow()
  })
})

describe('pressureAt', () => {
  it('clamps to endpoints and interpolates linearly', () => {
    const c = generateTideCurve('seed', 4, 10)
    expect(pressureAt(c, -5)).toBe(c.points[0].pressure)
    expect(pressureAt(c, 999)).toBe(c.points[c.points.length - 1].pressure)
    const mid = (c.points[0].t + c.points[1].t) / 2
    const expected = (c.points[0].pressure + c.points[1].pressure) / 2
    expect(pressureAt(c, mid)).toBeCloseTo(expected, 10)
  })
})

describe('phaseAt', () => {
  it('returns a valid phase', () => {
    const c = generateTideCurve('seed', 5)
    for (let t = 0; t <= c.duration; t += 1.3) {
      expect(['ebb', 'flood', 'high', 'low']).toContain(phaseAt(c, t))
    }
  })
})

describe('tideModifiers', () => {
  it('scales monotonically with pressure', () => {
    const low = tideModifiers(0)
    const high = tideModifiers(1)
    expect(high.enemySpeed).toBeGreaterThan(low.enemySpeed)
    expect(high.spawnRate).toBeGreaterThan(low.spawnRate)
    expect(high.buoyRange).toBeGreaterThan(low.buoyRange)
  })

  it('clamps out-of-range pressure', () => {
    expect(tideModifiers(-1)).toEqual(tideModifiers(0))
    expect(tideModifiers(2)).toEqual(tideModifiers(1))
  })
})

describe('modifiersAt', () => {
  it('matches tideModifiers(pressureAt(...))', () => {
    const c = generateTideCurve('seed', 5)
    const t = 12.5
    expect(modifiersAt(c, t)).toEqual(tideModifiers(pressureAt(c, t)))
  })
})
