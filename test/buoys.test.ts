import { describe, it, expect } from 'vitest'
import {
  BUOY_BASES, MAX_TIER, TIER_MULTIPLIER,
  buoyStats, createBuoy, upgradeCost, upgradeBuoy, sellValue,
  effectiveRange, canFire, fireBuoy, distanceTo,
} from '../src/core/buoys'

describe('buoyStats', () => {
  it('returns tier-1 stats for each type', () => {
    for (const type of ['cannon', 'sonar', 'reef'] as const) {
      const s = buoyStats(type, 1)
      expect(s.tier).toBe(1)
      expect(s.damage).toBe(BUOY_BASES[type].damage)
      expect(s.range).toBeCloseTo(BUOY_BASES[type].range)
      expect(s.fireRate).toBeCloseTo(BUOY_BASES[type].fireRate)
    }
  })

  it('scales damage with tier', () => {
    const s1 = buoyStats('cannon', 1)
    const s2 = buoyStats('cannon', 2)
    const s3 = buoyStats('cannon', 3)
    expect(s2.damage).toBeGreaterThan(s1.damage)
    expect(s3.damage).toBeGreaterThan(s2.damage)
    expect(s3.damage).toBe(Math.round(BUOY_BASES.cannon.damage * TIER_MULTIPLIER[2]))
  })

  it('increases range and fire rate with tier', () => {
    const s1 = buoyStats('sonar', 1)
    const s3 = buoyStats('sonar', 3)
    expect(s3.range).toBeGreaterThan(s1.range)
    expect(s3.fireRate).toBeGreaterThan(s1.fireRate)
  })

  it('rejects invalid tiers', () => {
    expect(() => buoyStats('cannon', 0)).toThrow()
    expect(() => buoyStats('cannon', MAX_TIER + 1)).toThrow()
  })

  it('sonar slow factor improves with tier', () => {
    const s1 = buoyStats('sonar', 1)
    const s3 = buoyStats('sonar', 3)
    expect(s3.slowFactor!).toBeLessThan(s1.slowFactor!)
  })

  it('reef aoe radius grows with tier', () => {
    const s1 = buoyStats('reef', 1)
    const s3 = buoyStats('reef', 3)
    expect(s3.aoeRadius!).toBeGreaterThan(s1.aoeRadius!)
  })
})

describe('createBuoy / upgrade / sell', () => {
  it('creates a tier-1 buoy with invested cost', () => {
    const b = createBuoy(1, 'cannon', 2, 3)
    expect(b.tier).toBe(1)
    expect(b.invested).toBe(BUOY_BASES.cannon.cost)
    expect(b.totalShots).toBe(0)
  })

  it('upgrade cost is null at max tier', () => {
    let b = createBuoy(1, 'reef', 0, 0)
    b = upgradeBuoy(b)!
    b = upgradeBuoy(b)!
    expect(b.tier).toBe(3)
    expect(upgradeCost(b)).toBeNull()
    expect(upgradeBuoy(b)).toBeNull()
  })

  it('upgrade increases invested by cost', () => {
    const b = createBuoy(1, 'sonar', 0, 0)
    const cost = upgradeCost(b)!
    const up = upgradeBuoy(b)!
    expect(up.tier).toBe(2)
    expect(up.invested).toBe(b.invested + cost)
  })

  it('sell value is 50% of invested', () => {
    const b = createBuoy(1, 'cannon', 0, 0)
    expect(sellValue(b)).toBe(Math.round(b.invested * 0.5))
  })
})

describe('firing', () => {
  it('fires when cooldown elapsed and sets next cooldown', () => {
    const b = createBuoy(1, 'cannon', 0, 0)
    const res = fireBuoy(b, 0)
    expect(res).not.toBeNull()
    expect(res!.buoy.cooldownUntil).toBeGreaterThan(0)
    expect(res!.buoy.totalShots).toBe(1)
    expect(res!.shot.damage).toBe(buoyStats('cannon', 1).damage)
  })

  it('does not fire during cooldown', () => {
    const b = createBuoy(1, 'cannon', 0, 0)
    const r1 = fireBuoy(b, 0)!
    expect(fireBuoy(r1.buoy, 0.1)).toBeNull()
    expect(canFire(r1.buoy, 0.1)).toBe(false)
  })

  it('applies tide range multiplier to shot range', () => {
    const b = createBuoy(1, 'cannon', 0, 0)
    const res = fireBuoy(b, 0, 1.3)!
    const stats = buoyStats('cannon', 1)
    expect(res.shot.range).toBeCloseTo(stats.range * 1.3)
  })

  it('effectiveRange scales with multiplier', () => {
    const s = buoyStats('reef', 2)
    expect(effectiveRange(s, 2)).toBeCloseTo(s.range * 2)
  })
})

describe('distanceTo', () => {
  it('computes euclidean distance', () => {
    expect(distanceTo({ x: 0, y: 0 }, 3, 4)).toBe(5)
  })
})
