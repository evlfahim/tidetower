import { describe, it, expect } from 'vitest'
import { loadStreak, recordResult, shareText, dateFromSeed, prevDay, STREAK_KEY, type StreakStorage } from '../src/core/daily'

function memStorage(): StreakStorage & { data: Record<string, string> } {
  const data: Record<string, string> = {}
  return { data, getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v } }
}

describe('daily streak', () => {
  it('parses date from seed', () => {
    expect(dateFromSeed('tidetower-2026-11-30')).toBe('2026-11-30')
    expect(dateFromSeed('custom-seed')).toBeNull()
  })

  it('prevDay walks back a day', () => {
    expect(prevDay('2026-03-01')).toBe('2026-02-28')
    expect(prevDay('2026-01-01')).toBe('2025-12-31')
  })

  it('records a win and starts streak', () => {
    const s = memStorage()
    const d = recordResult(s, 'tidetower-2026-11-30', true)
    expect(d.streak).toBe(1)
    expect(d.bestStreak).toBe(1)
    expect(d.results['2026-11-30']).toBe('won')
  })

  it('extends streak on consecutive days', () => {
    const s = memStorage()
    recordResult(s, 'tidetower-2026-11-29', true)
    const d = recordResult(s, 'tidetower-2026-11-30', true)
    expect(d.streak).toBe(2)
  })

  it('resets streak on loss', () => {
    const s = memStorage()
    recordResult(s, 'tidetower-2026-11-29', true)
    const d = recordResult(s, 'tidetower-2026-11-30', false)
    expect(d.streak).toBe(0)
    expect(d.bestStreak).toBe(1)
  })

  it('is idempotent for same date+result', () => {
    const s = memStorage()
    recordResult(s, 'tidetower-2026-11-30', true)
    const d = recordResult(s, 'tidetower-2026-11-30', true)
    expect(d.streak).toBe(1)
  })

  it('handles loss then win on same date', () => {
    const s = memStorage()
    recordResult(s, 'tidetower-2026-11-30', false)
    const d = recordResult(s, 'tidetower-2026-11-30', true)
    expect(d.streak).toBe(1)
  })

  it('handles corrupted storage', () => {
    const s = memStorage()
    s.data[STREAK_KEY] = 'not json'
    expect(loadStreak(s).streak).toBe(0)
  })

  it('builds share text', () => {
    expect(shareText('tidetower-2026-11-30', true, 1234, 3)).toContain('2026-11-30')
    expect(shareText('tidetower-2026-11-30', true, 1234, 3)).toContain('WON')
  })
})
