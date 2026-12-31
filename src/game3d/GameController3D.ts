/**
 * Headless-ish game controller for the Three.js + React client.
 *
 * It owns the live State and the real simulation entry points
 * (canOccupy / currentTarget / interact / tick / save) and exposes:
 *  - a useSyncExternalStore-compatible HUD snapshot,
 *  - a per-frame `frame(dt)` called by Engine3D,
 *  - imperative actions used by HUD buttons (interact, start, dismiss).
 *
 * It deliberately contains NO Three.js objects; World3D reads
 * buildWorldSnapshot() output. This keeps game rules reusable and testable.
 */
import {
  actionLabel,
  canOccupy,
  crewTrainingText,
  currentTarget,
  discover,
  eatCrop,
  interact,
  load,
  newState,
  save,
  tick,
  trainCrew,
  type State,
} from '../systems/state'
import type { CrewId, Structure } from '../data/colony'
import type { SkillId } from '../data/skills'
import { fieldAction } from '../systems/fieldAction'
import { screenMoveToGround } from '../render3d/coords'
import { buildWorldSnapshot, type PlayerViewState } from '../render3d/snapshot'
import { selectHud, type HudMessageVM, type HudViewModel } from '../ui2/hudViewModel'
import { createPreviewState } from './previewState'
import type { World3D } from '../render3d/World3D'

const MOVE_SPEED_PX = 100
const TARGET_SCAN_SECONDS = 0.12
const MESSAGE_TTL = 14

export type StartMode = 'continue' | 'new' | 'preview'

export class GameController3D {
  state: State
  mode: 'title' | 'play' = 'title'
  preview = false
  /** True while a React modal/overlay owns input; freezes sim + movement. */
  uiOpen = false

  private world: World3D | null = null
  private readonly listeners = new Set<() => void>()
  private hud: HudViewModel
  private readonly keys = new Set<string>()
  private elapsed = 0
  private targetScanIn = 0
  private hudEmitIn = 0
  private message: HudMessageVM | null = null
  private messageExpiresAt = 0
  private toast: string | null = null
  private toastExpiresAt = 0
  private messageId = 0
  private revision = 0
  private promptLabel: string | null = null
  /** Simulation time multiplier; preview freezes the clock at golden hour. */
  private timeScale = 1
  private readonly playerView: PlayerViewState = { facing: 'down', moving: false, airZ: 0 }

  constructor() {
    this.state = newState()
    this.hud = selectHud(this.state, this.transient())
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('pagehide', this.onPageHide)
  }

  // ---- React external store ----
  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  getSnapshot = (): HudViewModel => this.hud

  private transient() {
    return {
      mode: this.mode,
      prompt: this.promptLabel ? { label: this.promptLabel, keyHint: 'E' } : null,
      message: this.message,
      toast: this.toast,
    } as const
  }

  private emit(): void {
    this.hud = selectHud(this.state, this.transient())
    for (const fn of this.listeners) fn()
  }

  // ---- lifecycle ----
  bindWorld(world: World3D): void {
    this.world = world
  }

  start(mode: StartMode): void {
    if (mode === 'preview') {
      this.state = createPreviewState()
      this.preview = true
      this.timeScale = 0
    } else if (mode === 'continue') {
      this.timeScale = 1
      this.state = load() ?? newState()
      this.preview = false
      if (!load()) this.showToast('No saved expedition found — started a new one.')
    } else {
      this.state = newState()
      this.preview = false
      this.timeScale = 1
    }
    this.mode = 'play'
    this.revision++
    this.message = null
    this.promptLabel = null
    this.emit()
  }

  toTitle(): void {
    this.mode = 'title'
    this.keys.clear()
    this.emit()
  }

  /** Persist progress (never for the in-memory preview) and return to title. */
  exitToTitle(): void {
    if (this.mode === 'play' && !this.preview) save(this.state)
    this.toTitle()
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('pagehide', this.onPageHide)
    this.listeners.clear()
  }

  private onPageHide = (): void => {
    if (this.mode === 'play' && !this.preview) save(this.state)
  }

  // ---- input ----
  private static readonly GAME_CODES = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'KeyE', 'Space',
  ])

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.mode !== 'play') return
    const target = e.target as HTMLElement | null
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
    if (GameController3D.GAME_CODES.has(e.code)) e.preventDefault()
    if (e.repeat) return
    this.keys.add(e.code)
    if (e.code === 'KeyE') this.interact()
    if (e.code === 'Escape') this.dismissMessage()
  }

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code)
  }

  /** HUD button / touch action for the primary interaction. */
  interact(): void {
    if (this.mode !== 'play') return
    const target = currentTarget(this.state)
    if (!target) {
      this.showToast('Nothing to interact with here.')
      return
    }
    const text = interact(this.state, target, () => { /* audio cue lands with the audio lane */ })
    this.pushMessage(text || actionLabel(this.state, target), 'Warden’s journal')
    this.revision++
    if (!this.preview) save(this.state)
    this.emit()
  }

  dismissMessage(): void {
    if (this.message) {
      this.message = null
      this.emit()
    }
  }

  showToast(text: string, ttl = 4): void {
    this.toast = text
    this.toastExpiresAt = this.elapsed + ttl
    this.emit()
  }

  pushMessage(text: string, speaker = 'Field log'): void {
    this.messageId++
    this.message = { id: this.messageId, speaker, text }
    this.messageExpiresAt = this.elapsed + MESSAGE_TTL
  }

  /** React overlay gate: clears held keys and pauses the simulation while open. */
  setUiOpen(open: boolean): void {
    this.uiOpen = open
    this.keys.clear()
  }

  /** Inject a state loaded from a save slot (L20 save panel). */
  loadState(next: State): void {
    this.state = next
    this.preview = false
    this.mode = 'play'
    this.revision++
    this.message = null
    this.promptLabel = null
    this.emit()
  }

  // ---- UI-driven colony actions (L19 panels) ----
  /** Build a facility or advance its tier (the build action handles both). */
  build(id: Structure): void {
    this.runAction({ type: 'build', id })
  }

  upgrade(id: Structure): void {
    this.runAction({ type: 'build', id })
  }

  train(crewId: CrewId, skillId: SkillId): void {
    const ok = trainCrew(this.state, crewId, skillId)
    if (ok) this.pushMessage(crewTrainingText(crewId, skillId), 'Crew training')
    else this.showToast('Training not available yet.')
    this.afterAction()
  }

  eat(): void {
    const text = eatCrop(this.state)
    this.pushMessage(text, 'Field pack')
    this.afterAction()
  }

  shareMeal(): void {
    this.runAction({ type: 'meal' } as never)
  }

  private runAction(action: Parameters<typeof interact>[1]): void {
    const text = interact(this.state, action)
    if (text) this.pushMessage(text, 'Colony')
    this.afterAction()
  }

  private afterAction(): void {
    this.revision++
    if (!this.preview) save(this.state)
    this.emit()
  }

  // ---- per-frame simulation ----
  frame(dt: number): void {
    if (this.mode !== 'play' || this.uiOpen) return
    this.elapsed += dt

    this.updateMovement(dt)

    // The real game advances 6 in-game minutes per real second; the visual
    // preview freezes the clock so the golden-hour showcase stays lit.
    if (this.timeScale > 0) tick(this.state, dt * this.timeScale)

    this.targetScanIn -= dt
    if (this.targetScanIn <= 0) {
      this.targetScanIn = TARGET_SCAN_SECONDS
      this.updatePrompt()
    }

    if (this.message && this.elapsed > this.messageExpiresAt) this.message = null
    if (this.toast && this.elapsed > this.toastExpiresAt) this.toast = null

    const snap = buildWorldSnapshot(this.state, this.playerView, this.revision)
    this.world?.sync(snap, dt)

    this.hudEmitIn -= dt
    if (this.hudEmitIn <= 0) {
      this.hudEmitIn = 0.12
      this.emit()
    }
  }

  private updateMovement(dt: number): void {
    const k = this.keys
    const ix = Number(k.has('KeyD') || k.has('ArrowRight')) - Number(k.has('KeyA') || k.has('ArrowLeft'))
    // Screen-up is W / ArrowUp (positive iy).
    const iy = Number(k.has('KeyW') || k.has('ArrowUp')) - Number(k.has('KeyS') || k.has('ArrowDown'))

    if (ix === 0 && iy === 0) {
      this.playerView.moving = false
      return
    }

    if (Math.abs(ix) >= Math.abs(iy)) this.playerView.facing = ix > 0 ? 'right' : 'left'
    else this.playerView.facing = iy > 0 ? 'up' : 'down'

    const dir = screenMoveToGround(ix, iy)
    const step = MOVE_SPEED_PX * dt
    const dx = dir.x * step
    const dy = dir.z * step // ground Z maps to simulation Y

    const s = this.state
    if (canOccupy(s, s.x + dx, s.y)) s.x += dx
    if (canOccupy(s, s.x, s.y + dy)) s.y += dy

    this.playerView.moving = true

    const discovered = discover(s)
    if (discovered) this.showToast(discovered, 5)
  }

  private updatePrompt(): void {
    const target = currentTarget(this.state)
    if (!target) {
      if (this.promptLabel !== null) {
        this.promptLabel = null
      }
      return
    }
    const action = fieldAction(this.state, undefined, target)
    this.promptLabel = action?.label ?? actionLabel(this.state, target)
  }
}
