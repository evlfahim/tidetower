import { describe, it, expect } from 'vitest'
import { generateWaves, spawnsDueAt, ENEMY_SPECS } from '../src/core/waves'

describe('generateWaves', () => {
  it('is deterministic for the same seed', () => {
    const a = generateWaves('tidetower-2026-11-30', 5)
    const b = generateWaves('tidetower-2026-11-30', 5)
    expect(a).toEqual(b)
  })

  it('differs across seeds', () => {
    const a = generateWaves('seed-a', 3)
    const b = generateWaves('seed-b', 3)
    expect(a.waves.map(w => w.enemies.map(e => e.hp))).not.toEqual(b.waves.map(w => w.enemies.map(e => e.hp)))
  })

  it('produces the requested number of waves with increasing HP', () => {
    const plan = generateWaves('tidetower-2026-11-30', 6)
    expect(plan.waves).toHaveLength(6)
    const avgHp = (w: number) => plan.waves[w].enemies.reduce((s, e) => s + e.hp, 0) / plan.waves[w].enemies.length
    expect(avgHp(5)).toBeGreaterThan(avgHp(0))
  })

  it('spawn times are sorted and within wave windows', () => {
    const plan = generateWaves('test-seed', 4, 10)
    for (const wave of plan.waves) {
      const times = wave.enemies.map(e => e.time)
      expect([...times].sort((a, b) => a - b)).toEqual(times)
      for (const e of wave.enemies) {
        expect(e.time).toBeGreaterThanOrEqual(wave.startTime)
        expect(e.time).toBeLessThan(wave.startTime + 10)
      }
    }
  })

  it('boss waves (every 5th) end with a leviathan', () => {
    const plan = generateWaves('boss-seed', 5)
    const bossWave = plan.waves[4]
    expect(bossWave.enemies[bossWave.enemies.length - 1].type).toBe('leviathan')
  })

  it('totalEnemies matches the sum of wave sizes', () => {
    const plan = generateWaves('count-seed', 4)
    expect(plan.totalEnemies).toBe(plan.waves.reduce((s, w) => s + w.enemies.length, 0))
  })

  it('rejects waveCount < 1', () => {
    expect(() => generateWaves('x', 0)).toThrow()
  })

  it('all enemy types have specs and positive stats', () => {
    const plan = generateWaves('spec-seed', 3)
    for (const w of plan.waves) for (const e of w.enemies) {
      expect(ENEMY_SPECS[e.type]).toBeDefined()
      expect(e.hp).toBeGreaterThan(0)
      expect(e.speed).toBeGreaterThan(0)
      expect(e.reward).toBeGreaterThan(0)
    }
  })
})

describe('spawnsDueAt', () => {
  it('returns only spawns in (since, t]', () => {
    const plan = generateWaves('due-seed', 3, 10)
    const all = plan.waves.flatMap(w => w.enemies)
    const t = all[all.length - 1].time
    const due = spawnsDueAt(plan, t, 0)
    expect(due.length).toBe(all.length)
    const none = spawnsDueAt(plan, 0, 0)
    expect(none.length).toBe(0)
  })
})
