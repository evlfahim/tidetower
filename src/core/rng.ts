/** Deterministic seeded RNG utilities (no DOM dependencies). */

/** Hash a string to a 32-bit unsigned integer (FNV-1a). */
export function hashString(str: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** mulberry32: small fast seeded PRNG. Returns a function producing floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Create an RNG from a string seed. */
export function rngFromSeed(seed: string): () => number {
  return mulberry32(hashString(seed))
}

/** Format a Date as YYYY-MM-DD (UTC). */
export function formatDateUTC(d: Date): string {
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Build the daily seed string for a given date (defaults to today, UTC). */
export function dailySeed(date: Date = new Date()): string {
  return `tidetower-${formatDateUTC(date)}`
}

/** Parse a YYYY-MM-DD date string into a Date (UTC midnight). Throws on invalid input. */
export function parseDateString(s: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (!m) throw new Error(`Invalid date string: ${s}`)
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) {
    throw new Error(`Invalid date string: ${s}`)
  }
  return d
}

/** Daily seed from a YYYY-MM-DD string. */
export function dailySeedFromDateString(dateStr: string): string {
  return dailySeed(parseDateString(dateStr))
}

/** Convenience: integer range [min, max] inclusive. */
export function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1))
}

/** Pick a random element from an array. */
export function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)]
}
