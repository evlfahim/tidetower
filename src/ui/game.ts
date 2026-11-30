/** Canvas UI shell for TideTower. Thin layer over the pure core engine. */

import {
  createGame, stepGame, placeBuoy, upgradeBuoyAt, sellBuoy, canPlaceBuoy,
  type GameState,
} from '../core/engine'
import { buoyStats, upgradeCost, sellValue, effectiveRange, type BuoyType } from '../core/buoys'
import { pressureAt, phaseAt, modifiersAt } from '../core/tide'
import { positionAt } from '../core/path'
import { dailySeed } from '../core/rng'
import { loadStreak, recordResult, shareText, type StreakData } from '../core/daily'
import { summarizeResult } from '../core/result'

const CELL = 44

const BUOY_COLORS: Record<BuoyType, string> = {
  cannon: '#ffb347',
  sonar: '#4dd0e1',
  reef: '#7ee081',
}

const ENEMY_COLORS: Record<string, string> = {
  drifter: '#c9a0ff',
  gull: '#ffe08a',
  crab: '#ff8a65',
  leviathan: '#ff5c7a',
}

export interface UiOptions {
  seed?: string
  onStateChange?: (state: GameState) => void
}

export class TideTowerApp {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private state: GameState
  private selectedType: BuoyType = 'cannon'
  private selectedBuoyId: number | null = null
  private paused = false
  private lastTs = 0
  private raf = 0
  private onStateChange?: (s: GameState) => void
  private panelSig = ''

  // DOM refs
  private hudGold!: HTMLElement
  private hudBase!: HTMLElement
  private hudScore!: HTMLElement
  private hudWave!: HTMLElement
  private tideBar!: HTMLElement
  private tideLabel!: HTMLElement
  private seedLabel!: HTMLElement
  private statusLabel!: HTMLElement
  private shareBtn!: HTMLButtonElement
  private streakLabel!: HTMLElement
  private streakBestLabel!: HTMLElement
  private streakData: StreakData
  private recordedForStatus: string | null = null
  private toolbar!: HTMLElement
  private buoyPanel!: HTMLElement
  private overlay!: HTMLElement
  private resultTitle!: HTMLElement
  private resultGrid!: HTMLElement

  constructor(root: HTMLElement, opts: UiOptions = {}) {
    this.state = createGame(opts.seed ?? dailySeed())
    this.onStateChange = opts.onStateChange

    root.innerHTML = `
      <div class="tt-shell">
        <header class="tt-header">
          <h1>TideTower</h1>
          <div class="tt-seed">Seed: <code id="tt-seed"></code>
            <button id="tt-share" class="tt-share" title="Copy share text">Share</button>
          </div>
          <div class="tt-streak">Streak <strong id="tt-streak">0</strong> · Best <strong id="tt-best">0</strong></div>
        </header>
        <div class="tt-hud">
          <div class="tt-stat"><span class="tt-label">Gold</span><span id="tt-gold" class="tt-value">0</span></div>
          <div class="tt-stat"><span class="tt-label">Base</span><span id="tt-base" class="tt-value">0</span></div>
          <div class="tt-stat"><span class="tt-label">Score</span><span id="tt-score" class="tt-value">0</span></div>
          <div class="tt-stat"><span class="tt-label">Wave</span><span id="tt-wave" class="tt-value">1</span></div>
        </div>
        <div class="tt-tide">
          <div class="tt-tide-head"><span>Tide pressure</span><span id="tt-tide-label">—</span></div>
          <div class="tt-tide-track"><div id="tt-tide-bar" class="tt-tide-bar"></div></div>
        </div>
        <div class="tt-main">
          <canvas id="tt-canvas"></canvas>
          <aside class="tt-side">
            <div class="tt-toolbar" id="tt-toolbar"></div>
            <div class="tt-panel" id="tt-panel"></div>
            <div class="tt-controls">
              <button id="tt-pause">Pause</button>
              <button id="tt-restart">Restart</button>
            </div>
            <div class="tt-status" id="tt-status"></div>
          </aside>
        </div>
        <div class="tt-overlay" id="tt-overlay" hidden>
          <div class="tt-result">
            <h2 id="tt-result-title"></h2>
            <div class="tt-result-grid" id="tt-result-grid"></div>
            <div class="tt-result-actions">
              <button id="tt-again">Play again (same seed)</button>
              <button id="tt-share2">Share result</button>
            </div>
          </div>
        </div>
      </div>`

    this.canvas = root.querySelector<HTMLCanvasElement>('#tt-canvas')!
    this.canvas.width = this.state.map.cols * CELL
    this.canvas.height = this.state.map.rows * CELL
    this.ctx = this.canvas.getContext('2d')!

    this.hudGold = root.querySelector('#tt-gold')!
    this.hudBase = root.querySelector('#tt-base')!
    this.hudScore = root.querySelector('#tt-score')!
    this.hudWave = root.querySelector('#tt-wave')!
    this.tideBar = root.querySelector('#tt-tide-bar')!
    this.tideLabel = root.querySelector('#tt-tide-label')!
    this.seedLabel = root.querySelector('#tt-seed')!
    this.shareBtn = root.querySelector('#tt-share')!
    this.streakLabel = root.querySelector('#tt-streak')!
    this.streakBestLabel = root.querySelector('#tt-best')!
    this.streakData = loadStreak(window.localStorage)
    this.statusLabel = root.querySelector('#tt-status')!
    this.toolbar = root.querySelector('#tt-toolbar')!
    this.buoyPanel = root.querySelector('#tt-panel')!
    this.overlay = root.querySelector('#tt-overlay')!
    this.resultTitle = root.querySelector('#tt-result-title')!
    this.resultGrid = root.querySelector('#tt-result-grid')!

    this.seedLabel.textContent = this.state.seed
    this.refreshStreakLabels()
    this.shareBtn.addEventListener('click', () => this.onShare())

    this.buildToolbar()
    this.canvas.addEventListener('click', (e) => this.onCanvasClick(e))
    this.canvas.addEventListener('mousemove', (e) => this.onCanvasMove(e))
    root.querySelector('#tt-pause')!.addEventListener('click', () => {
      this.paused = !this.paused
      ;(root.querySelector('#tt-pause') as HTMLButtonElement).textContent = this.paused ? 'Resume' : 'Pause'
    })
    root.querySelector('#tt-restart')!.addEventListener('click', () => this.restart())
    root.querySelector('#tt-again')!.addEventListener('click', () => this.restart())
    root.querySelector('#tt-share2')!.addEventListener('click', () => this.onShare())

    this.lastTs = performance.now()
    this.raf = requestAnimationFrame((t) => this.frame(t))
  }

  destroy() {
    cancelAnimationFrame(this.raf)
  }

  private refreshStreakLabels() {
    this.streakLabel.textContent = String(this.streakData.streak)
    this.streakBestLabel.textContent = String(this.streakData.bestStreak)
  }

  private onShare() {
    const won = this.state.status === 'won'
    const text = shareText(this.state.seed, won, this.state.score, this.streakData.streak)
    const done = () => {
      this.shareBtn.textContent = 'Copied!'
      setTimeout(() => { this.shareBtn.textContent = 'Share' }, 1500)
    }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => {
        window.prompt('Copy this share text:', text)
      })
    } else {
      window.prompt('Copy this share text:', text)
    }
  }

  private maybeRecordResult() {
    const s = this.state
    if (s.status !== 'won' && s.status !== 'lost') return
    const key = `${s.seed}:${s.status}`
    if (this.recordedForStatus === key) return
    this.recordedForStatus = key
    this.streakData = recordResult(window.localStorage, s.seed, s.status === 'won')
    this.refreshStreakLabels()
  }

  private restart() {
    const seed = this.state.seed
    this.state = createGame(seed)
    this.recordedForStatus = null
    this.selectedBuoyId = null
    this.panelSig = ''
    this.paused = false
    this.overlay.hidden = true
    this.renderPanel()
    this.refreshToolbar()
  }

  private renderResult() {
    const s = this.state
    if (s.status === 'playing') { this.overlay.hidden = true; return }
    const r = summarizeResult(s)
    this.overlay.hidden = false
    this.resultTitle.textContent = r.won ? 'Victory!' : 'Base overrun!'
    this.resultTitle.className = r.won ? 'won' : 'lost'
    this.resultGrid.innerHTML = `
      <div><span>Score</span><strong>${r.score}</strong></div>
      <div><span>Kills</span><strong>${r.kills}/${r.totalEnemies}</strong></div>
      <div><span>Leaks</span><strong>${r.leaks}</strong></div>
      <div><span>Waves</span><strong>${r.wavesCleared}/${r.totalWaves}</strong></div>
      <div><span>Base</span><strong>${r.baseHealth}/${r.maxBaseHealth}</strong></div>
      <div><span>Time</span><strong>${r.time.toFixed(0)}s</strong></div>`
  }

  private buildToolbar() {
    const types: BuoyType[] = ['cannon', 'sonar', 'reef']
    this.toolbar.innerHTML = ''
    for (const t of types) {
      const stats = buoyStats(t, 1)
      const btn = document.createElement('button')
      btn.className = 'tt-buoy-btn'
      btn.dataset.type = t
      btn.innerHTML = `<span class="tt-dot" style="background:${BUOY_COLORS[t]}"></span>${t}<small>${stats.cost}g</small>`
      btn.addEventListener('click', () => {
        this.selectedType = t
        this.selectedBuoyId = null
        this.panelSig = ''
        this.refreshToolbar()
        this.renderPanel()
      })
      this.toolbar.appendChild(btn)
    }
    this.refreshToolbar()
  }

  private refreshToolbar() {
    for (const btn of Array.from(this.toolbar.querySelectorAll<HTMLButtonElement>('.tt-buoy-btn'))) {
      btn.classList.toggle('active', btn.dataset.type === this.selectedType)
      const stats = buoyStats(btn.dataset.type as BuoyType, 1)
      btn.disabled = this.state.gold < stats.cost
    }
  }

  private cellFromEvent(e: MouseEvent): { x: number; y: number } | null {
    const rect = this.canvas.getBoundingClientRect()
    const x = Math.floor((e.clientX - rect.left) / rect.width * this.state.map.cols)
    const y = Math.floor((e.clientY - rect.top) / rect.height * this.state.map.rows)
    if (x < 0 || y < 0 || x >= this.state.map.cols || y >= this.state.map.rows) return null
    return { x, y }
  }

  private onCanvasClick(e: MouseEvent) {
    const cell = this.cellFromEvent(e)
    if (!cell) return
    const buoy = this.state.buoys.find((b) => b.x === cell.x && b.y === cell.y)
    if (buoy) {
      this.selectedBuoyId = buoy.id
      this.panelSig = ''
      this.renderPanel()
      return
    }
    const check = canPlaceBuoy(this.state, cell.x, cell.y, this.selectedType)
    if (check.ok) {
      placeBuoy(this.state, this.selectedType, cell.x, cell.y)
      this.selectedBuoyId = null
      this.panelSig = ''
      this.renderPanel()
      this.refreshToolbar()
    }
  }

  private onCanvasMove(_e: MouseEvent) { /* reserved for hover preview */ }

  private renderPanel() {
    const buoy = this.state.buoys.find((b) => b.id === this.selectedBuoyId)
    if (!buoy) {
      this.buoyPanel.innerHTML = `<div class="tt-panel-empty">Select a buoy or place one.</div>`
      return
    }
    const stats = buoyStats(buoy.type, buoy.tier)
    const cost = upgradeCost(buoy)
    const refund = sellValue(buoy)
    const mods = modifiersAt(this.state.tide, this.state.time)
    const range = effectiveRange(stats, mods.buoyRange)
    this.buoyPanel.innerHTML = `
      <div class="tt-panel-title" style="color:${BUOY_COLORS[buoy.type]}">${buoy.type} · tier ${buoy.tier}</div>
      <div class="tt-panel-row">DMG ${stats.damage} · RNG ${range.toFixed(1)} · ${stats.fireRate.toFixed(2)}/s</div>
      <div class="tt-panel-row">Shots ${buoy.totalShots} · Total DMG ${Math.round(buoy.totalDamage)}</div>
      <div class="tt-panel-actions">
        ${cost !== null ? `<button id="tt-up" ${this.state.gold < cost ? 'disabled' : ''}>Upgrade (${cost}g)</button>` : '<span class="tt-max">Max tier</span>'}
        <button id="tt-sell">Sell (+${refund}g)</button>
      </div>`
    this.buoyPanel.querySelector('#tt-up')?.addEventListener('click', () => {
      upgradeBuoyAt(this.state, buoy.id)
      this.renderPanel()
      this.refreshToolbar()
    })
    this.buoyPanel.querySelector('#tt-sell')?.addEventListener('click', () => {
      sellBuoy(this.state, buoy.id)
      this.selectedBuoyId = null
      this.renderPanel()
      this.refreshToolbar()
    })
  }

  private frame(ts: number) {
    const dt = Math.min(0.05, (ts - this.lastTs) / 1000)
    this.lastTs = ts
    if (!this.paused && this.state.status === 'playing') {
      stepGame(this.state, dt)
    }
    this.maybeRecordResult()
    this.draw()
    this.updateHud()
    this.onStateChange?.(this.state)
    this.raf = requestAnimationFrame((t) => this.frame(t))
  }

  private draw() {
    const ctx = this.ctx
    const map = this.state.map
    const W = this.canvas.width
    const H = this.canvas.height
    ctx.clearRect(0, 0, W, H)

    // Water background
    const grad = ctx.createLinearGradient(0, 0, 0, H)
    grad.addColorStop(0, '#0a2f40')
    grad.addColorStop(1, '#06222e')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, W, H)

    // Grid
    ctx.strokeStyle = 'rgba(255,255,255,0.04)'
    ctx.lineWidth = 1
    for (let x = 0; x <= map.cols; x++) {
      ctx.beginPath(); ctx.moveTo(x * CELL, 0); ctx.lineTo(x * CELL, H); ctx.stroke()
    }
    for (let y = 0; y <= map.rows; y++) {
      ctx.beginPath(); ctx.moveTo(0, y * CELL); ctx.lineTo(W, y * CELL); ctx.stroke()
    }

    // Path
    ctx.strokeStyle = '#3d5a6b'
    ctx.lineWidth = CELL * 0.72
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    map.path.forEach((p, i) => {
      const px = p.x * CELL + CELL / 2
      const py = p.y * CELL + CELL / 2
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py)
    })
    ctx.stroke()
    ctx.strokeStyle = '#54788c'
    ctx.lineWidth = CELL * 0.5
    ctx.stroke()

    // Buoy range preview for selected buoy
    const sel = this.state.buoys.find((b) => b.id === this.selectedBuoyId)
    if (sel) {
      const stats = buoyStats(sel.type, sel.tier)
      const mods = modifiersAt(this.state.tide, this.state.time)
      const r = effectiveRange(stats, mods.buoyRange) * CELL
      ctx.beginPath()
      ctx.arc(sel.x * CELL + CELL / 2, sel.y * CELL + CELL / 2, r, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(255,255,255,0.06)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'
      ctx.lineWidth = 1
      ctx.stroke()
    }

    // Buoys
    for (const b of this.state.buoys) {
      const cx = b.x * CELL + CELL / 2
      const cy = b.y * CELL + CELL / 2
      ctx.beginPath()
      ctx.arc(cx, cy, CELL * 0.32, 0, Math.PI * 2)
      ctx.fillStyle = BUOY_COLORS[b.type]
      ctx.fill()
      ctx.lineWidth = 2
      ctx.strokeStyle = b.id === this.selectedBuoyId ? '#ffffff' : 'rgba(0,0,0,0.4)'
      ctx.stroke()
      // tier pips
      ctx.fillStyle = '#06222e'
      ctx.font = 'bold 10px system-ui'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(`${b.tier}`, cx, cy)
    }

    // Enemies
    for (const e of this.state.enemies) {
      if (!e.alive) continue
      const pos = positionAt(map, e.distance)
      const cx = pos.x * CELL
      const cy = pos.y * CELL
      ctx.beginPath()
      ctx.arc(cx, cy, e.type === 'leviathan' ? CELL * 0.34 : CELL * 0.22, 0, Math.PI * 2)
      ctx.fillStyle = ENEMY_COLORS[e.type] ?? '#fff'
      ctx.fill()
      ctx.lineWidth = 1.5
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'
      ctx.stroke()
      // HP bar
      const w = CELL * 0.7
      const frac = Math.max(0, e.hp / e.maxHp)
      ctx.fillStyle = 'rgba(0,0,0,0.6)'
      ctx.fillRect(cx - w / 2, cy - CELL * 0.42, w, 4)
      ctx.fillStyle = frac > 0.5 ? '#7ee081' : frac > 0.25 ? '#ffd166' : '#ff5c7a'
      ctx.fillRect(cx - w / 2, cy - CELL * 0.42, w * frac, 4)
    }
  }

  private updateHud() {
    const s = this.state
    this.hudGold.textContent = String(s.gold)
    this.hudBase.textContent = `${s.baseHealth}/${s.maxBaseHealth}`
    this.hudScore.textContent = String(s.score)
    const wave = Math.min(s.plan.waves.length, Math.floor(s.time / 10) + 1)
    this.hudWave.textContent = `${wave}/${s.plan.waves.length}`

    const pressure = pressureAt(s.tide, s.time)
    const phase = phaseAt(s.tide, s.time)
    this.tideBar.style.width = `${Math.round(pressure * 100)}%`
    this.tideLabel.textContent = `${phase} · ${Math.round(pressure * 100)}%`

    this.statusLabel.textContent =
      s.status === 'won' ? 'Victory!' : s.status === 'lost' ? 'Base overrun!' : ''
    this.statusLabel.className = `tt-status ${s.status}`
    this.renderResult()

    this.refreshToolbar()
    if (this.selectedBuoyId !== null) {
      const b = s.buoys.find((x) => x.id === this.selectedBuoyId)
      if (!b) { this.selectedBuoyId = null; this.renderPanel() }
      else {
        const sig = `${b.id}:${b.tier}:${b.totalShots}:${Math.round(b.totalDamage)}:${s.gold}`
        if (sig !== this.panelSig) { this.panelSig = sig; this.renderPanel() }
      }
    }
  }
}
