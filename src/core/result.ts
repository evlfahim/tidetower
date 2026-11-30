/** Result summary for a finished game (pure logic). */

import type { GameState } from './engine'

export interface ResultSummary {
  seed: string
  won: boolean
  status: 'playing' | 'won' | 'lost'
  score: number
  kills: number
  leaks: number
  totalEnemies: number
  wavesCleared: number
  totalWaves: number
  time: number
  baseHealth: number
  maxBaseHealth: number
}

/** Count waves whose enemies have all been spawned. */
function wavesCleared(state: GameState): number {
  let cleared = 0
  for (let wi = 0; wi < state.plan.waves.length; wi++) {
    const wave = state.plan.waves[wi]
    let allSpawned = true
    for (let ei = 0; ei < wave.enemies.length; ei++) {
      if (!state.spawnedKeys.has(`${wi}:${ei}`)) { allSpawned = false; break }
    }
    if (allSpawned) cleared++
  }
  return cleared
}

/** Build a result summary from a finished (or in-progress) game state. */
export function summarizeResult(state: GameState): ResultSummary {
  return {
    seed: state.seed,
    won: state.status === 'won',
    status: state.status,
    score: state.score,
    kills: state.kills,
    leaks: state.leaks,
    totalEnemies: state.plan.totalEnemies,
    wavesCleared: wavesCleared(state),
    totalWaves: state.plan.waves.length,
    time: state.time,
    baseHealth: state.baseHealth,
    maxBaseHealth: state.maxBaseHealth,
  }
}
