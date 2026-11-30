/** Buoy types, upgrade tiers, and firing/range logic. Pure TS, no DOM. */

export type BuoyType = 'cannon' | 'sonar' | 'reef'
export type BuoyEffect = 'single' | 'slow' | 'aoe'

export interface BuoyStats {
  type: BuoyType
  tier: number
  damage: number
  /** Base range in grid units (before tide multiplier). */
  range: number
  /** Shots per second. */
  fireRate: number
  /** Gold cost to place (tier 1). */
  cost: number
  /** Gold cost to reach tier 2 and tier 3. */
  upgradeCosts: [number, number]
  /** Gold returned on sell (50% of invested). */
  sellValue: number
  effect: BuoyEffect
  /** For slow: fraction of speed retained (e.g. 0.5 = half speed). */
  slowFactor?: number
  /** For aoe: extra radius beyond range in grid units. */
  aoeRadius?: number
}

export interface Buoy {
  id: number
  type: BuoyType
  tier: number
  /** Grid coordinates (cell indices). */
  x: number
  y: number
  /** Timestamp (seconds) when the buoy can next fire. */
  cooldownUntil: number
  totalShots: number
  totalDamage: number
  invested: number
}

interface BuoyBase {
  damage: number
  range: number
  fireRate: number
  cost: number
  upgradeCosts: [number, number]
  effect: BuoyEffect
  slowFactor?: number
  aoeRadius?: number
}

export const MAX_TIER = 3

export const BUOY_BASES: Record<BuoyType, BuoyBase> = {
  cannon: {
    damage: 12, range: 2.6, fireRate: 1.0, cost: 50,
    upgradeCosts: [45, 80], effect: 'single',
  },
  sonar: {
    damage: 5, range: 3.0, fireRate: 0.8, cost: 40,
    upgradeCosts: [40, 70], effect: 'slow', slowFactor: 0.55,
  },
  reef: {
    damage: 8, range: 2.2, fireRate: 0.6, cost: 60,
    upgradeCosts: [55, 95], effect: 'aoe', aoeRadius: 0.9,
  },
}

/** Tier multipliers: tier 1 = 1.0, tier 2 = 1.6, tier 3 = 2.4. */
export const TIER_MULTIPLIER = [1.0, 1.6, 2.4]

export function buoyStats(type: BuoyType, tier: number): BuoyStats {
  if (tier < 1 || tier > MAX_TIER) throw new Error(`tier must be 1..${MAX_TIER}`)
  const base = BUOY_BASES[type]
  const mult = TIER_MULTIPLIER[tier - 1]
  return {
    type,
    tier,
    damage: Math.round(base.damage * mult),
    range: base.range * (1 + 0.12 * (tier - 1)),
    fireRate: base.fireRate * (1 + 0.25 * (tier - 1)),
    cost: base.cost,
    upgradeCosts: base.upgradeCosts,
    sellValue: Math.round((base.cost + (tier >= 2 ? base.upgradeCosts[0] : 0) + (tier >= 3 ? base.upgradeCosts[1] : 0)) * 0.5),
    effect: base.effect,
    slowFactor: base.slowFactor !== undefined ? Math.max(0.3, base.slowFactor - 0.1 * (tier - 1)) : undefined,
    aoeRadius: base.aoeRadius !== undefined ? base.aoeRadius * (1 + 0.25 * (tier - 1)) : undefined,
  }
}

export function createBuoy(id: number, type: BuoyType, x: number, y: number): Buoy {
  return {
    id, type, tier: 1, x, y,
    cooldownUntil: 0,
    totalShots: 0,
    totalDamage: 0,
    invested: BUOY_BASES[type].cost,
  }
}

export function upgradeCost(buoy: Buoy): number | null {
  if (buoy.tier >= MAX_TIER) return null
  return BUOY_BASES[buoy.type].upgradeCosts[buoy.tier - 1]
}

/** Returns a new buoy with tier incremented, or null if already maxed. */
export function upgradeBuoy(buoy: Buoy): Buoy | null {
  const cost = upgradeCost(buoy)
  if (cost === null) return null
  return {
    ...buoy,
    tier: buoy.tier + 1,
    invested: buoy.invested + cost,
  }
}

export function sellValue(buoy: Buoy): number {
  return Math.round(buoy.invested * 0.5)
}

/** Effective range after tide multiplier. */
export function effectiveRange(stats: BuoyStats, tideRangeMult: number): number {
  return stats.range * tideRangeMult
}

export function canFire(buoy: Buoy, now: number): boolean {
  return now >= buoy.cooldownUntil
}

export interface Shot {
  buoyId: number
  type: BuoyType
  tier: number
  damage: number
  range: number
  effect: BuoyEffect
  slowFactor?: number
  aoeRadius?: number
}

/**
 * Fire a buoy at time `now`. Returns the shot and a new buoy with updated
 * cooldown/stats, or null if the buoy is on cooldown.
 */
export function fireBuoy(buoy: Buoy, now: number, tideRangeMult = 1): { buoy: Buoy; shot: Shot } | null {
  if (!canFire(buoy, now)) return null
  const stats = buoyStats(buoy.type, buoy.tier)
  const cooldown = 1 / stats.fireRate
  const shot: Shot = {
    buoyId: buoy.id,
    type: buoy.type,
    tier: buoy.tier,
    damage: stats.damage,
    range: effectiveRange(stats, tideRangeMult),
    effect: stats.effect,
    slowFactor: stats.slowFactor,
    aoeRadius: stats.aoeRadius,
  }
  return {
    buoy: {
      ...buoy,
      cooldownUntil: now + cooldown,
      totalShots: buoy.totalShots + 1,
    },
    shot,
  }
}

/** Distance in grid units between a buoy and a point. */
export function distanceTo(buoy: { x: number; y: number }, px: number, py: number): number {
  const dx = buoy.x - px
  const dy = buoy.y - py
  return Math.sqrt(dx * dx + dy * dy)
}
