/** Grid map and path model. Pure TS, no DOM. */

export interface PathPoint {
  x: number
  y: number
}

export interface GameMap {
  cols: number
  rows: number
  /** Ordered path cells (cell indices), start at index 0. */
  path: PathPoint[]
}

/** Default 16x12 map with an S-shaped path. */
export function defaultMap(): GameMap {
  const cols = 16
  const rows = 12
  const path: PathPoint[] = []
  for (let x = 0; x <= 13; x++) path.push({ x, y: 2 })
  for (let y = 3; y <= 9; y++) path.push({ x: 13, y })
  for (let x = 12; x >= 0; x--) path.push({ x, y: 9 })
  return { cols, rows, path }
}

export function pathLength(map: GameMap): number {
  return Math.max(0, map.path.length - 1)
}

export function pathCellSet(map: GameMap): Set<string> {
  const s = new Set<string>()
  for (const p of map.path) s.add(`${p.x},${p.y}`)
  return s
}

export function isPathCell(map: GameMap, x: number, y: number): boolean {
  return pathCellSet(map).has(`${x},${y}`)
}

/** Interpolated position (cell-center coords) at distance d along the path. */
export function positionAt(map: GameMap, distance: number): { x: number; y: number } {
  const path = map.path
  const max = path.length - 1
  const d = Math.max(0, Math.min(distance, max))
  const i = Math.floor(d)
  const f = d - i
  const a = path[i]
  const b = path[Math.min(i + 1, max)]
  return { x: a.x + 0.5 + (b.x - a.x) * f, y: a.y + 0.5 + (b.y - a.y) * f }
}
