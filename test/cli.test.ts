import { describe, it, expect } from 'vitest'
import { execSync } from 'node:child_process'

describe('CLI runner', () => {
  it('plays a seeded game and prints a result', () => {
    const out = execSync('npx tsx scripts/cli.ts --seed tidetower-2026-11-30', { encoding: 'utf8', timeout: 120000 })
    expect(out).toContain('TideTower CLI result')
    expect(out).toContain('seed:          tidetower-2026-11-30')
    expect(out).toMatch(/status:\s+(won|lost|playing)/)
    expect(out).toContain('waves cleared:')
    expect(out).toContain('score:')
  })

  it('rejects invalid arguments', () => {
    expect(() => execSync('npx tsx scripts/cli.ts --wave-count 0', { encoding: 'utf8', timeout: 60000, stdio: 'pipe' })).toThrow()
  })
})
