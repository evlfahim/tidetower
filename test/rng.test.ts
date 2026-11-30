import { describe, it, expect } from 'vitest'
import {
  hashString, mulberry32, rngFromSeed, formatDateUTC, dailySeed,
  parseDateString, dailySeedFromDateString, randInt, pick,
} from '../src/core/rng'

describe('hashString', () => {
  it('is deterministic', () => {
    expect(hashString('tidetower-2026-11-30')).toBe(hashString('tidetower-2026-11-30'))
  })
  it('differs for different inputs', () => {
    expect(hashString('a')).not.toBe(hashString('b'))
  })
})

describe('mulberry32', () => {
  it('is deterministic for the same seed', () => {
    const a = mulberry32(42), b = mulberry32(42)
    for (let i = 0; i < 100; i++) expect(a()).toBe(b())
  })
  it('produces values in [0, 1)', () => {
    const r = mulberry32(1)
    for (let i = 0; i < 1000; i++) {
      const v = r()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })
  it('differs across seeds', () => {
    const a = mulberry32(1), b = mulberry32(2)
    const seqA = Array.from({ length: 10 }, () => a())
    const seqB = Array.from({ length: 10 }, () => b())
    expect(seqA).not.toEqual(seqB)
  })
})

describe('daily seed', () => {
  it('formats date as YYYY-MM-DD UTC', () => {
    expect(formatDateUTC(new Date(Date.UTC(2026, 10, 30, 23, 59)))).toBe('2026-11-30')
  })
  it('builds the daily seed string', () => {
    expect(dailySeed(new Date(Date.UTC(2026, 0, 5)))).toBe('tidetower-2026-01-05')
  })
  it('is deterministic across calls', () => {
    expect(dailySeed(new Date(Date.UTC(2026, 10, 30)))).toBe(dailySeed(new Date(Date.UTC(2026, 10, 30))))
  })
  it('parses and re-derives from a date string', () => {
    expect(dailySeedFromDateString('2026-11-30')).toBe('tidetower-2026-11-30')
  })
  it('rejects invalid date strings', () => {
    expect(() => parseDateString('2026-13-01')).toThrow()
    expect(() => parseDateString('not-a-date')).toThrow()
    expect(() => parseDateString('2026-02-30')).toThrow()
  })
})

describe('helpers', () => {
  it('randInt stays in range', () => {
    const r = rngFromSeed('x')
    for (let i = 0; i < 500; i++) {
      const v = randInt(r, 3, 7)
      expect(v).toBeGreaterThanOrEqual(3)
      expect(v).toBeLessThanOrEqual(7)
      expect(Number.isInteger(v)).toBe(true)
    }
  })
  it('pick returns an element of the array', () => {
    const r = rngFromSeed('x')
    const arr = ['a', 'b', 'c'] as const
    for (let i = 0; i < 100; i++) expect(arr).toContain(pick(r, arr))
  })
})
