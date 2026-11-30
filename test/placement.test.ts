import { describe, it, expect } from 'vitest'
import { createGame, addBuoy, canPlaceBuoy, placeBuoy, upgradeBuoyAt, sellBuoy, pathBlocked } from '../src/core/engine'
import { defaultMap } from '../src/core/path'
import { buoyStats } from '../src/core/buoys'

describe('placement rules', () => {
  it('rejects out-of-bounds cells', () => {
    const g = createGame('tidetower-2026-11-30')
    expect(canPlaceBuoy(g, -1, 0).reason).toBe('out-of-bounds')
    expect(canPlaceBuoy(g, 0, 99).reason).toBe('out-of-bounds')
  })

  it('rejects path cells', () => {
    const g = createGame('tidetower-2026-11-30')
    const p = defaultMap().path[0]
    expect(canPlaceBuoy(g, p.x, p.y).reason).toBe('on-path')
  })

  it('rejects occupied cells', () => {
    const g = createGame('tidetower-2026-11-30')
    addBuoy(g, 'cannon', 1, 0)
    expect(canPlaceBuoy(g, 1, 0).reason).toBe('occupied')
  })

  it('rejects when gold is insufficient', () => {
    const g = createGame('tidetower-2026-11-30', { startGold: 10 })
    expect(canPlaceBuoy(g, 1, 0, 'cannon').reason).toBe('insufficient-gold')
  })

  it('placeBuoy places and deducts gold', () => {
    const g = createGame('tidetower-2026-11-30')
    const b = placeBuoy(g, 'cannon', 1, 0)
    expect(b).not.toBeNull()
    expect(g.gold).toBe(120 - buoyStats('cannon', 1).cost)
  })

  it('pathBlocked is false when buoys are off-path', () => {
    const g = createGame('tidetower-2026-11-30')
    addBuoy(g, 'cannon', 1, 0)
    expect(pathBlocked(g)).toBe(false)
  })
})

describe('upgrade/sell', () => {
  it('upgrades a buoy and deducts cost', () => {
    const g = createGame('tidetower-2026-11-30')
    const b = addBuoy(g, 'cannon', 1, 0)!
    const goldBefore = g.gold
    const up = upgradeBuoyAt(g, b.id)
    expect(up).not.toBeNull()
    expect(up!.tier).toBe(2)
    expect(g.gold).toBe(goldBefore - 45)
  })

  it('refuses upgrade at max tier', () => {
    const g = createGame('tidetower-2026-11-30', { startGold: 1000 })
    const b = addBuoy(g, 'cannon', 1, 0)!
    upgradeBuoyAt(g, b.id)
    upgradeBuoyAt(g, b.id)
    expect(upgradeBuoyAt(g, b.id)).toBeNull()
  })

  it('refuses upgrade with insufficient gold', () => {
    const g = createGame('tidetower-2026-11-30', { startGold: 60 })
    const b = addBuoy(g, 'cannon', 1, 0)!
    expect(upgradeBuoyAt(g, b.id)).toBeNull()
  })

  it('sells a buoy and refunds 50% of invested', () => {
    const g = createGame('tidetower-2026-11-30')
    const b = addBuoy(g, 'cannon', 1, 0)!
    const goldBefore = g.gold
    const refund = sellBuoy(g, b.id)
    expect(refund).toBe(25)
    expect(g.gold).toBe(goldBefore + 25)
    expect(g.buoys.find((x) => x.id === b.id)).toBeUndefined()
  })

  it('sells upgraded buoy with higher refund', () => {
    const g = createGame('tidetower-2026-11-30', { startGold: 500 })
    const b = addBuoy(g, 'cannon', 1, 0)!
    upgradeBuoyAt(g, b.id)
    const refund = sellBuoy(g, b.id)!
    expect(refund).toBe(Math.round((50 + 45) * 0.5))
  })

  it('returns null for unknown buoy id', () => {
    const g = createGame('tidetower-2026-11-30')
    expect(upgradeBuoyAt(g, 999)).toBeNull()
    expect(sellBuoy(g, 999)).toBeNull()
  })
})
