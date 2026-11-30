/** Daily-seed streak tracking (pure logic, storage injected). */

export interface StreakData {
  lastDate: string | null
  streak: number
  bestStreak: number
  results: Record<string, 'won' | 'lost'>
}

export interface StreakStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export const STREAK_KEY = 'tidetower-streak-v1'

export function emptyStreak(): StreakData {
  return { lastDate: null, streak: 0, bestStreak: 0, results: {} }
}

/** Extract the YYYY-MM-DD date from a daily seed string (tidetower-YYYY-MM-DD). */
export function dateFromSeed(seed: string): string | null {
  const m = /^tidetower-(\d{4}-\d{2}-\d{2})$/.exec(seed)
  return m ? m[1] : null
}

/** Previous calendar day (UTC) of a YYYY-MM-DD string. */
export function prevDay(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

export function loadStreak(storage: StreakStorage): StreakData {
  try {
    const raw = storage.getItem(STREAK_KEY)
    if (!raw) return emptyStreak()
    const parsed = JSON.parse(raw) as Partial<StreakData>
    return {
      lastDate: typeof parsed.lastDate === 'string' ? parsed.lastDate : null,
      streak: typeof parsed.streak === 'number' ? parsed.streak : 0,
      bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : 0,
      results: parsed.results && typeof parsed.results === 'object' ? parsed.results as Record<string, 'won' | 'lost'> : {},
    }
  } catch {
    return emptyStreak()
  }
}

/**
 * Record a result for a seed's date. Idempotent per date: re-recording the same
 * date overwrites the result but does not double-count the streak.
 * Returns the updated streak data.
 */
export function recordResult(storage: StreakStorage, seed: string, won: boolean): StreakData {
  const date = dateFromSeed(seed)
  if (!date) return loadStreak(storage)
  const data = loadStreak(storage)
  const result: 'won' | 'lost' = won ? 'won' : 'lost'
  data.results[date] = result

  // Recompute streak by walking back from this date through consecutive wins
  let streak = 0
  let d = date
  while (data.results[d] === 'won') {
    streak++
    d = prevDay(d)
  }
  data.streak = streak
  data.bestStreak = Math.max(data.bestStreak, streak)
  data.lastDate = date

  storage.setItem(STREAK_KEY, JSON.stringify(data))
  return data
}

/** Build the shareable text for a result. */
export function shareText(seed: string, won: boolean, score: number, streak: number): string {
  const date = dateFromSeed(seed) ?? seed
  return `TideTower ${date}: ${won ? 'WON' : 'LOST'} · score ${score} · streak ${streak} 🌊`
}
