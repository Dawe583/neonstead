import type { Zone } from '../data/world'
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
  storyTarget,
  world,
  type State,
} from '../systems/state'
import type { CrewId, Structure } from '../data/colony'
import type { SkillId } from '../data/skills'
import { INTERIORS, ROOM_SPAWN } from '../data/interiors'
import { canOccupyInterior, leavingInterior, enteringInterior, exteriorDoor } from '../systems/interiors'
import { loadSettings } from '../systems/settings'
import { bindingLabel, inputActions, normalizeKeyEvent } from '../systems/input'
import { GameAudio } from '../systems/audio'
import { fieldAction, type RoomVisit } from '../systems/fieldAction'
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
  private bindings = loadSettings().bindings
  private elapsed = 0
  private room?: RoomVisit
  private readonly audio = new GameAudio()
  private jumpTime = 0
  private autosave = 0
  private drag = { x: 0, y: 0 }

  steer(x: number, y: number) {
    this.drag = this.uiOpen ? { x: 0, y: 0 } : { x, y }
  }

  private clearInput = () => {
    this.keys.clear()
    this.steer(0, 0)
  }

  private resetVisit() {
    this.room = undefined
    this.jumpTime = this.autosave = this.targetScanIn = 0
    this.playerView.airZ = 0
    this.playerView.moving = false
    this.clearInput()
    void this.audio.unlock()
  }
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
    window.addEventListener('blur', this.clearInput)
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
      prompt: this.promptLabel ? { label: this.promptLabel, keyHint: bindingLabel(this.bindings.action) } : null,
      message: this.message,
      toast: this.toast,
    } as const
  }

  private emit(): void {
    this.hud = selectHud(this.state, this.transient())
    if (this.room) {
      this.hud.zoneName = INTERIORS[this.room.id].name
      this.hud.weatherLabel = 'Sheltered'
      this.hud.weatherKind = 'clear'
    }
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
    this.resetVisit()
    this.mode = 'play'
    this.revision++
    this.message = null
    this.promptLabel = null
    this.emit()
  }

  toTitle(): void {
    this.mode = 'title'
    this.world = null
    this.clearInput()
    this.emit()
  }

  /** Persist progress (never for the in-memory preview) and return to title. */
  exitToTitle(): void {
    if (this.mode === 'play' && !this.preview) save(this.state)
    this.toTitle()
  }

  dispose(): void {
    window.removeEventListener('blur', this.clearInput)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('pagehide', this.onPageHide)
    this.listeners.clear()
  }

  private onPageHide = (): void => {
    if (this.mode === 'play' && !this.preview) save(this.state)
  }

  // ---- input ----
  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.mode !== 'play' || this.uiOpen || e.defaultPrevented) return
    const target = e.target as HTMLElement | null
    if (target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return
    const key = normalizeKeyEvent(e)
    if (!key) return
    const action = inputActions.find((a) => this.bindings[a] === key)
    if (action === 'menu') return
    if (!action && !e.code.startsWith('Arrow')) return
    e.preventDefault()
    if (e.repeat) return
    this.keys.add(key)
    if (action === 'jump' && !this.jumpTime) this.jumpTime = 0.54
    if (action === 'action') this.interact()
    if (action === 'food') this.eat()
    if (action === 'meal') this.shareMeal()
  }

  private onKeyUp = (e: KeyboardEvent): void => {
    const key = normalizeKeyEvent(e)
    if (key) this.keys.delete(key)
  }

  /** HUD button / touch action for the primary interaction. */
  interact(): void {
    if (this.mode !== 'play' || this.uiOpen) return
    const command = fieldAction(this.state, this.room, this.room ? undefined : currentTarget(this.state))
    if (!command) return this.showToast('Nothing to interact with here.')
    if (command.kind === 'enter') {
      this.room = { id: command.id, point: { ...ROOM_SPAWN } }
      this.showToast(INTERIORS[command.id].name)
    } else if (command.kind === 'exit') {
      this.leaveRoom()
    } else if (command.kind === 'watch' && this.room) {
      this.room.watch = command.next
      if (command.wait !== undefined) this.state.time = command.wait
      this.pushMessage(command.line, 'Keep the Door')
    } else if (command.kind === 'supper' && this.room) {
      this.room.supper = command.next
      this.pushMessage(command.line, INTERIORS.galley.name)
    } else if (command.kind === 'station' || command.kind === 'outside') {
      const action = command.kind === 'station' ? command.action : command.target
      const text = interact(this.state, action, (cue) => this.audio.play(cue))
      if (
        this.room &&
        action.type === 'galley' &&
        action.id === 'bell' &&
        this.state.caravan.requests.tobin === 'done'
      ) {
        this.room.supper = 'join'
      }
      if (!this.room) this.world?.burstAtPixels(this.state.x, this.state.y)
      this.pushMessage(text || command.label, this.room ? INTERIORS[this.room.id].name : 'Warden’s journal')
    }
    this.updatePrompt()
    this.afterAction()
  }

  private leaveRoom() {
    if (!this.room) return
    const door = exteriorDoor(this.room.id)
    this.state.x = door.x
    this.state.y = door.y + 6
    this.room = undefined
    this.clearInput()
    this.targetScanIn = 0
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
    if (!open) {
      const settings = loadSettings()
      this.bindings = settings.bindings
      if (settings.volume !== this.audio.volume) this.audio.setVolume(settings.volume)
      if (settings.musicVolume !== this.audio.musicVolume) this.audio.setMusicVolume(settings.musicVolume)
      if (settings.effectsVolume !== this.audio.effectsVolume) this.audio.setEffectsVolume(settings.effectsVolume)
    }
    this.audio.maskMusic('overlay', open)
    this.clearInput()
  }

  /** Inject a state loaded from a save slot (L20 save panel). */
  loadState(next: State): void {
    this.timeScale = 1
    this.state = next
    this.preview = false
    this.resetVisit()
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

  travel(zone: Zone): void {
    if (this.room) return this.showToast('Step outside before using the road beacon.')
    this.pushMessage(interact(this.state, { type: 'travel', zone }, cue => this.audio.play(cue)), 'Road beacon')
    this.updatePrompt()
    this.afterAction()
  }

  shareMeal(): void {
    this.runAction({ type: 'meal' })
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
    this.audio.update()

    this.jumpTime = Math.max(0, this.jumpTime - dt)
    this.playerView.airZ = 16 * Math.sin((Math.PI * this.jumpTime) / 0.54)
    this.updateMovement(dt)
    this.autosave += dt
    if (this.autosave >= 20 && !this.preview) {
      save(this.state)
      this.autosave = 0
    }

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
    this.world?.sync(snap, dt, this.room)

    this.hudEmitIn -= dt
    if (this.hudEmitIn <= 0) {
      this.hudEmitIn = 0.12
      this.emit()
    }
  }

  private updateMovement(dt: number): void {
    const k = this.keys
    const keyX =
      Number(k.has(this.bindings.right) || k.has('RIGHT')) - Number(k.has(this.bindings.left) || k.has('LEFT'))
    // Screen-up is W / ArrowUp (positive iy).
    const keyY =
      Number(k.has(this.bindings.up) || k.has('UP')) - Number(k.has(this.bindings.down) || k.has('DOWN'))

    const ix = keyX || keyY ? keyX : this.drag.x
    const iy = keyX || keyY ? keyY : this.drag.y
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
    if (this.room) {
      const { id, point } = this.room
      if (canOccupyInterior(id, point.x + dx, point.y)) point.x += dx
      if (canOccupyInterior(id, point.x, point.y + dy)) point.y += dy
      this.playerView.moving = true
      if (leavingInterior(point)) this.leaveRoom()
      return
    }
    const before = { x: s.x, y: s.y }
    if (canOccupy(s, s.x + dx, s.y)) s.x += dx
    if (canOccupy(s, s.x, s.y + dy)) s.y += dy

    this.playerView.moving = true

    const door = enteringInterior(s, before)
    if (door) {
      this.room = { id: door, point: { ...ROOM_SPAWN } }
      this.clearInput()
      this.targetScanIn = 0
      this.showToast(INTERIORS[door].name)
    }
    const discovered = discover(s)
    if (discovered) this.showToast(discovered, 5)
  }

  private updatePrompt(): void {
    const target = this.room ? undefined : currentTarget(this.state)
    const command = fieldAction(this.state, this.room, target)
    const marker = target ?? storyTarget(this.state)
    this.world?.markTarget(command?.kind === 'enter' ? exteriorDoor(command.id) : marker && world(marker))
    this.promptLabel = command?.label ?? null
  }
}
