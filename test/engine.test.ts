import { describe, it, expect } from 'vitest'
import { createGame, stepGame, addBuoy, playToEnd } from '../src/core/engine'
import { defaultMap, pathLength } from '../src/core/path'

describe('engine', () => {
  it('creates a fresh game', () => {
    const g = createGame('tidetower-2026-11-30')
    expect(g.status).toBe('playing')
    expect(g.gold).toBe(120)
    expect(g.baseHealth).toBe(20)
    expect(g.enemies).toHaveLength(0)
  })

  it('spawns enemies over time', () => {
    const g = createGame('tidetower-2026-11-30')
    for (let i = 0; i < 50; i++) stepGame(g, 0.1)
    expect(g.spawnedCount).toBeGreaterThan(0)
  })

  it('addBuoy deducts gold and rejects path cells', () => {
    const g = createGame('tidetower-2026-11-30')
    const map = defaultMap()
    const pathCell = map.path[0]
    expect(addBuoy(g, 'cannon', pathCell.x, pathCell.y)).toBeNull()
    const b = addBuoy(g, 'cannon', 1, 0)
    expect(b).not.toBeNull()
    expect(g.gold).toBe(120 - 50)
    expect(addBuoy(g, 'sonar', 1, 0)).toBeNull() // occupied
  })

  it('enemies move along path and leak reduce base health', () => {
    const g = createGame('tidetower-2026-11-30')
    // no buoys: enemies will leak
    for (let i = 0; i < 2000 && g.status === 'playing'; i++) stepGame(g, 0.1)
    expect(g.leaks).toBeGreaterThan(0)
    expect(g.baseHealth).toBeLessThan(g.maxBaseHealth)
  })

  it('buoys kill enemies and award gold', () => {
    const g = createGame('tidetower-2026-11-30')
    addBuoy(g, 'cannon', 1, 0)
    addBuoy(g, 'cannon', 1, 4)
    addBuoy(g, 'sonar', 6, 0)
    addBuoy(g, 'reef', 6, 4)
    playToEnd(g, 300)
    expect(g.kills).toBeGreaterThan(0)
    expect(g.gold).toBeGreaterThan(0)
  })

  it('game terminates with won or lost', () => {
    const g = createGame('tidetower-2026-11-30')
    addBuoy(g, 'cannon', 1, 0)
    playToEnd(g, 600)
    expect(['won', 'lost']).toContain(g.status)
  })

  it('path length is positive', () => {
    expect(pathLength(defaultMap())).toBeGreaterThan(0)
  })
})
