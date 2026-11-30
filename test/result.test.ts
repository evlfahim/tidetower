import { describe, it, expect } from 'vitest'
import { createGame, playToEnd, placeBuoy } from '../src/core/engine'
import { summarizeResult } from '../src/core/result'

describe('summarizeResult', () => {
  it('summarizes a fresh game', () => {
    const s = createGame('tidetower-2026-11-30')
    const r = summarizeResult(s)
    expect(r.status).toBe('playing')
    expect(r.won).toBe(false)
    expect(r.score).toBe(0)
    expect(r.kills).toBe(0)
    expect(r.totalEnemies).toBe(s.plan.totalEnemies)
    expect(r.totalWaves).toBe(s.plan.waves.length)
    expect(r.wavesCleared).toBe(0)
  })

  it('summarizes a finished game consistently', () => {
    const s = createGame('tidetower-2026-11-30')
    placeBuoy(s, 'cannon', 1, 1)
    playToEnd(s)
    const r = summarizeResult(s)
    expect(r.status).toBe(s.status)
    expect(r.won).toBe(s.status === 'won')
    expect(r.score).toBe(s.score)
    expect(r.kills).toBe(s.kills)
    expect(r.leaks).toBe(s.leaks)
    expect(r.wavesCleared).toBeGreaterThanOrEqual(0)
    expect(r.wavesCleared).toBeLessThanOrEqual(r.totalWaves)
  })
})
