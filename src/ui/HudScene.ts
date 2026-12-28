import { footwayOpen, footwayTiles } from '../systems/shoreSurvey'
import Phaser from 'phaser'
import { CREW, FACILITIES, ITEMS, STRUCTURES, crewOrder, facilityOrder, structureOrder, tierLabel } from '../data/colony'
import type { CrewId, Item, Structure } from '../data/colony'
import { SITES, siteIds } from '../data/expedition'
import { SKILLS, skillBranches } from '../data/skills'
import { CHAPTERS, FIRST_JOURNAL, NIGHT_LINE } from '../data/story'
import type { Chapter } from '../data/story'
import { HEIGHT, WIDTH, ZONES, isRoad, terrain, zoneAt, type Zone } from '../data/world'
import { PORTRAIT_SIZE, drawPortrait } from '../entities/portraits'
import type { ColonyScene, ColonyUI } from '../scenes/ColonyScene'
import type { GameAudio } from '../systems/audio'
import { weatherAt } from '../systems/weather'
import { activeHint, hintMessage } from '../systems/hints'
import type { HintId } from '../systems/hints'
import { bindingLabel, defaultBindings, inputActions, normalizeKeyEvent, rebindAction } from '../systems/input'
import type { InputAction } from '../systems/input'
import { filterJournalEntries, journalEntries, journalFilterCounts, journalFilters } from '../systems/journal'
import { translate } from '../systems/i18n'
import type { TranslationKey } from '../systems/i18n'
import { portableSaveFilename } from '../systems/saveFiles'
import { loadSettings, reducedMotionActive, storeSettings } from '../systems/settings'
import type { MotionSetting } from '../systems/settings'
import { TILE, canAfford, chapter, colonyUnlocked, colonyVitals, constructionEnergy, crewLevel, crewSkillPoints, crewSkillStatus, formatCost, itemDisplayName, chapterText, crewRole, maxEnergy, newState, nextTier, nightLineOpen, objective, playerLevel, projectCost, reservesShelterAlloy, skillLevel, skillPoints, storyTarget, structureDisplayName, structureTier, travelDestinations, travelRoutePreview, travelTimeMinutes } from '../systems/state'
import { PORTABLE_SAVE_MAX_BYTES, checkAutosave, exportSlot, hasSlotBackup, importSlot, listSlots, loadSlot, restoreSlotBackup, saveSlot } from '../systems/state'
import type { FieldPrompt } from '../systems/fieldAction'
import type { State } from '../systems/state'
import { FieldPointer } from './fieldPointer'
import { fieldLayout, fieldPage, fieldRows, hudShadowOffset, raisedDepthRects, recessedDepthRects } from './fieldReadout'
import type { DepthRect } from './fieldReadout'
import { contains, escapeAction, hudLayout, initialCollapsedPanels, patrolMarker, routeMarkerLegend } from './hudLayout'
import type { Bounds, Overlay } from './hudLayout'
import { hudKey } from './hudKey'
import { sectorAtlas, sectorCard, sectorProgress } from './sectorMap'
import { mergeOccupiedCells, occupiedCellsInRegions } from './hudCells'
import type { CanvasCell } from './hudCells'
import { APP_VERSION } from '../version'
import { IDLE_FRAME } from '../entities/sprites'
import { paintMasthead, paintTitleAction, paintVista } from './titleArt'
import { PLATE, titleLayout } from './titleLayout'

declare global {
  interface Window {
    neonstead?: { fullscreen(): void; quit(): void }
  }
}

const bodyFont = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
const pixelFont = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
const ink = '#f5e9dd'
const muted = '#c5bac9'
const mint = '#aeeed4'
const gold = '#ffc890'
const line = '#67566b'
const hotbar: Item[] = ['alloy', 'circuit', 'seed', 'crop', 'emberSeed', 'emberRoot']
const pad = (value: number) => String(value).padStart(2, '0')

type Control = { box: Bounds; key?: string; run(confirmation?: KeyboardEvent): void }
type FieldMessage = { text: string; name: string; portrait?: CrewId; page?: number }
type HudCell = CanvasCell & {
  gridX: number
  gridY: number
  left: number
  top: number
  right: number
  bottom: number
}

export class HudScene extends Phaser.Scene implements ColonyUI {
  private colony!: ColonyScene
  private texture?: Phaser.Textures.CanvasTexture
  private cells: HudCell[] = []
  private gridColumns = 0
  private cellSize = 16
  private drawnRegions: Bounds[] = []
  private vignetteRegions: Bounds[] = []
  private mesh?: Phaser.GameObjects.Mesh
  private canvasHud?: Phaser.GameObjects.Image
  private playerMarker!: Phaser.GameObjects.Image
  private playerMarkerMap?: { x: number; y: number; scale: number }
  private clockText!: Phaser.GameObjects.Text
  private clockBox?: { x: number; y: number }
  private clockValue = ''
  private messageText!: Phaser.GameObjects.Text
  private messageTextBox?: { x: number; y: number; text: string }
  private occupancyKey = ''
  private hudCoverage = 0
  private map!: HTMLCanvasElement
  private vignette!: HTMLCanvasElement
  private titlePlate!: HTMLImageElement
  private lamp!: Phaser.GameObjects.Image
  private fire!: Phaser.GameObjects.Image
  private portraits = new Map<CrewId, HTMLCanvasElement>()
  private ctx!: CanvasRenderingContext2D
  private layout!: ReturnType<typeof hudLayout>
  private reducedMotionMedia?: MediaQueryList
  private state?: State
  private location?: string
  private prompt?: FieldPrompt
  private overlay?: Overlay = 'title'
  private fieldMessage?: FieldMessage
  private titleNotice?: TranslationKey
  private archiveNotice?: string
  private revealStart = 0
  private revealCount = 0
  private endingChapter?: Chapter
  private endingStory?: string
  private readonly chapterTriggers = new WeakSet<KeyboardEvent>()
  private selectedCrew: CrewId = 'kael'
  private selectedFacility: Structure = 'habitat'
  private journalPage = 0
  private journalFilter: (typeof journalFilters)[number] = 'all'
  private controls: Control[] = []
  private focus = -1
  private touch = window.matchMedia('(pointer: coarse)').matches
  private contact = new FieldPointer()
  private fieldPanels: Bounds[] = []
  private steeringCue?: Phaser.GameObjects.Graphics
  private renderScale = 1
  private collapsedPanels = new Set<string>()
  private hudHidden = false
  private photoMode = false
  private lastHudKey?: string
  private capturingBinding?: InputAction

  constructor(private saved: State | null, private audio: GameAudio, private firstPaint?: () => void) {
    super({ key: 'hud', active: true })
  }

  refresh() {
    this.paint()
  }

  bind(colony: ColonyScene) {
    this.colony = colony
    try {
      const serialized = localStorage.getItem('neonstead-hud')
      this.collapsedPanels = initialCollapsedPanels(serialized)
      const stored = JSON.parse(serialized ?? '{}')
      this.hudHidden = Boolean(stored.hidden)
    } catch { /* fresh or unreadable preferences */ }
  }

  private storePanels() {
    try {
      localStorage.setItem('neonstead-hud', JSON.stringify({ collapsed: [...this.collapsedPanels], hidden: this.hudHidden }))
    } catch { /* storage unavailable */ }
  }

  private toggleHud() {
    this.hudHidden = !this.hudHidden
    this.storePanels()
    this.paint()
  }

  private togglePhoto(open = !this.photoMode) {
    if (this.photoMode === open) return
    this.photoMode = open
    this.colony.photo(open)
    // The world kept running. Cache the field we are about to draw on exit.
    if (!open && this.state) this.lastHudKey = this.fieldKey(this.state)
    this.paint()
  }

  private addOverlay(texture: Phaser.Textures.CanvasTexture) {
    // Phaser's Mesh renderer is a no-op on Canvas. Draw the same painted
    // texture in the same display-list position, below text and markers.
    if (this.game.renderer.type === Phaser.CANVAS) {
      this.canvasHud = this.add.image(0, 0, texture).setOrigin(0)
      return
    }
    this.mesh = this.add.mesh(0, 0, texture)
    this.mesh.hideCCW = false
    this.mesh.setVisible(false)
  }

  create() {
    this.texture = this.textures.createCanvas('hud-overlay', 1, 1)!
    this.texture.setFilter(Phaser.Textures.FilterMode.LINEAR)
    this.addOverlay(this.texture)
    this.messageText = this.add.text(0, 0, '', {
      fontFamily: bodyFont,
      fontSize: '14px',
      color: ink,
      lineSpacing: 5,
    }).setOrigin(0, 0).setVisible(false)
    this.clockText = this.add.text(0, 0, '', {
      fontFamily: bodyFont,
      fontSize: '13px',
      fontStyle: '650',
      color: ink,
    }).setOrigin(0, 0).setVisible(false)
    const markerTexture = this.textures.createCanvas('hud-player-marker', 18, 16)!
    markerTexture.setFilter(Phaser.Textures.FilterMode.LINEAR)
    const markerCtx = markerTexture.getContext()
    const markerDiamond = (color: string, size: number) => {
      markerCtx.fillStyle = color
      const widths = [2, 6, 10, 6, 2]
      widths.forEach((width, row) => markerCtx.fillRect(9 - width * size / 2, 8 - 4 * size + row * 2 * size, width * size, 2 * size))
    }
    markerDiamond('#354249', 1.35)
    markerDiamond('#dffef3', .72)
    markerTexture.refresh()
    this.playerMarker = this.add.image(0, 0, markerTexture).setOrigin(.5).setVisible(false)
    this.ctx = this.texture.getContext()
    this.titlePlate = new Image()
    this.titlePlate.onload = () => { if (this.onTitle()) this.paint() }
    this.titlePlate.src = new URL('./art/ember-flats.png', import.meta.url).href
    const glow = this.textures.createCanvas('title-lantern', 32, 32)!
    const brush = glow.getContext()
    const bloom = brush.createRadialGradient(16, 16, 0, 16, 16, 16)
    bloom.addColorStop(0, '#fff')
    bloom.addColorStop(.25, '#ffffff70')
    bloom.addColorStop(1, '#ffffff00')
    brush.fillStyle = bloom
    brush.fillRect(0, 0, 32, 32)
    glow.refresh()
    const light = (tint: number) => this.add.image(0, 0, glow).setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setVisible(false)
    this.lamp = light(0xff6742)
    this.fire = light(0xff9638)
    this.map = this.buildMap()
    this.vignette = this.buildVignette()
    for (const id of crewOrder) {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = PORTRAIT_SIZE
      drawPortrait(canvas, id)
      this.portraits.set(id, canvas)
    }
    this.steeringCue = this.add.graphics().setDepth(-1).setVisible(false)
    this.resize()
    this.scale.on(Phaser.Scale.Events.RESIZE, this.resize, this)
    this.game.events.on(Phaser.Core.Events.BLUR, this.cancelPointer, this)
    this.game.events.on(Phaser.Core.Events.HIDDEN, this.cancelPointer, this)
    // A browser can end implicit pointer capture before Phaser delivers touchend.
    // Only cancel steering on capture loss; normal taps still need their release.
    const lost = (event: PointerEvent) => {
      if (!event.isPrimary || event.pointerType !== 'touch') return
      if (event.type === 'pointercancel' || this.contact.origin) this.cancelPointer()
    }
    this.game.canvas.addEventListener('pointercancel', lost)
    this.game.canvas.addEventListener('lostpointercapture', lost)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.resize, this)
      this.game.events.off(Phaser.Core.Events.BLUR, this.cancelPointer, this)
      this.game.events.off(Phaser.Core.Events.HIDDEN, this.cancelPointer, this)
      this.game.canvas.removeEventListener('pointercancel', lost)
      this.game.canvas.removeEventListener('lostpointercapture', lost)
      this.contact.reset()
      this.steeringCue = undefined
      this.titlePlate.onload = null
      glow.destroy()
      this.texture?.destroy()
      this.texture = undefined
      this.mesh = undefined
      this.canvasHud = undefined
    })
    this.bindInput()
  }

  private bindInput() {
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      const hit = this.hit(pointer)
      const key = this.controls[hit]?.key
      // A missed release must not let a new press inherit the same pointer's hold.
      if (this.overlay === 'confirm') this.contact.reset('confirm.replace', pointer.id)
      if (key === 'confirm.replace' && (!pointer.primaryDown || (!pointer.wasTouch && pointer.buttons !== 1))) return
      // Reject overlap at press time, even if the binding is released first.
      if ((key === 'food' || key === 'meal') && this.colony.packKeyDown(key)) return
      const { scale } = this.layout
      const canWalk = pointer.wasTouch && this.colony.acceptsMovement &&
        !this.fieldPanels.some(box => contains(box, pointer.x / scale, pointer.y / scale))
      // New and Replace share a box. Use this event, not Phaser's cached downTime.
      const holdUntil = key === 'confirm.replace' ? pointer.event.timeStamp + 1000 : undefined
      this.contact.down(pointer.id, pointer.x, pointer.y, hit, key, canWalk, holdUntil)
      if (this.focus >= 0 || this.touch !== pointer.wasTouch) {
        this.touch = pointer.wasTouch
        this.focus = -1
        this.paint()
      }
    })
    this.input.on(Phaser.Input.Events.POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      const hit = pointer.wasCanceled ? -1 : this.hit(pointer)
      const control = this.controls[hit]
      if (this.contact.up(pointer.id, hit, control?.key, pointer.event.timeStamp)) {
        if (control.key !== 'confirm.replace' || !pointer.isDown) control.run()
      }
      if (!this.contact.origin) this.steeringCue?.setVisible(false)
    })
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, (pointer: Phaser.Input.Pointer) => {
      this.contact.up(pointer.id, -1)
      if (!this.contact.origin) this.steeringCue?.setVisible(false)
    })
    this.input.on(Phaser.Input.Events.GAME_OUT, () => this.contact.reset('confirm.replace'))
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      if (this.overlay === 'confirm' && this.controls[this.hit(pointer)]?.key !== 'confirm.replace') {
        this.contact.reset('confirm.replace', pointer.id)
      }
      if (!pointer.wasTouch) {
        this.game.canvas.style.cursor = this.hit(pointer) >= 0 ? 'pointer' : 'default'
        return
      }
      const ratio = this.scale.gameSize.width / window.innerWidth
      this.contact.move(pointer.id, pointer.x, pointer.y, ratio)
      this.drawSteeringCue(ratio)
    })
    // Phaser may replay the same queued keydown when Shift+Tab spans a slow frame.
    // Move focus or turn a page once per event, not once per queue scan.
    const handledKeys = new WeakSet<KeyboardEvent>()
    this.input.keyboard!.on('keydown', (event: KeyboardEvent) => {
      if (handledKeys.has(event)) return
      handledKeys.add(event)
      if (this.touch) {
        this.touch = false
        this.paint()
      }
      this.key(event)
    })
  }

  get walkDirection() {
    return this.contact.direction
  }

  cancelPointer(only?: 'food' | 'meal') {
    if (this.contact.reset(only)) this.steeringCue?.setVisible(false)
  }

  private drawSteeringCue(ratio: number) {
    const { origin, direction: { x, y } } = this.contact
    const cue = this.steeringCue
    if (!cue || !origin) return
    cue.setVisible(Boolean(x || y))
    if (!x && !y) return
    // A single transient compass, independent of the full-screen HUD texture.
    const radius = 25 * ratio
    const offset = radius / Math.hypot(x, y)
    cue.clear().setPosition(origin.x, origin.y)
    cue.fillStyle(0x171421, .64).fillCircle(0, 0, radius)
    cue.lineStyle(2 * ratio, 0xffc890, .9).strokeCircle(0, 0, radius)
    cue.lineStyle(3 * ratio, 0xffedcd).lineBetween(0, 0, x * offset, y * offset)
    cue.fillStyle(0xaeeed4).fillCircle(x * offset, y * offset, 6 * ratio)
  }

  private fieldKey(s: State) {
    return hudKey(s) + '|' + (this.location ?? '') + '|' + (this.prompt?.key ?? '')
  }

  updateHud(s: State, location?: string, prompt?: FieldPrompt) {
    this.prompt = prompt
    this.state = s
    this.location = location
    this.syncClockText()
    this.syncPlayerMarker()
    // Photo's controls do not depend on world state; explicit paints still run.
    if (this.photoMode && !this.overlay) return
    const key = this.fieldKey(s)
    if (key === this.lastHudKey) return
    this.lastHudKey = key
    this.paint()
  }

  message(text: string, name = 'Field log', portrait?: CrewId) {
    this.fieldMessage = { text, name, portrait }
    this.revealStart = this.time.now
    this.revealCount = 0
    this.paint()
  }

  private t(key: TranslationKey, values: Record<string, string | number> = {}) {
    return translate(loadSettings().language, key, values)
  }

  private motionReduced() {
    this.reducedMotionMedia ??= window.matchMedia('(prefers-reduced-motion: reduce)')
    return reducedMotionActive(loadSettings().motion, this.reducedMotionMedia)
  }

  private revealedText(text: string) {
    if (this.motionReduced() || !this.fieldMessage) return text
    const count = Math.floor((this.time.now - this.revealStart) / 16)
    if (count >= text.length) return text
    const shown = text.slice(0, count)
    return shown + '░'.repeat(Math.min(1, text.length - count))
  }

  private onTitle() {
    return this.overlay === 'title' || this.overlay === 'confirm'
  }

  get coversWorld() {
    const plate = this.canvasHud
    if (!plate?.visible || plate.alpha !== 1 || !this.state || !this.onTitle() || loadSettings().quality !== 'fast') return false
    // paintVista fills the entire title texture. Phaser rounds the camera
    // origin on odd backing sizes, leaving an edge of the world exposed.
    const { width, height } = this.game.canvas
    return width > 0 && height > 0 && width % 2 === 0 && height % 2 === 0
      && width === this.scale.gameSize.width && height === this.scale.gameSize.height
      && plate.displayWidth >= width && plate.displayHeight >= height
  }

  update(time: number) {
    // Animate two tiny additive sprites, not a full-screen CanvasTexture upload.
    if (this.onTitle()) {
      const t = this.motionReduced() ? 0 : time
      this.lamp.setAlpha(.2 + .75 * Math.max(0, Math.sin(t / 490)) ** 6)
      this.fire.setAlpha(.39 + .08 * Math.sin(t / 122) + .05 * Math.sin(t / 73))
    }
    const msg = this.fieldMessage
    const end = this.messageTextBox?.text.length ?? 0
    if (!msg || msg.page !== undefined || this.revealCount >= end) return
    const count = this.motionReduced() ? end : Math.min(end, Math.floor((time - this.revealStart) / 16))
    if (count === this.revealCount) return
    if (count < end && count % 3 === 0) this.audio.play('blip')
    this.revealCount = count
    // The typewriter only changes the small Phaser text layer. Repainting the
    // full-screen HUD texture here used to re-rasterize and reupload the whole
    // bitmap twice per glyph tick.
    if (count % 2 === 0 || count === end) this.syncMessageText()
  }

  ending(chapter: Chapter, trigger?: KeyboardEvent, story?: string) {
    // Phaser sends this same keydown to the HUD after the field has opened the card.
    if (trigger) this.chapterTriggers.add(trigger)
    this.endingChapter = chapter
    this.endingStory = story
    this.fieldMessage = undefined
    this.show('ending')
  }

  private resize() {
    const { width, height } = this.scale.gameSize
    if (!width || !height) return
    const renderPixelRatio = window.innerWidth ? width / window.innerWidth : 1
    this.layout = hudLayout(width, height, Math.max(1, renderPixelRatio), loadSettings().hudScale)
    // Keep the pixel-font HUD at logical resolution and let the nearest-neighbor
    // mesh upscale it. This preserves the intended pixel-art look while avoiding
    // repeated HiDPI canvas rasterization and full-bitmap GPU uploads during
    // typewriter, clock and minimap refreshes.
    let renderScale = 1
    const maxPixels = 4096 * 2304
    const pixels = this.layout.w * renderScale * this.layout.h * renderScale
    if (pixels > maxPixels) renderScale = Math.max(1, Math.sqrt(maxPixels / (this.layout.w * this.layout.h)))
    this.renderScale = renderScale
    this.texture!.setSize(Math.round(this.layout.w * this.renderScale), Math.round(this.layout.h * this.renderScale))
    this.rebuildCells()
    this.cancelPointer()
    this.paint()
  }

  private markRegion({ x, y, w, h }: Bounds, padding = 1) {
    if (w <= 0 || h <= 0) return
    this.drawnRegions.push({ x: x - padding, y: y - padding, w: w + padding * 2, h: h + padding * 2 })
  }

  private rebuildCells() {
    if (!this.texture || !this.layout) return
    this.cells = []
    this.occupancyKey = ''
    if (!this.mesh) {
      // CanvasTexture.setSize updates the base frame, not its Image. Keep
      // image pixels aligned with hit-testing even when the layout rounds up.
      this.canvasHud?.setSizeToFrame().setScale(this.layout.scale / this.renderScale)
      this.hudCoverage = 1
      return
    }
    const size = this.cellSize
    for (let y = 0; y < this.layout.h; y += size) {
      for (let x = 0; x < this.layout.w; x += size) {
        const x0 = Math.max(0, Math.floor(x * this.renderScale))
        const y0 = Math.max(0, Math.floor(y * this.renderScale))
        const x1 = Math.min(this.texture.width, Math.ceil(Math.min(x + size, this.layout.w) * this.renderScale))
        const y1 = Math.min(this.texture.height, Math.ceil(Math.min(y + size, this.layout.h) * this.renderScale))
        if (x1 <= x0 || y1 <= y0) continue
        this.cells.push({
          x0, y0, x1, y1,
          gridX: Math.floor(x / size), gridY: Math.floor(y / size),
          left: x, top: y,
          right: Math.min(x + size, this.layout.w),
          bottom: Math.min(y + size, this.layout.h),
        })
      }
    }
    this.gridColumns = Math.ceil(this.layout.w / size)
    const { width, height } = this.scale.gameSize
    this.mesh.setSize(width, height)
    this.mesh.setOrtho(width, height)
    this.mesh.setPosition(width / 2, height / 2)
    this.mesh.clear()
    this.mesh.setVisible(false)
  }

  private structuralOccupancyKey() {
    const hint = this.state ? activeHint(this.state, loadSettings().dismissedHints) : undefined
    return [
      this.layout?.w, this.layout?.h, this.renderScale,
      this.overlay ?? 'play', [...this.collapsedPanels].sort().join(','),
      this.hudHidden, this.photoMode,
      this.state?.discovered.length, this.state?.structures.includes('relay'),
      this.fieldMessage ? `${this.fieldMessage.name}|${this.fieldMessage.portrait ?? ''}|${this.fieldMessage.text}` : '',
      Boolean(this.prompt), this.touch, hint ?? '', this.location ?? '',
    ].join('|')
  }

  private updateCellVisibility() {
    if (!this.mesh || !this.texture || !this.cells.length) return
    const texture = this.texture
    const centerX = this.mesh.width / 2
    const centerY = this.mesh.height / 2
    const scale = this.layout.scale
    const vertices: number[] = []
    const uvs: number[] = []
    const indices: number[] = []
    const addQuad = (cell: Pick<HudCell, 'x0' | 'y0' | 'x1' | 'y1' | 'left' | 'top' | 'right' | 'bottom'>) => {
      const base = vertices.length / 2
      const left = cell.left * scale - centerX
      const right = cell.right * scale - centerX
      const top = centerY - cell.top * scale
      const bottom = centerY - cell.bottom * scale
      vertices.push(left, top, right, top, left, bottom, right, bottom)
      const u0 = cell.x0 / texture.width
      const u1 = cell.x1 / texture.width
      const v0 = cell.y0 / texture.height
      const v1 = cell.y1 / texture.height
      uvs.push(u0, v0, u1, v0, u0, v1, u1, v1)
      indices.push(base, base + 2, base + 1, base + 2, base + 3, base + 1)
    }

    // The opening plate is opaque edge-to-edge; gameplay uses sparse cells.
    if (this.onTitle()) {
      if (this.occupancyKey === 'title') return
      this.occupancyKey = 'title'
      this.hudCoverage = 1
      this.mesh.clear()
      addQuad({
        x0: 0, y0: 0, x1: texture.width, y1: texture.height,
        left: 0, top: 0, right: this.layout.w, bottom: this.layout.h,
      })
      this.mesh.addVertices(vertices, uvs, indices)
      this.mesh.setVisible(true)
      return
    }

    // Gameplay HUD geometry is stable between structural changes. Avoid reading
    // back the large canvas for every typewriter tick or clock refresh.
    const structuralKey = this.structuralOccupancyKey()
    if (structuralKey === this.occupancyKey) return
    this.occupancyKey = structuralKey
    const visible = occupiedCellsInRegions(this.cells, this.gridColumns, this.drawnRegions, this.cellSize)
    this.mesh.clear()
    const merged = mergeOccupiedCells(this.cells, visible, this.gridColumns)
    this.hudCoverage = merged.reduce((total, cell) => total + (cell.right - cell.left) * (cell.bottom - cell.top), 0) / (this.layout.w * this.layout.h)
    for (const cell of merged) addQuad(cell)
    if (!indices.length) {
      this.mesh.setVisible(false)
      return
    }
    this.mesh.addVertices(vertices, uvs, indices)
    this.mesh.setVisible(true)
  }

  private hit(pointer: Phaser.Input.Pointer) {
    const { scale } = this.layout
    return this.controls.findIndex(({ box }) => contains(box, pointer.x / scale, pointer.y / scale))
  }

  ownsConfirm(event: KeyboardEvent) {
    if (this.overlay === 'ending' && this.chapterTriggers.has(event)) return false
    const target = this.focus < 0 && this.overlay ? 0 : this.focus
    return (event.key === 'Enter' || event.key === ' ') && !event.repeat && !event.altKey && Boolean(this.controls[target])
  }

  private key(event: KeyboardEvent) {
    const { key } = event
    if (this.capturingBinding) {
      const captured = normalizeKeyEvent(event)
      if (captured) {
        const settings = loadSettings()
        storeSettings({ ...settings, bindings: rebindAction(settings.bindings, this.capturingBinding, captured) })
        this.colony.rebindInput()
      }
      this.capturingBinding = undefined
      this.paint()
      event.preventDefault()
      return
    }
    // A held title or archive press must not overwrite progress after keyboard takeover.
    if ((this.overlay === 'saves' || this.onTitle()) && (key === 'Tab' || this.ownsConfirm(event))) this.cancelPointer()
    // Tab can open the field menu, but inside any overlay it navigates.
    // Escape remains available to leave the menu after rebinding.
    const navigating = key === 'Tab' && this.overlay !== undefined
    if (!window.neonstead && !event.repeat && (key === 'F11' || (key === 'Enter' && event.altKey))) {
      if (this.scale.isFullscreen) this.scale.stopFullscreen()
      else this.scale.startFullscreen()
    } else if (this.photoMode && key === 'ArrowLeft' && !event.repeat) {
      this.colony.photoPanFrame('left')
    } else if (this.photoMode && key === 'ArrowRight' && !event.repeat) {
      this.colony.photoPanFrame('right')
    } else if (this.photoMode && key === 'ArrowUp' && !event.repeat) {
      this.colony.photoPanFrame('up')
    } else if (this.photoMode && key === 'ArrowDown' && !event.repeat) {
      this.colony.photoPanFrame('down')
    } else if (this.photoMode && (key === '+' || key === '=') && !event.repeat) {
      this.colony.photoFrame('in')
    } else if (this.photoMode && (key === '-' || key === '_') && !event.repeat) {
      this.colony.photoFrame('out')
    } else if (this.photoMode && key === '0' && !event.repeat) {
      this.colony.photoFrame('reset')
    } else if (this.photoMode && (key === 'Escape' || key === 'F8') && !event.repeat) {
      this.togglePhoto(false)
    } else if (key === 'F8' && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey && !this.overlay) {
      this.togglePhoto()
    } else if (!navigating && !event.repeat && (normalizeKeyEvent(event) === loadSettings().bindings.menu || key === 'Escape')) {
      const action = escapeAction(this.overlay, Boolean(this.fieldMessage))
      if (action === 'dismiss') this.dismissMessage()
      else this.show(action)
    } else if (event.code === 'KeyH' && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey && !this.overlay) {
      this.toggleHud()
    } else if (event.code === 'KeyM' && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey) {
      this.toggleMusic()
    } else if (key === 'Tab' && this.controls.length) {
      const size = this.controls.length
      this.focus = this.focus < 0 ? (event.shiftKey ? size - 1 : 0) : (this.focus + size + (event.shiftKey ? -1 : 1)) % size
      this.paint()
    } else if (this.ownsConfirm(event)) {
      this.controls[this.focus < 0 ? 0 : this.focus]?.run(event)
    } else return
    event.preventDefault()
  }

  private show(overlay?: Overlay) {
    if (overlay) this.togglePhoto(false)
    this.overlay = overlay
    // A pointer can leave Settings via × or Back before a key is chosen.
    if (overlay !== 'settings') this.capturingBinding = undefined
    this.archiveNotice = undefined
    if (overlay === 'journal') {
      this.journalPage = 0
      this.journalFilter = 'all'
    }
    this.focus = -1
    this.colony.panel(Boolean(overlay))
    this.paint()
  }

  private begin(resume: boolean) {
    // startPlay immediately autosaves. Never overwrite another tab's newer
    // expedition with a stale title preview or replacement confirmation.
    const save = checkAutosave(this.saved)
    if (!save || (resume ? !save.current : save.changed)) {
      this.cancelPointer()
      if (save) this.saved = save.current
      this.titleNotice = save ? 'title.saveChanged' : 'title.saveBlocked'
      return this.show('title')
    }
    this.show()
    this.colony.startPlay(resume && save.current ? save.current : newState(), !resume)
    this.message(resume ? 'Expedition restored.' : FIRST_JOURNAL, 'Warden’s journal')
    void this.audio.unlock().then(() => this.audio.play('start'))
  }

  private toggleMusic() {
    this.audio.toggleMusic()
    void this.audio.unlock()
    this.paint()
  }

  private dismissMessage() {
    this.fieldMessage = undefined
    this.paint()
  }

  private paint() {
    if (!this.texture || !this.layout || !this.state) return
    const { w, h } = this.layout
    this.ctx.setTransform(this.renderScale, 0, 0, this.renderScale, 0, 0)
    this.ctx.clearRect(0, 0, w, h)
    this.drawnRegions = []
    this.fieldPanels = []
    const focusKey = this.controls[this.focus]?.key
    this.controls = []
    if (this.onTitle()) {
      this.opening(this.overlay === 'confirm')
    } else {
      this.lamp.setVisible(false)
      this.fire.setVisible(false)
      this.ctx.drawImage(this.vignette, 0, 0, w, h)
      for (const region of this.vignetteRegions) {
        this.markRegion({ x: region.x * w, y: region.y * h, w: region.w * w, h: region.h * h }, 0)
      }
      this.hud(this.state)
      if (this.overlay) {
        this.controls = []
        this.rect({ x: 0, y: 0, w, h }, 'rgba(10, 9, 20, .65)')
        this.embers(w, h)
        this.modal(this.state, this.overlay, focusKey)
      }
    }
    if (this.focus >= this.controls.length) this.focus = -1
    this.updateCellVisibility()
    if (!this.fieldMessage || this.overlay || this.photoMode) this.messageText.setVisible(false)
    if (this.overlay || this.photoMode) this.clockText.setVisible(false)
    this.syncPlayerMarker()
    this.texture.refresh()
    this.firstPaint?.()
    this.firstPaint = undefined
  }

  private embers(w: number, h: number) {
    if (this.motionReduced()) return
    const t = this.time.now / 1000
    const { ctx } = this
    for (let i = 0; i < 42; i++) {
      const seed = (i * 2654435761 % 977) / 977
      const seed2 = (i * 40503 % 691) / 691
      const speed = 9 + seed2 * 17
      const x = ((seed * 1.7 + seed2) % 1) * w + Math.sin(t / 3 + i) * 9
      const y = h - ((t * speed + seed * h * 3) % (h + 60)) + 30
      const fade = Math.min(1, Math.min(y / 90, (h - y) / 130 + .2))
      const warm = i % 3
      ctx.fillStyle = warm === 0 ? '#ffc890' : warm === 1 ? '#aeeed4' : '#d7b3eb'
      ctx.globalAlpha = Math.max(0, .14 + .3 * seed2) * Math.max(0, fade)
      const size = seed > .8 ? 2.4 : 1.5
      ctx.fillRect(x, y, size, size)
    }
    ctx.globalAlpha = 1
  }

  private rect({ x, y, w, h }: Bounds, color: string) {
    this.markRegion({ x, y, w, h })
    this.ctx.fillStyle = color
    this.ctx.fillRect(x, y, w, h)
  }

  // Depth bands sit inside an already-marked region, so they avoid extra
  // occupancy regions and keep each card's mesh quad count unchanged.
  private paintDepth(bands: DepthRect[]) {
    for (const { x, y, w, h, color } of bands) {
      this.ctx.fillStyle = color
      this.ctx.fillRect(x, y, w, h)
    }
  }

  private text(value: string, x: number, y: number, size = 14, color = ink, weight = 400, align: CanvasTextAlign = 'left', font = bodyFont) {
    Object.assign(this.ctx, { font: `${weight} ${size}px ${font}`, fillStyle: color, textAlign: align, textBaseline: 'top' })
    this.ctx.fillText(value, x, y)
  }

  private fitText(value: string, x: number, y: number, maxWidth: number, size = 14, color = ink, weight = 400, align: CanvasTextAlign = 'left', font = bodyFont) {
    let fitted = size
    this.ctx.font = `${weight} ${fitted}px ${font}`
    while (fitted > 8 && this.ctx.measureText(value).width > maxWidth) {
      fitted--
      this.ctx.font = `${weight} ${fitted}px ${font}`
    }
    this.text(value, x, y, fitted, color, weight, align, font)
  }

  private lines(value: string, width: number, size: number, firstWeight = 400, bodyWeight = firstWeight) {
    const words = value.split(/\s+/)
    const rows: string[] = []
    this.ctx.font = `${firstWeight} ${size}px ${bodyFont}`
    let row = ''
    for (const word of words) {
      const next = row ? row + ' ' + word : word
      if (row && this.ctx.measureText(next).width > width) {
        rows.push(row)
        if (rows.length === 1 && bodyWeight !== firstWeight) this.ctx.font = `${bodyWeight} ${size}px ${bodyFont}`
        row = word
      } else row = next
    }
    if (row) rows.push(row)
    return rows
  }

  private wrap(value: string, x: number, y: number, width: number, size = 14, color = ink, leading = size + 5) {
    const rows = this.lines(value, width, size)
    rows.forEach((row, i) => this.text(row, x, y + i * leading, size, color))
    return y + rows.length * leading
  }

  private chamferPath({ x, y, w, h }: Bounds, cut: number) {
    const c = Math.max(0, Math.min(cut, w / 2, h / 2))
    const q = Math.max(1, Math.floor(c / 2))
    const ctx = this.ctx
    ctx.beginPath()
    ctx.moveTo(x + c, y)
    ctx.lineTo(x + w - c, y)
    ctx.lineTo(x + w - c, y + q)
    ctx.lineTo(x + w - q, y + q)
    ctx.lineTo(x + w - q, y + c)
    ctx.lineTo(x + w, y + c)
    ctx.lineTo(x + w, y + h - c)
    ctx.lineTo(x + w - q, y + h - c)
    ctx.lineTo(x + w - q, y + h - q)
    ctx.lineTo(x + w - c, y + h - q)
    ctx.lineTo(x + w - c, y + h)
    ctx.lineTo(x + c, y + h)
    ctx.lineTo(x + c, y + h - q)
    ctx.lineTo(x + q, y + h - q)
    ctx.lineTo(x + q, y + h - c)
    ctx.lineTo(x, y + h - c)
    ctx.lineTo(x, y + c)
    ctx.lineTo(x + q, y + c)
    ctx.lineTo(x + q, y + q)
    ctx.lineTo(x + c, y + q)
    ctx.closePath()
  }

  private fillChamfer(box: Bounds, cut: number, color: string | CanvasGradient | CanvasPattern) {
    this.chamferPath(box, cut)
    this.ctx.fillStyle = color
    this.ctx.fill()
  }

  private strokeChamfer(box: Bounds, cut: number, color: string, width = 1) {
    this.chamferPath(box, cut)
    this.ctx.strokeStyle = color
    this.ctx.lineWidth = width
    this.ctx.stroke()
    this.ctx.lineWidth = 1
  }

  private pattern(color: string, scanline = false): CanvasPattern | string {
    const key = scanline ? 'scan:' + color : 'dot:' + color
    this.patternCache ??= new Map()
    const cached = this.patternCache.get(key)
    if (cached) return cached
    const canvas = document.createElement('canvas')
    canvas.width = scanline ? 1 : 8
    canvas.height = scanline ? 4 : 8
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = color
    if (scanline) ctx.fillRect(0, 0, 1, 1)
    else for (const [px, py] of [[1, 1], [5, 2], [3, 5], [7, 6]]) ctx.fillRect(px, py, 1, 1)
    const pattern = this.ctx.createPattern(canvas, 'repeat')
    if (!pattern) return color
    this.patternCache.set(key, pattern)
    return pattern
  }

  private patternCache?: Map<string, CanvasPattern>

  private panel(box: Bounds, accent = mint) {
    this.fieldPanels.push(box)
    const { x, y, w, h } = box
    const shadowX = 2 + hudShadowOffset.dx
    const shadowY = 3 + hudShadowOffset.dy
    this.markRegion({ x, y, w: w + shadowX, h: h + shadowY }, 1)
    const cut = Math.min(8, w / 5, h / 3)
    this.fillChamfer({ x: x + shadowX, y: y + shadowY, w, h }, cut, 'rgba(3, 2, 6, .58)')
    this.fillChamfer(box, cut, '#090811')
    const inner = { x: x + 1, y: y + 1, w: w - 2, h: h - 2 }
    this.fillChamfer(inner, Math.max(1, cut - 1), '#242031')
    this.ctx.save()
    this.chamferPath(inner, Math.max(1, cut - 1))
    this.ctx.clip()
    this.ctx.fillStyle = '#2d2839'
    this.ctx.fillRect(x + 1, y + 1, w - 2, Math.floor(h * .38))
    this.ctx.fillStyle = '#251f31'
    this.ctx.fillRect(x + 1, y + 1 + Math.floor(h * .38), w - 2, Math.floor(h * .34))
    this.ctx.fillStyle = '#1b1827'
    this.ctx.fillRect(x + 1, y + 1 + Math.floor(h * .72), w - 2, h)
    this.ctx.fillStyle = this.pattern('rgba(255, 235, 205, .065)')
    this.ctx.fillRect(x + 1, y + 1, w - 2, h - 2)
    this.ctx.fillStyle = this.pattern('rgba(0, 0, 0, .16)', true)
    this.ctx.fillRect(x + 1, y + 1, w - 2, h - 2)
    this.paintDepth(raisedDepthRects(box, cut))
    this.ctx.restore()
    this.strokeChamfer(box, cut, '#05040a', 2)
    this.strokeChamfer({ x: x + 2, y: y + 2, w: w - 4, h: h - 4 }, Math.max(1, cut - 2), 'rgba(197, 186, 201, .18)')
    for (let i = 0; i < 3; i++) this.rect({ x: x + cut + 4 + i * 15, y: y + 2, w: 9, h: 2 }, accent)
    this.rect({ x: x + w - cut - 18, y: y + h - 4, w: 4, h: 2 }, 'rgba(255, 200, 144, .42)')
    this.rect({ x: x + w - cut - 12, y: y + h - 4, w: 8, h: 2 }, 'rgba(255, 200, 144, .2)')
  }

  private accentDiamond(x: number, y: number, color = gold, scale = 1) {
    this.markRegion({ x: x - 6 * scale, y: y - 5 * scale, w: 12 * scale, h: 10 * scale })
    this.ctx.fillStyle = color
    const widths = [2, 6, 10, 6, 2]
    widths.forEach((width, row) => this.ctx.fillRect(x - width * scale / 2, y - 4 * scale + row * 2 * scale, width * scale, 2 * scale))
  }

  private pixelChevron(x: number, y: number, down: boolean, color = muted) {
    this.markRegion({ x, y, w: 12, h: 12 })
    this.ctx.save()
    this.ctx.strokeStyle = color
    this.ctx.lineWidth = 1.75
    this.ctx.lineCap = 'round'
    this.ctx.lineJoin = 'round'
    this.ctx.beginPath()
    if (down) {
      this.ctx.moveTo(x + 1, y + 3)
      this.ctx.lineTo(x + 5, y + 7)
      this.ctx.lineTo(x + 9, y + 3)
    } else {
      this.ctx.moveTo(x + 3, y + 1)
      this.ctx.lineTo(x + 7, y + 5)
      this.ctx.lineTo(x + 3, y + 9)
    }
    this.ctx.stroke()
    this.ctx.restore()
  }

  private heading(box: Bounds, title: string, meta: string) {
    const { x, y, w } = box
    this.accentDiamond(x + 16, y + 20)
    this.ctx.font = '700 10px system-ui, -apple-system, sans-serif'
    const metaWidth = this.ctx.measureText(meta).width
    this.fitText(title.toUpperCase(), x + 27, y + 13, w - 27 - 42 - metaWidth, 11, ink, 700, 'left', bodyFont)
    this.text(meta, x + w - 34, y + 15, 10, mint, 700, 'right')
    this.rect({ x: x + 14, y: y + 33, w: w - 28, h: 1 }, 'rgba(197, 186, 201, .16)')
  }

  // Draws a floating card's panel and heading. When the card is collapsed only a slim
  // title strip is drawn and the body is skipped; clicking the heading toggles both ways.
  private collapse(id: string, box: Bounds, title: string, meta: string, accent = mint): boolean {
    if (this.collapsedPanels.has(id)) {
      this.panel({ x: box.x, y: box.y, w: box.w, h: 34 }, accent)
      this.accentDiamond(box.x + 15, box.y + 17, accent)
      this.fitText(title.toUpperCase(), box.x + 26, box.y + 11, box.w - 58, 8, ink, 400, 'left', pixelFont)
      this.pixelChevron(box.x + box.w - 23, box.y + 11, false)
      this.controls.push({
        box: { x: box.x, y: box.y, w: box.w, h: 34 },
        run: () => { this.collapsedPanels.delete(id); this.storePanels(); this.paint() },
      })
      return true
    }
    this.panel(box, accent)
    this.heading(box, title, meta)
    this.pixelChevron(box.x + box.w - 24, box.y + 13, true)
    this.controls.push({
      box: { x: box.x, y: box.y, w: box.w, h: 30 },
      run: () => { this.collapsedPanels.add(id); this.storePanels(); this.paint() },
    })
    return false
  }

  private button(box: Bounds, label: string, run: Control['run'], disabled = false, primary = false, key?: string) {
    const { x, y, w, h } = box
    this.markRegion({ x, y, w: w + 2, h: h + 3 }, 1)
    const focused = !disabled && this.focus === this.controls.length
    const cut = Math.min(7, h / 3, w / 5)
    this.fillChamfer({ x: x + hudShadowOffset.dx, y: y + hudShadowOffset.dy, w, h }, cut, 'rgba(3, 2, 7, .38)')
    this.fillChamfer(box, cut, disabled ? '#1c1824' : '#0f0c18')
    const inner = { x: x + 1, y: y + 1, w: w - 2, h: h - 2 }
    this.ctx.save()
    this.chamferPath(inner, Math.max(1, cut - 1))
    this.ctx.clip()
    if (typeof this.ctx.createLinearGradient === 'function') {
      const grad = this.ctx.createLinearGradient(x, y, x, y + h)
      if (disabled) {
        grad.addColorStop(0, '#2e2938')
        grad.addColorStop(1, '#221e2b')
      } else if (primary) {
        grad.addColorStop(0, '#509482')
        grad.addColorStop(1, '#285249')
      } else {
        grad.addColorStop(0, '#4f445c')
        grad.addColorStop(1, '#2f293a')
      }
      this.ctx.fillStyle = grad
    } else {
      this.ctx.fillStyle = disabled ? '#282431' : primary ? '#3a7263' : '#3e354a'
    }
    this.ctx.fillRect(x + 1, y + 1, w - 2, h - 2)
    this.paintDepth(raisedDepthRects(box, cut, disabled ? .35 : .6))
    this.ctx.restore()
    this.strokeChamfer(box, cut, focused ? gold : primary ? 'rgba(140, 211, 183, .9)' : 'rgba(164, 142, 174, .48)', focused ? 2 : 1)
    this.fitText(label, x + w / 2, y + (h - 13) / 2, w - 20, 12, disabled ? '#a59aac' : ink, 650, 'center', bodyFont)
    if (disabled) {
      this.ctx.save()
      this.chamferPath(box, cut)
      this.ctx.clip()
      this.ctx.fillStyle = 'rgba(8, 6, 13, .32)'
      this.ctx.fillRect(x, y, w, h)
      this.ctx.fillStyle = 'rgba(197, 186, 201, .18)'
      for (let stripe = -h; stripe < w; stripe += 8) {
        this.ctx.fillRect(x + stripe, y + h - 2, 2, 2)
        this.ctx.fillRect(x + stripe + 3, y + h - 5, 2, 2)
      }
      this.ctx.restore()
    }
    if (!disabled) this.registerButton(box, run, key)
  }

  private registerButton(box: Bounds, run: Control['run'], key?: string) {
    this.controls.push({
      box, key,
      run: confirmation => {
        void this.audio.unlock()
        this.audio.play('click')
        run(confirmation)
      },
    })
  }

  private hud(s: State) {
    const { w, h, mission, vitals, crew, pack } = this.layout
    if (this.photoMode) {
      const ctx = this.ctx
      ctx.strokeStyle = 'rgba(245, 233, 221, .34)'
      ctx.lineWidth = 2
      for (const [x, y, sx, sy] of [[24, 24, 1, 1], [w - 24, 24, -1, 1], [24, h - 24, 1, -1], [w - 24, h - 24, -1, -1]] as const) {
        this.markRegion({ x: Math.min(x, x + sx * 28) - 2, y: Math.min(y, y + sy * 28) - 2, w: 32, h: 32 })
        ctx.beginPath()
        ctx.moveTo(x, y + sy * 28)
        ctx.lineTo(x, y)
        ctx.lineTo(x + sx * 28, y)
        ctx.stroke()
      }
      this.panel({ x: w - 214, y: h - 172, w: 190, h: 150 }, gold)
      this.fitText('PHOTO MODE', w - 200, h - 161, 162, 8, gold, 400, 'left', pixelFont)
      this.button({ x: w - 206, y: h - 142, w: 84, h: 23 }, '+ Zoom', () => this.colony.photoFrame('in'))
      this.button({ x: w - 116, y: h - 142, w: 84, h: 23 }, '− Zoom', () => this.colony.photoFrame('out'))
      this.button({ x: w - 157, y: h - 114, w: 42, h: 22 }, '↑', () => this.colony.photoPanFrame('up'))
      this.button({ x: w - 206, y: h - 87, w: 42, h: 22 }, '←', () => this.colony.photoPanFrame('left'))
      this.button({ x: w - 157, y: h - 87, w: 42, h: 22 }, '↓', () => this.colony.photoPanFrame('down'))
      this.button({ x: w - 108, y: h - 87, w: 42, h: 22 }, '→', () => this.colony.photoPanFrame('right'))
      this.button({ x: w - 206, y: h - 59, w: 174, h: 23 }, '0 · Reset frame', () => this.colony.photoFrame('reset'))
      this.button({ x: w - 206, y: h - 31, w: 174, h: 23 }, 'F8 / Esc · Exit', () => this.togglePhoto(false), false, true)
      return
    }
    const zoneId = zoneAt(Math.floor(s.x / TILE), Math.floor(s.y / TILE))
    const zone = ZONES[zoneId]
    const weather = weatherAt(zoneId, s.day, s.time)
    const activeChapterId = this.endingChapter ?? chapter(s)
    const activeChapter = CHAPTERS[activeChapterId]
    this.panel({ x: 20, y: 20, w: 300, h: 44 }, gold)
    this.fitText('NEONSTEAD', 33, 30, 112, 11, gold, 400, 'left', pixelFont)
    const showWeather = !this.location && weather.kind !== 'clear'
    this.text((this.location ?? zone.name).toUpperCase(), 179, showWeather ? 27 : 34, 12, this.location ? gold : zone.color, 750)
    if (showWeather) this.text(weather.label.toUpperCase(), 179, 44, 11, weather.kind === 'aurora' ? '#9d8cff' : weather.kind === 'neon-rain' ? '#8ce9ff' : '#e8a05f', 650)
    this.panel({ x: w - 432, y: 20, w: 412, h: 44 })
    this.clockBox = { x: w - 418, y: 34 }
    this.syncClockText()
    this.button({ x: w - 312, y: 28, w: 70, h: 28 }, `M · ${this.audio.musicEnabled ? 'On' : 'Off'}`, () => this.toggleMusic())
    this.button({ x: w - 238, y: 28, w: 62, h: 28 }, this.hudHidden ? 'H · Show' : 'H · Hide', () => this.toggleHud(), false, this.hudHidden)
    this.button({ x: w - 172, y: 28, w: 76, h: 28 }, 'F8 · Photo', () => this.togglePhoto())
    this.button({ x: w - 92, y: 28, w: 56, h: 28 }, 'Menu', () => this.show('pause'))

    if (!this.hudHidden) {
    const expanded = colonyUnlocked(s)
    if (!this.collapse('mission', expanded ? mission : { ...mission, h: 194 }, this.t('hud.missionLog'), `CH. ${activeChapter.number} / 05`, gold)) {
    this.fitText(chapterText(activeChapterId, 'name').toUpperCase(), mission.x + 14, mission.y + 45, mission.w - 28, 8, gold, 400, 'left', pixelFont)
    const next = this.endingChapter ? this.t('ending.completePrefix') + chapterText(activeChapterId, 'next') : objective(s)
    const row = this.wrap(next, mission.x + 14, mission.y + 64, mission.w - 28, 13, ink, 17) + 11
    const facilities = expanded ? facilityOrder : structureOrder
    facilities.forEach((id, i) => {
      const tier = structureTier(s, id)
      this.accentDiamond(mission.x + 19, row + i * 19 + 7, tier ? mint : '#5c5262')
      this.fitText(structureDisplayName(id), mission.x + 30, row + i * 19, mission.w - 74, 13, tier ? mint : muted)
      this.text(tier ? tierLabel[tier] : '–', mission.x + mission.w - 14, row + i * 19, 12, tier ? mint : muted, 700, 'right')
    })
    if (expanded) this.button({ x: mission.x + 12, y: row + facilities.length * 19 + 5, w: mission.w - 24, h: 27 }, this.t('hud.colonyPlans'), () => this.show('plans'))
    }

    if (!this.collapse('vitals', vitals, this.t('hud.expedition'), 'WARDEN · LV ' + playerLevel(s))) {
    this.meter(vitals.x + 14, vitals.y + 44, this.t('hud.energy'), s.energy, maxEnergy(s), mint)
    this.meter(vitals.x + 14, vitals.y + 77, this.t('hud.experience'), s.xp % 100, 100, '#d7b3eb')
    const colony = colonyVitals(s)
    this.text(this.t('hud.colonyVitals', { residents: colony.residents, capacity: colony.capacity || '–', label: this.t('comfort.' + colony.label.toLowerCase() as TranslationKey) }), vitals.x + 14, vitals.y + 100, 10, colony.comfort >= 4 ? mint : colony.comfort ? gold : muted, 650)
    this.button({ x: vitals.x + 12, y: vitals.y + 113, w: vitals.w - 24, h: 29 },
      this.t('hud.trainEndurance', { points: skillPoints(s) }), () => this.colony.train(), skillPoints(s) < 1)
    }

    if (!this.collapse('crew', crew, this.t('hud.crewManifest'), Object.keys(s.crew).length + ' / 4', '#d7b3eb')) {
    crewOrder.forEach((id, i) => {
      const member = CREW[id]
      const xp = s.crew[id]
      const y = crew.y + 42 + i * 32
      this.fillChamfer({ x: crew.x + 12, y: y - 2, w: 28, h: 28 }, 4, '#0c0a14')
      this.fillChamfer({ x: crew.x + 13, y: y - 1, w: 26, h: 26 }, 3, '#282331')
      this.ctx.imageSmoothingEnabled = false
      this.ctx.drawImage(this.portraits.get(id)!, crew.x + 14, y, 24, 24)
      this.rect({ x: crew.x + 15, y: y + 23, w: 22, h: 2 }, member.color)
      this.fitText(member.name, crew.x + 47, y, crew.w - 106, 7, member.color, 400, 'left', pixelFont)
      this.fitText(crewRole(id), crew.x + 47, y + 14, crew.w - 61, 6, muted, 400, 'left', pixelFont)
      this.text(xp === undefined ? this.t('hud.away') : `LV ${crewLevel(xp)} · ${xp} XP`, crew.x + crew.w - 14, y + 5, 6, muted, 400, 'right', pixelFont)
    })
    const points = crewOrder.reduce((total, id) => total + crewSkillPoints(s, id), 0)
    this.button({ x: crew.x + 12, y: crew.y + 173, w: crew.w - 24, h: 29 },
      points ? this.t('hud.crewSkillsPoints', { points }) : this.t('hud.crewSkills'), () => this.show('skills'), !Object.keys(s.crew).length)
    }

    this.sectorPanel(s)

    if (!this.collapse('pack', pack, this.t('hud.fieldPack'), this.t('hud.inventory'), gold)) {
    const gap = 6
    const slotWidth = (pack.w - 24 - gap * (hotbar.length - 1)) / hotbar.length
    hotbar.forEach((id, i) => {
      const item = ITEMS[id]
      const x = pack.x + 12 + i * (slotWidth + gap)
      const y = pack.y + 43
      const slot = { x, y, w: slotWidth, h: 36 }
      if (id === 'crop') {
        this.button(slot, '', () => this.colony.eat(), s.inventory.crop < 1, false, 'food')
      } else if (id === 'emberRoot') {
        this.button(slot, '', () => this.colony.shareMeal(), s.inventory.emberRoot < 1, false, 'meal')
      } else this.button(slot, '', () => undefined, true)
      this.text(pad(i + 1), x + 7, y + 4, 7, muted, 400, 'left', pixelFont)
      this.fitText(itemDisplayName(id).split(' ')[0].toUpperCase(), x + 4, y + 21, slotWidth - 8, 5, item.color, 400, 'left', pixelFont)
      this.text(String(s.inventory[id]), x + slotWidth - 7, y + 4, 9, ink, 400, 'right', pixelFont)
      this.rect({ x: x + 6, y: y + 32, w: slotWidth - 12, h: 2 }, item.color)
      this.rect({ x: x + 6, y: y + 32, w: 5, h: 2 }, 'rgba(255,255,255,.34)')
    })
    }
    }

    const ratio = window.innerWidth ? this.scale.gameSize.width / window.innerWidth : 1
    const field = fieldLayout(this.layout, ratio, loadSettings().hudScale, Boolean(this.fieldMessage?.portrait))
    this.drawFieldGuide(s, field)
    if (this.fieldMessage) this.drawMessage(this.fieldMessage, field)
  }

  private fieldButton(box: Bounds, label: string, unit: number, run: () => void) {
    this.button(box, '', run)
    const size = (label === 'Esc' ? 12 : 18) * unit
    this.text(label, box.x + box.w / 2, box.y + (box.h - size) / 2 - unit, size, ink, 700, 'center')
  }

  private drawFieldGuide(s: State, { unit, promptWidth: w, short, action }: ReturnType<typeof fieldLayout>) {
    if (this.overlay) return
    const settings = loadSettings()
    const center = this.layout.w / 2
    const x = center - w / 2
    let y = action.y
    const prompt = this.prompt
    if (prompt && (this.touch || !this.hudHidden)) {
      const label = this.touch ? prompt.label : `${bindingLabel(settings.bindings.action)} · ${prompt.label}`
      this.button(action, '', event => this.colony.perform(prompt.key, event), false, true, prompt.key)
      const font = (short ? 12 : 14) * unit
      const lines = this.lines(label, w - 20 * unit, font)
      const draw = (text: string, offset: number) => this.fitText(text, center, y + action.h / 2 - font / 2 + offset * unit,
        w - 20 * unit, font, ink, 750, 'center')
      draw(lines[0], lines.length > 1 ? -8 : 0)
      if (lines.length > 1) draw(lines.slice(1).join(' '), 8)
      y += action.h + 5 * unit
    }
    const id = activeHint(s, settings.dismissedHints)
    if (!id || (this.touch && !prompt && (id === 'interact' || id === 'decorate'))) return
    const message = hintMessage(id, settings.language, settings.bindings, this.touch)
    const size = (short ? 11 : 12) * unit
    const lines = this.lines(message, w - 56 * unit, size)
    const h = (23 + lines.length * 15) * unit
    this.panel({ x, y, w, h }, gold)
    this.fitText(this.t('hint.guide'), x + 10 * unit, y + 5 * unit, w - 56 * unit, 9 * unit, gold, 800)
    lines.forEach((line, i) => this.text(line, x + 10 * unit, y + (16 + i * 15) * unit, size, ink))
    this.fieldButton({ x: x + w - 36 * unit, y: y + (h - 28 * unit) / 2, w: 30 * unit, h: 28 * unit }, '×', unit, () => this.dismissHint(id))
  }

  private dismissHint(id: HintId) {
    const settings = loadSettings()
    storeSettings({ ...settings, dismissedHints: [...new Set([...settings.dismissedHints, id])] })
    this.paint()
  }

  private meter(x: number, y: number, label: string, amount: number, total: number, fill: string) {
    this.text(label, x, y + 1, 7, muted, 400, 'left', pixelFont)
    this.text(amount + ' / ' + total, x + 204, y + 1, 7, fill, 400, 'right', pixelFont)
    this.fillChamfer({ x, y: y + 16, w: 204, h: 6 }, 3, '#443649')
    const bar = Math.max(6, 204 * amount / total)
    if (amount > 0) {
      this.fillChamfer({ x, y: y + 16, w: bar, h: 6 }, 3, fill)
      this.ctx.fillStyle = 'rgba(255, 244, 224, .22)'
      this.ctx.fillRect(x + 3, y + 16, Math.max(0, bar - 6), 1)
      this.ctx.fillStyle = 'rgba(20, 15, 30, .22)'
      this.ctx.fillRect(x + 3, y + 21, Math.max(0, bar - 6), 1)
    }
  }

  private drawMessage(message: FieldMessage, f: ReturnType<typeof fieldLayout>) {
    const { name, portrait, text } = message
    const { x, width, header, unit, inset, padding, scale, font, spacing } = f
    if (this.messageText.style.fontSize !== `${font}px`) this.messageText.setFontSize(font)
    if (this.messageText.lineSpacing !== spacing) this.messageText.setLineSpacing(spacing)
    // Size the card from the same backing-store font and actual line height Phaser draws.
    this.ctx.font = `400 ${font}px ${bodyFont}`
    const rows = fieldRows(text, f.wrapWidth, value => this.ctx.measureText(value).width)
    const { index, pages, y, text: page } = fieldPage(f, rows, this.messageText.getTextMetrics().fontSize, message.page ?? 0)
    const accent = portrait ? CREW[portrait].color : gold
    this.panel({ x, y, w: width, h: f.bottom - y }, accent)

    let left = x + padding
    if (portrait) {
      const side = inset || (f.stacked ? 36 : 24) * unit
      const size = inset ? 44 * unit : side
      const top = inset ? y + padding : y + (header - size) / 2
      this.fillChamfer({ x: left - unit, y: top - unit, w: size + 2 * unit, h: size + 2 * unit }, 4, '#130f1f')
      this.ctx.fillStyle = 'rgba(255, 244, 224, .18)'
      this.ctx.fillRect(left - unit, top - unit, size + 2 * unit, Math.max(1, unit))
      this.ctx.fillStyle = 'rgba(20, 15, 30, .32)'
      this.ctx.fillRect(left - unit, top + size, size + 2 * unit, Math.max(1, unit))
      this.ctx.imageSmoothingEnabled = false
      this.ctx.drawImage(this.portraits.get(portrait)!, left, top, size, size)
      this.rect({ x: left, y: top + size, w: size, h: 2 * unit }, accent)
      left += inset || size + 7 * unit
    } else {
      this.accentDiamond(left + 5 * unit, y + header / 2, accent, unit)
      left += 16 * unit
    }

    const buttonH = header - 10 * unit
    let right = x + width - 6 * unit
    const control = (label: string, w: number, run: () => void) => {
      right -= w * unit
      this.fieldButton({ x: right, y: y + 5 * unit, w: w * unit, h: buttonH }, label, unit, run)
      right -= 5 * unit
    }
    control(this.touch || f.stacked ? '×' : 'Esc', 44, () => this.dismissMessage())
    if (pages > 1) {
      const go = (step: number) => {
        message.page = (index + step + pages) % pages
        this.paint()
      }
      const side = f.stacked ? 38 : 28
      control('›', side, () => go(1))
      this.text(`${index + 1}/${pages}`, right - 15 * unit, y + header / 2 - 7 * unit, 11 * unit, ink, 700, 'center')
      right -= 35 * unit
      control('‹', side, () => go(-1))
    }
    const labelWidth = right - left - 3 * unit
    const condensed = labelWidth < name.length * 9 * unit
    this.fitText(name.toUpperCase(), left, y + header / 2 - 5 * unit, labelWidth,
      (condensed ? 11 : 9) * unit, accent, condensed ? 750 : 400, 'left', condensed ? bodyFont : pixelFont)
    this.messageTextBox = { x: Math.round((x + padding + inset) * scale), y: Math.round((y + header) * scale), text: page }
    this.syncMessageText()
  }

  private syncPlayerMarker() {
    const visible = Boolean(
      this.state && this.playerMarkerMap && !this.overlay && !this.photoMode &&
      !this.hudHidden && !this.collapsedPanels.has('map')
    )
    if (!visible || !this.state || !this.playerMarkerMap) {
      this.playerMarker?.setVisible(false)
      return
    }
    const layoutScale = this.layout?.scale ?? 1
    const { x, y, scale } = this.playerMarkerMap
    this.playerMarker
      .setScale(layoutScale)
      .setPosition((x + this.state.x / TILE * scale) * layoutScale, (y + this.state.y / TILE * scale) * layoutScale)
      .setVisible(true)
  }

  private syncClockText() {
    if (!this.state || !this.clockBox || this.overlay || this.photoMode) {
      this.clockText?.setVisible(false)
      return
    }
    const s = this.state
    const clock = `DAY ${pad(s.day)}  /  ${pad(Math.floor(s.time / 60))}:${pad(Math.floor(s.time % 60))}`
    const scale = this.layout?.scale ?? 1
    this.clockText.setFontSize(13 * scale).setPosition(this.clockBox.x * scale, this.clockBox.y * scale).setVisible(true)
    if (clock !== this.clockValue) {
      this.clockValue = clock
      this.clockText.setText(clock)
    }
  }

  private syncMessageText() {
    const message = this.fieldMessage
    const box = this.messageTextBox
    const visible = Boolean(message && box && !this.overlay && !this.photoMode)
    if (!visible || !message || !box) {
      this.messageText.setVisible(false)
      return
    }
    // Reveal the pre-wrapped page on this small text layer, never the full HUD canvas.
    const text = message.page === undefined ? this.revealedText(box.text) : box.text
    this.messageText.setPosition(box.x, box.y).setText(text).setVisible(true)
  }

  private buildVignette() {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 160
    const ctx = canvas.getContext('2d')!
    const gradient = ctx.createRadialGradient(128, 80, 72, 128, 80, 160)
    gradient.addColorStop(0, 'rgba(20,12,32,0)')
    gradient.addColorStop(1, 'rgba(20,12,32,0.42)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 256, 160)

    // The radial vignette is visually important in the corners, but its very
    // faint center pixels previously forced the sparse HUD mesh to cover almost
    // the whole screen. Clamp imperceptible alpha and keep a normalized mask of
    // the remaining edge cells; scanning this tiny static bitmap once avoids any
    // runtime readback of the large HUD canvas.
    const image = ctx.getImageData(0, 0, 256, 160)
    for (let i = 3; i < image.data.length; i += 4) {
      if (image.data[i] < 32) image.data[i] = 0
    }
    ctx.putImageData(image, 0, 0)

    this.vignetteRegions = []
    const step = 8
    for (let y = 0; y < 160; y += step) {
      let runStart = -1
      for (let x = 0; x <= 256; x += step) {
        let occupied = false
        if (x < 256) {
          for (let py = y; py < Math.min(y + step, 160) && !occupied; py++) {
            for (let px = x; px < Math.min(x + step, 256); px++) {
              if (image.data[(py * 256 + px) * 4 + 3]) {
                occupied = true
                break
              }
            }
          }
        }
        if (occupied && runStart < 0) runStart = x
        if (!occupied && runStart >= 0) {
          this.vignetteRegions.push({ x: runStart / 256, y: y / 160, w: (x - runStart) / 256, h: step / 160 })
          runStart = -1
        }
      }
    }
    return canvas
  }

  private buildMap() {
    const map = document.createElement('canvas')
    map.width = WIDTH
    map.height = HEIGHT
    const ctx = map.getContext('2d')!
    const shade = { flats: '#ae7d6b', ruins: '#6d648e', dunes: '#aa795f', canopy: '#4c806d', coast: '#53798c', strand: '#b0a184' }
    // Keep every original 2×2 sample, but submit adjacent equal colors as one
    // opaque span. Flush the last span on each row, including the right edge.
    for (let y = 0; y < HEIGHT; y += 2) {
      let start = 0, color = ''
      for (let x = 0; x < WIDTH; x += 2) {
        const next = terrain(x, y) === 'water' ? '#2d4758' : isRoad(x, y) ? '#bca293' : shade[zoneAt(x, y)]
        if (next === color) continue
        if (x > start) ctx.fillRect(start, y, x - start, 2)
        start = x
        color = next
        ctx.fillStyle = color
      }
      ctx.fillRect(start, y, WIDTH - start, 2)
    }
    return map
  }

  private sectorPanel(s: State) {
    const { map, scale } = this.layout
    const ratio = this.scale.gameSize.width / window.innerWidth
    const unit = ratio / scale
    // On a phone the rail can be less than 60 CSS pixels across. Open the
    // readable map directly, without changing the saved desktop panel state.
    if (map.w < 120 * unit) {
      this.playerMarkerMap = undefined
      const open = { ...map, h: 44 * unit }
      this.button(open, '', () => this.show('atlas'))
      this.fitText('MAP', open.x + open.w / 2, open.y + 14 * unit, open.w - 8 * unit, 13 * unit, mint, 800, 'center')
      return
    }
    const destinations = this.location ? [] : travelDestinations(s)
    const { card, terrain, legend, open, routes } = sectorCard(this.layout, destinations.length)
    if (this.collapse('map', card, this.t('hud.sectorMap'), sectorProgress(s.discovered))) return
    this.drawMap(s, terrain, legend)
    this.button(open, '', () => this.show('atlas'))
    const label = destinations.length && !routes.length ? 'Atlas · Travel' : 'Open atlas'
    this.fitText(label, open.x + open.w / 2, open.y + 6, open.w - 20, 15, mint, 750, 'center')
    if (!routes.length) return
    this.fitText(`${travelTimeMinutes(s)} min  ·  ${routeMarkerLegend()}`, open.x + open.w / 2, open.y + open.h + 4, open.w, 12, muted, 700, 'center')
    routes.forEach((box, i) => this.beacon(s, destinations[i], box))
  }

  private beacon(s: State, zone: Zone, box: Bounds, unit?: number) {
    const preview = travelRoutePreview(s, zone)
    if (!preview) return
    const names = { flats: 'Ember', ruins: 'Glassline', dunes: 'Copper', canopy: 'Verdant', coast: 'Ion', strand: 'Saltstrand' }
    const weather = { clear: 'Clear', 'neon-rain': 'Rain', 'ember-dust': 'Dust', aurora: 'Aurora', stormglass: 'Stormglass' }
    const marker = patrolMarker(preview.careReady, preview.careActive, preview.cacheOpen)
    this.button(box, '', () => {
      if (this.overlay === 'atlas') this.show()
      this.colony.travel(zone)
    })
    const u = unit ?? 1
    const x = box.x + box.w / 2, y = box.y + box.h / 2
    const name = unit ? ZONES[zone].name : names[zone]
    const forecast = unit ? preview.label : weather[preview.weather]
    this.fitText(marker ? `${marker} ${name}` : name, x, y - (unit ? 17 : 14) * u, box.w - 12 * u,
      (unit ? 14 : 13) * u, marker ? gold : ink, 750, 'center')
    this.fitText(forecast, x, y + u, box.w - 12 * u, (unit ? 12 : 11) * u, mint, 600, 'center')
  }

  private lineFlag(x: number, y: number, u: number) {
    this.rect({ x: x - u, y: y - 10 * u, w: 3 * u, h: 11 * u }, '#171421')
    this.rect({ x, y: y - 10 * u, w: 9 * u, h: 7 * u }, '#171421')
    this.rect({ x, y: y - 9 * u, w: u, h: 9 * u }, ink)
    this.rect({ x: x + u, y: y - 9 * u, w: 7 * u, h: 5 * u }, mint)
  }

  private atlas(s: State) {
    const ratio = this.scale.gameSize.width / window.innerWidth
    const destinations = this.location ? [] : travelDestinations(s)
    const { frame, close, terrain, legend, road, routes, u } = sectorAtlas(this.layout, ratio, destinations.length)
    const here = zoneAt(Math.floor(s.x / TILE), Math.floor(s.y / TILE))
    this.panel(frame, gold)
    this.fitText('SECTOR ATLAS', frame.x + 15 * u, frame.y + 14 * u, frame.w - 80 * u, 13 * u, gold, 400, 'left', pixelFont)
    const line = nightLineOpen(s) && s.tunedDay !== s.day
    this.fitText(`${ZONES[here].name}  ·  ${sectorProgress(s.discovered)}`, frame.x + 15 * u, frame.y + 33 * u, frame.w - (line ? 164 : 80) * u, 14 * u, ink, 650)
    if (line) {
      this.lineFlag(close.x - 86 * u, frame.y + 46 * u, u)
      this.fitText('Night Line', close.x - 72 * u, frame.y + 33 * u, 65 * u, 12 * u, mint, 700)
    }
    // Keep close first so Enter never spends time on a trip by accident.
    this.fieldButton(close, '×', u, () => this.show())
    this.drawMap(s, terrain, legend, u)
    const center = road.x + road.w / 2
    if (!destinations.length) {
      const hint = this.location ? 'Step outside to travel.' : !structureTier(s, 'relay')
        ? 'Build a Signal Relay to travel.' : 'Explore a second sector to travel.'
      this.fitText(hint, center, road.y + 4 * u, road.w, 14 * u, mint, 650, 'center')
      return
    }
    this.fitText(`Travel · ${travelTimeMinutes(s)} min`, center, road.y, road.w, 16 * u, gold, 800, 'center')
    this.fitText('Forecast: tomorrow night', center, road.y + 21 * u, road.w, 13 * u, mint, 650, 'center')
    this.fitText('On arrival:  ! Sign   + Care   * Cache', center, road.y + 38 * u, road.w, 12 * u, muted, 600, 'center')
    routes.forEach((box, i) => this.beacon(s, destinations[i], box, u))
  }

  private drawMap(s: State, terrain: Bounds, legend: Bounds, atlasUnit?: number) {
    const { x, y, w, h } = terrain
    const scale = w / WIDTH
    const u = atlasUnit ?? 1
    if (!atlasUnit) this.playerMarkerMap = { x, y, scale }
    const { ctx } = this
    ctx.imageSmoothingEnabled = false
    this.rect({ x: x - 2 * u, y: y - 2 * u, w: w + 4 * u, h: h + 4 * u }, '#14101d')
    ctx.drawImage(this.map, x, y, w, h)
    // Sunken map well: AO along the sun-facing top/west rim, soft light on the lower/east rim.
    this.paintDepth(recessedDepthRects(terrain))
    if (footwayOpen(s)) for (const p of footwayTiles) {
      this.rect({ x: x + p.x * scale, y: y + p.y * scale, w: scale, h: scale }, '#efcbaa')
    }
    const box = (tx: number, ty: number, radius: number, color: string, stroke?: string) => {
      const size = radius * u
      const left = x + tx * scale - size, top = y + ty * scale - size
      ctx.fillStyle = 'rgba(20, 15, 30, .42)'
      ctx.fillRect(Math.round(left + hudShadowOffset.dx * u), Math.round(top + hudShadowOffset.dy * u),
        Math.round(size * 2), Math.round(size * 2))
      this.rect({ x: left, y: top, w: size * 2, h: size * 2 }, color)
      if (size >= 2) {
        ctx.fillStyle = 'rgba(255, 244, 224, .28)'
        ctx.fillRect(left, top, size * 2, Math.max(1, u))
      }
      if (stroke) {
        ctx.strokeStyle = stroke
        ctx.strokeRect(left, top, size * 2, size * 2)
      }
    }
    for (const id of siteIds) {
      const p = SITES[id]
      const color = s.sites[id] === 'recovered' ? '#9de4c3' : s.sites[id] === 'charted' ? '#f2bde7' : '#302935'
      box(p.x, p.y, 2.5, color, '#f2bde7')
    }
    if (colonyUnlocked(s)) for (const id of facilityOrder) {
      const p = STRUCTURES[id]
      box(p.x, p.y, 1.3, mint)
    }
    const goal = storyTarget(s)
    if (goal) box(goal.x, goal.y, 3, gold, '#503e56')
    if (atlasUnit) {
      if (nightLineOpen(s) && s.tunedDay !== s.day) {
        const { reel } = NIGHT_LINE
        this.lineFlag(x + (reel.x + .5) * scale, y + (reel.y + .5) * scale, u)
      }
      const px = x + s.x / TILE * scale, py = y + s.y / TILE * scale
      this.accentDiamond(px, py, '#171421', 1.4 * u)
      this.accentDiamond(px, py, '#dffef3', .9 * u)
    }
    const label = (value: string, anchor: number, row: number, color = ink, align: CanvasTextAlign = 'left') =>
      this.text(value, anchor, legend.y + row * (atlasUnit ? 18 : 15) * u, (atlasUnit ? 12 : 11) * u, color, 700, align)
    const left = legend.x + 8 * u, mid = legend.x + legend.w / 2 - 15 * u, right = legend.x + legend.w - 48 * u
    this.accentDiamond(left, legend.y + 6 * u, '#dffef3', .7 * u)
    label('You', left + 9 * u, 0)
    this.rect({ x: mid, y: legend.y + 3 * u, w: 7 * u, h: 7 * u }, '#f2bde7')
    this.rect({ x: mid + 2 * u, y: legend.y + 5 * u, w: 3 * u, h: 3 * u }, '#302935')
    label('Site', mid + 11 * u, 0)
    this.rect({ x: right, y: legend.y + 3 * u, w: 7 * u, h: 7 * u }, gold)
    label('Goal', right + 11 * u, 0)
    const count = siteIds.filter(id => s.sites[id] === 'recovered').length
    label(`Caches ${count}/${siteIds.length}`, left - 4 * u, 1, muted)
    if (colonyUnlocked(s)) label('■ Colony pad', legend.x + legend.w - 4 * u, 1, mint, 'right')
  }

  private opening(confirm: boolean) {
    const buttons: [TranslationKey, () => void][] = []
    if (confirm) {
      buttons.push(['confirm.keep', () => this.show('title')], ['confirm.replace', () => this.begin(false)])
    } else {
      if (this.saved) buttons.push(['title.continue', () => this.begin(true)])
      buttons.push([this.saved ? 'title.new' : 'title.start', () => this.saved ? this.show('confirm') : this.begin(false)])
      if (window.neonstead) buttons.push(['title.quit', () => window.neonstead!.quit()])
    }
    const { w, h } = this.layout
    const ratio = window.innerWidth ? this.scale.gameSize.width / window.innerWidth : 1
    const layout = titleLayout(w, h, buttons.length, ratio / this.layout.scale)
    const { menu, actions, art, beacon, scale } = layout
    const warden = this.textures.get('warden-up-' + IDLE_FRAME).getSourceImage()
    paintVista(this.ctx, w, h, layout, this.titlePlate, warden as CanvasImageSource)
    const pixel = art.w / PLATE.w
    const unit = this.layout.scale
    const ready = Boolean(this.titlePlate.naturalWidth)
    this.lamp.setPosition(beacon.x * unit, beacon.y * unit).setScale(pixel * unit).setVisible(ready)
    this.fire.setPosition((art.x + 430 * pixel) * unit, (art.y + 284 * pixel) * unit)
      .setScale(pixel * unit * 1.3).setVisible(ready)

    const { menu: menuKey, action } = loadSettings().bindings
    paintMasthead(this.ctx, layout, this.t(confirm ? 'confirm.kicker' : 'title.kicker'), pixelFont)
    this.ctx.save()
    this.ctx.translate(menu.x, menu.y)
    this.ctx.scale(scale, scale)
    if (confirm) {
      this.text(this.t('confirm.title'), 0, 133, 26, gold, 750)
      this.wrap(this.t('confirm.copy'), 0, 180, 424, 18, '#e1d6dc', 25)
    } else if (this.saved) {
      const saved = this.saved
      const id = chapter(saved)
      this.fitText(chapterText(id, 'name'), 0, 131, 452, 27, ink, 750)
      this.fitText(this.t('title.progress', { day: pad(saved.day), chapter: CHAPTERS[id].number }),
        0, 180, 456, 12, mint, 400, 'left', pixelFont)
      this.fitText(this.t('title.party', { count: crewOrder.filter(id => saved.crew[id] !== undefined).length, total: crewOrder.length,
        sites: siteIds.filter(site => saved.sites[site] === 'recovered').length, all: siteIds.length }),
        0, 217, 454, 18, '#e1d6dc', 500)
    } else {
      const first = this.t('title.buildHome')
      this.text(first, 0, 128, 25, ink, 750)
      this.text(this.t('title.hearSignal'), this.ctx.measureText(first).width + 8, 128, 25, mint, 750)
      this.wrap(this.t('title.intro'), 0, 171, 445, 17, '#e4dbe2', 23)
    }
    const tip = confirm ? (this.focus < 0 ? 'confirm.release' : 'confirm.escape')
      : this.titleNotice ?? (this.touch ? 'touch.controls' : 'title.controls')
    this.fitText(this.t(tip, { action: bindingLabel(action) }), 0, menu.h / scale - 24, 473, 14, muted, 500)
    this.ctx.restore()
    buttons.forEach(([key, run], index) => {
      const box = actions[index]
      const label = key === 'confirm.replace' && this.focus !== index ? 'confirm.hold' : key
      paintTitleAction(this.ctx, box, this.t(label), index === 0, this.focus === index, key === 'confirm.replace', pixelFont, menuKey)
      this.registerButton(box, run, key)
    })
  }

  private modal(s: State, overlay: Overlay, focusKey?: string) {
    if (overlay === 'atlas') return this.atlas(s)
    const { w, h } = this.layout
    const dossier = overlay === 'skills' || overlay === 'plans' || overlay === 'journal'
    const wide = dossier ? 672 : overlay === 'saves' ? 640 : 500
    const height = dossier ? 450 : overlay === 'pause' ? (window.neonstead ? 470 : 424) : overlay === 'settings' ? 560 : overlay === 'saves' ? 326 : overlay === 'ending' ? 340 : 260
    const x = (w - wide) / 2, y = (h - height) / 2
    this.panel({ x, y, w: wide, h: height }, gold)
    const label = (value: string) => this.fitText(value, x + 26, y + 24, wide - 52, 7, gold, 400, 'left', pixelFont)
    const title = (value: string) => this.text(value, x + 26, y + 52, 31, ink, 800)
    const copy = (value: string, offset = 108) => this.wrap(value, x + 26, y + offset, wide - 52, 16, muted, 22)
    const button = (value: string, offset: number, run: () => void, primary = false) =>
      this.button({ x: x + 26, y: y + offset, w: wide - 52, h: 36 }, value, run, false, primary)

    if (overlay === 'pause') {
      this.fitText(this.t('pause.title'), x + 26, y + 22, wide - 52, 18, gold, 400, 'left', pixelFont)
      this.fitText(this.t('pause.dayChapter', { day: pad(s.day), chapter: CHAPTERS[chapter(s)].number }), x + 28, y + 58, wide - 56, 7, mint, 400, 'left', pixelFont)
      this.rect({ x: x + 26, y: y + 78, w: wide - 52, h: 1 }, 'rgba(103, 86, 107, .8)')
      button(this.t('pause.resume'), 94, () => this.show(), true)
      button(this.t('pause.journal'), 137, () => this.show('journal'))
      button(this.hudHidden ? this.t('pause.panelsHidden') : this.t('pause.panelsVisible'), 180, () => this.toggleHud())
      button(this.t('pause.settings'), 223, () => this.show('settings'))
      button(this.t('pause.saves'), 266, () => this.show('saves'))
      button(this.t('pause.fullscreen'), 309, () => this.fullscreen())
      if (window.neonstead) button(this.t('pause.quit'), 352, () => {
        this.colony.saveProgress()
        window.neonstead!.quit()
      })
      const controls = this.touch ? this.t('touch.controls')
        : this.t('pause.controls', { action: bindingLabel(loadSettings().bindings.action) })
      this.text(controls, x + wide / 2, y + height - 26, 11, muted, 500, 'center')
      this.text('v' + APP_VERSION, x + wide - 26, y + height - 26, 11, muted, 600, 'right')
    } else if (overlay === 'ending') {
      const milestone = CHAPTERS[this.endingChapter!]
      label(this.t('ending.chapterComplete', { chapter: milestone.number }))
      title(chapterText(this.endingChapter!, 'title'))
      const lastLight = this.endingChapter === 2 && s.sites.station === 'recovered' && s.securedDay === s.day
      const ending = lastLight ? this.t('chapter.2.lastLight') : chapterText(this.endingChapter!, 'ending')
      const afterEnding = copy(this.endingStory ?? ending, 101)
      this.text(this.t('ending.whatChanged'), x + 26, afterEnding + 8, 11, gold, 800)
      this.wrap(lastLight ? this.t('chapter.2.lastLightReward') : chapterText(this.endingChapter!, 'unlocked'), x + 26, afterEnding + 26, wide - 52, 14, mint, 19)
      button(chapterText(this.endingChapter!, 'next') + '  →', height - 60, () => {
        this.endingChapter = undefined
        this.endingStory = undefined
        this.show()
        this.colony.resume()
      }, true)
    } else if (overlay === 'settings') {
      this.settingsModal(x, y, wide)
    } else if (overlay === 'saves') {
      this.savesModal(s, x, y, wide, focusKey)
    } else if (overlay === 'journal') {
      this.journalModal(s, x, y, wide)
    } else {
      label(overlay === 'skills' ? 'EXPEDITION TRAINING' : 'EMBER FLATS · ARCHITECTURE')
      title(overlay === 'skills' ? 'Crew skills' : 'Colony plans')
      this.button({ x: x + wide - 64, y: y + 24, w: 38, h: 32 }, '×', () => this.show())
      if (overlay === 'skills') this.skills(s, x + 26, y + 103)
      else this.plans(s, x + 26, y + 103)
    }
  }

  private fullscreen() {
    if (window.neonstead) window.neonstead.fullscreen()
    else if (this.scale.isFullscreen) this.scale.stopFullscreen()
    else this.scale.startFullscreen()
  }

  private journalModal(s: State, x: number, y: number, wide: number) {
    this.fitText(this.t('journal.kicker'), x + 26, y + 24, wide - 52, 7, gold, 400, 'left', pixelFont)
    this.text(this.t('journal.title'), x + 26, y + 52, 31, ink, 800)
    this.button({ x: x + wide - 64, y: y + 24, w: 38, h: 32 }, '×', () => this.show())

    const archiveEntries = journalEntries(s)
    const filterCounts = journalFilterCounts(archiveEntries)
    const entries = filterJournalEntries(archiveEntries, this.journalFilter)
    const perPage = 2
    const lastPage = Math.max(0, Math.ceil(entries.length / perPage) - 1)
    this.journalPage = Math.max(0, Math.min(this.journalPage, lastPage))
    const start = this.journalPage * perPage
    const visible = entries.slice(start, start + perPage)

    const filterWidths = [64, 88, 98, 82, 64, 88, 74]
    let filterX = x + 26
    journalFilters.forEach((filter, index) => {
      const width = filterWidths[index]
      this.button({ x: filterX, y: y + 86, w: width, h: 23 }, `${this.t(('journal.filter.' + filter) as TranslationKey)} ${filterCounts[filter]}`, () => {
        this.journalFilter = filter
        this.journalPage = 0
        this.paint()
      }, false, this.journalFilter === filter)
      filterX += width + 7
    })

    if (!visible.length) {
      const empty = { x: x + 26, y: y + 119, w: wide - 52, h: 122 }
      this.panel(empty, muted)
      this.fitText(this.t('journal.empty'), empty.x + 18, empty.y + 49, empty.w - 36, 8, muted, 400, 'center', pixelFont)
    }

    visible.forEach((entry, index) => {
      const card = { x: x + 26, y: y + 119 + index * 130, w: wide - 52, h: 122 }
      const accent = entry.kind === 'site' ? '#f2bde7' : entry.kind === 'sector' ? mint : entry.kind === 'chapter' ? '#f0b86d' : entry.kind === 'colony' ? '#b8df8f' : entry.kind === 'clue' ? '#9de6e2' : gold
      this.panel(card, accent)
      this.accentDiamond(card.x + 16, card.y + 17, accent)
      this.fitText(entry.title.toUpperCase(), card.x + 29, card.y + 12, card.w - 180, 8, ink, 400, 'left', pixelFont)
      this.fitText(entry.meta.toUpperCase(), card.x + card.w - 150, card.y + 14, 135, 6, accent, 400, 'right', pixelFont)
      this.rect({ x: card.x + 14, y: card.y + 34, w: card.w - 28, h: 1 }, 'rgba(103, 86, 107, .75)')
      let size = 13
      let rows = this.lines(entry.body, card.w - 30, size, 650, 500)
      if (rows.length > 5) {
        const compact = this.lines(entry.body, card.w - 30, 12, 650, 500)
        if (compact.length <= 5) {
          size = 12
          rows = compact
        }
      }
      const truncated = rows.length > 5
      const shown = rows.slice(0, 5)
      if (truncated) shown[4] = shown[4].replace(/\s?\S+$/, '…')
      shown.forEach((row, rowIndex) => this.text(row, card.x + 15, card.y + 45 + rowIndex * 15, size, rowIndex === 0 ? ink : muted, rowIndex === 0 ? 650 : 500))
    })

    const navY = y + 392
    this.button({ x: x + 26, y: navY, w: 184, h: 30 }, this.t('journal.previous'), () => {
      this.journalPage--
      this.paint()
    }, this.journalPage === 0)
    this.fitText(this.t('journal.page', { from: start + 1, to: start + visible.length, total: entries.length }),
      x + wide / 2, navY + 8, 160, 7, muted, 400, 'center', pixelFont)
    this.button({ x: x + wide - 210, y: navY, w: 184, h: 30 }, this.t('journal.next'), () => {
      this.journalPage++
      this.paint()
    }, this.journalPage >= lastPage)
  }

  private settingsModal(x: number, y: number, wide: number) {
    this.fitText(this.t('settings.kicker'), x + 26, y + 24, wide - 52, 7, gold, 400, 'left', pixelFont)
    this.text(this.t('settings.title'), x + 26, y + 52, 31, ink, 800)
    this.button({ x: x + wide - 64, y: y + 24, w: 38, h: 32 }, '×', () => this.show())
    const rowX = x + 26
    const rowW = 204
    const inputX = x + 270
    const inputW = 204
    let row = y + 102

    const settings = loadSettings()
    this.volumeControl(this.t('settings.masterVolume'), this.audio.volume, rowX, row, rowW, value => this.setVolume(value))
    row += 48
    this.volumeControl(this.t('settings.musicMix'), this.audio.musicVolume, rowX, row, rowW, value => this.setMusicVolume(value))
    row += 48
    this.volumeControl(this.t('settings.effectsMix'), this.audio.effectsVolume, rowX, row, rowW, value => this.setEffectsVolume(value))
    row += 52

    this.fitText(this.t('settings.music'), rowX, row + 2, rowW, 7, muted, 400, 'left', pixelFont)
    this.button({ x: rowX, y: row + 17, w: rowW, h: 26 },
      this.t(this.audio.musicEnabled ? 'settings.musicOn' : 'settings.musicOff'), () => this.toggleMusic(), false, this.audio.musicEnabled)
    row += 50

    this.fitText(this.t('settings.display'), rowX, row + 2, rowW, 7, muted, 400, 'left', pixelFont)
    this.button({ x: rowX, y: row + 17, w: rowW, h: 26 },
      this.t(this.scale.isFullscreen || Boolean(window.neonstead) ? 'settings.fullscreen' : 'settings.windowed'),
      () => this.fullscreen())
    row += 50

    this.fitText(this.t('settings.hudScale'), rowX, row + 2, rowW, 7, muted, 400, 'left', pixelFont)
    this.button({ x: rowX, y: row + 17, w: rowW, h: 26 }, this.t('settings.hudScaleValue', { scale: settings.hudScale }), () => {
      const order = [80, 100, 120] as const
      const hudScale = order[(order.indexOf(loadSettings().hudScale) + 1) % order.length]
      storeSettings({ ...loadSettings(), hudScale })
      this.resize()
    })
    row += 50

    this.fitText(this.t('settings.quality'), rowX, row + 2, rowW, 7, muted, 400, 'left', pixelFont)
    const qualityLabels = { auto: this.t('settings.qualityAuto'), sharp: this.t('settings.qualitySharp'), fast: this.t('settings.qualityFast') } as const
    this.button({ x: rowX, y: row + 17, w: rowW, h: 26 }, qualityLabels[settings.quality ?? 'auto'] + ' — cycle', () => {
      const order = ['auto', 'sharp', 'fast'] as const
      const quality = order[(order.indexOf(loadSettings().quality ?? 'auto') + 1) % order.length]
      storeSettings({ ...loadSettings(), quality })
      this.paint()
    })
    row += 50

    this.fitText(this.t('settings.reducedMotion'), rowX, row + 2, rowW, 7, muted, 400, 'left', pixelFont)
    const motionLabels: Record<MotionSetting, string> = { auto: this.t('settings.motionAuto'), on: this.t('settings.motionOn'), off: this.t('settings.motionOff') }
    this.button({ x: rowX, y: row + 17, w: rowW, h: 26 }, motionLabels[settings.motion] + ' — cycle', () => {
      const order: MotionSetting[] = ['auto', 'on', 'off']
      const motion = order[(order.indexOf(loadSettings().motion) + 1) % order.length]
      storeSettings({ ...loadSettings(), motion })
      this.paint()
    })
    row += 50

    let inputRow = y + 102
    this.fitText(this.t('settings.inputBindings'), inputX, inputRow + 2, inputW, 7, gold, 400, 'left', pixelFont)
    inputRow += 22
    const labels: Record<InputAction, string> = {
      up: this.t('input.up'), left: this.t('input.left'), down: this.t('input.down'), right: this.t('input.right'),
      jump: this.t('input.jump'), action: this.t('input.action'), food: this.t('input.food'), meal: this.t('input.meal'), menu: this.t('input.menu'),
    }
    for (const action of inputActions) {
      const capturing = this.capturingBinding === action
      this.button({ x: inputX, y: inputRow, w: inputW, h: 25 },
        capturing ? `${labels[action]} · press a key…` : `${labels[action]} · ${bindingLabel(settings.bindings[action])}`,
        () => {
          this.capturingBinding = capturing ? undefined : action
          this.paint()
        }, false, capturing)
      inputRow += 30
    }
    this.button({ x: inputX, y: inputRow + 3, w: inputW, h: 27 }, this.t('settings.resetBindings'), () => {
      storeSettings({ ...loadSettings(), bindings: { ...defaultBindings } })
      this.capturingBinding = undefined
      this.colony.rebindInput()
      this.paint()
    })
    inputRow += 39
    this.wrap(this.t('settings.inputNote'), inputX, inputRow, inputW, 11, muted, 15)

    this.button({ x: rowX, y: y + 518, w: wide - 52, h: 30 }, this.t('settings.back'), () => this.show('pause'), false, true)
  }

  private volumeControl(label: string, value: number, x: number, y: number, w: number, set: (volume: number) => void) {
    this.fitText(label, x, y + 1, w, 7, muted, 400, 'left', pixelFont)
    this.button({ x, y: y + 18, w: 34, h: 28 }, '−', () => set(value - 10))
    const barX = x + 46
    const barW = w - 132
    this.fillChamfer({ x: barX, y: y + 26, w: barW, h: 12 }, 3, '#0c0a14')
    const active = Math.round(value / 10)
    for (let i = 0; i < 10; i++) {
      this.rect({ x: barX + 3 + i * 7, y: y + 29, w: 5, h: 6 }, i < active ? mint : '#443649')
    }
    this.button({ x: x + w - 84, y: y + 18, w: 34, h: 28 }, '+', () => set(value + 10))
    this.text(value + '%', x + w - 4, y + 26, 7, ink, 400, 'right', pixelFont)
  }

  private setVolume(volume: number) {
    this.audio.setVolume(volume)
    void this.audio.unlock().then(() => this.audio.play('talk'))
    this.paint()
  }

  private setMusicVolume(volume: number) {
    this.audio.setMusicVolume(volume)
    void this.audio.unlock()
    this.paint()
  }

  private setEffectsVolume(volume: number) {
    this.audio.setEffectsVolume(volume)
    void this.audio.unlock().then(() => this.audio.play('talk'))
    this.paint()
  }

  private archiveFeedback(text: string) {
    // The normal field log is hidden behind the archive. Keep the result in
    // the panel unless a delayed file read finishes after the player leaves.
    if (this.overlay !== 'saves') return this.message(text, 'Warden’s journal')
    this.archiveNotice = text
    this.paint()
  }

  private exportPortableSlot(slot: number) {
    const exported = exportSlot(slot)
    if (!exported) return
    const blob = new Blob([exported], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    const filename = portableSaveFilename(slot, APP_VERSION)
    anchor.download = filename
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    this.archiveFeedback(this.t('saves.exported', { slot, file: filename }))
  }

  private importPortableSlot(slot: number) {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'application/json,.json'
    input.style.display = 'none'
    input.onchange = () => {
      const file = input.files?.[0]
      input.remove()
      if (!file) return
      if (file.size > PORTABLE_SAVE_MAX_BYTES) return this.archiveFeedback(this.t('saves.importFailed'))
      void file.text().then(serialized => {
        const imported = importSlot(serialized, slot)
        this.archiveFeedback(imported
          ? this.t('saves.imported', { slot, day: imported.day, chapter: chapter(imported) })
          : this.t('saves.importFailed'))
      }).catch(() => this.archiveFeedback(this.t('saves.importFailed')))
    }
    input.addEventListener('cancel', () => input.remove())
    document.body.appendChild(input)
    input.click()
  }

  private savesModal(s: State, x: number, y: number, wide: number, focusKey?: string) {
    // Collect the row actions first: a save or import can enable controls
    // earlier in the tab order. Resolve focus before drawing the focus ring.
    const actions: (Control & { label: string; disabled: boolean })[] = []
    const button = (key: string, box: Bounds, label: string, run: () => void, disabled = false) => {
      actions.push({ key, box, label, run, disabled })
    }
    this.fitText(this.t('saves.kicker'), x + 26, y + 24, wide - 52, 7, gold, 400, 'left', pixelFont)
    this.text(this.t('saves.title'), x + 26, y + 52, 31, ink, 800)
    button('archive:close', { x: x + wide - 64, y: y + 24, w: 38, h: 32 }, '×', () => this.show())
    const rowX = x + 26
    const rowW = wide - 52
    const slots = listSlots()
    slots.forEach((info, i) => {
      const row = y + 104 + i * 58
      this.fillChamfer({ x: rowX, y: row, w: rowW, h: 48 }, 6, '#282533')
      this.strokeChamfer({ x: rowX, y: row, w: rowW, h: 48 }, 6, 'rgba(103, 86, 107, .9)')
      if (info) {
        const when = new Date(info.savedAt)
        const stamp = `${pad(when.getHours())}:${pad(when.getMinutes())}`
        this.fitText(this.t('saves.summary', { slot: info.slot, day: pad(info.day), chapter: info.chapter }), rowX + 12, row + 8, rowW - 330, 13, ink, 700)
        this.fitText(this.t('saves.savedAt', { time: stamp }), rowX + 12, row + 27, rowW - 330, 11, muted)
      } else {
        this.text(this.t('saves.empty', { slot: i + 1 }), rowX + 12, row + 8, 13, muted, 700)
      }
      button(`archive:${i + 1}:backup`, { x: rowX + rowW - 318, y: row + 9, w: 58, h: 30 }, this.t('saves.backup'), () => {
        const restored = restoreSlotBackup(i + 1)
        if (!restored) return this.archiveFeedback(this.t('saves.backupFailed', { slot: i + 1 }))
        this.show()
        this.colony.startPlay(restored)
        this.message(this.t('saves.backupRestored', { slot: i + 1 }), 'Warden’s journal')
      }, !hasSlotBackup(i + 1))
      button(`archive:${i + 1}:save`, { x: rowX + rowW - 254, y: row + 9, w: 48, h: 30 }, this.t('saves.save'), () => {
        const saved = saveSlot(s, i + 1)
        this.archiveFeedback(this.t(saved ? 'saves.saved' : 'saves.saveFailed', { slot: i + 1 }))
      })
      button(`archive:${i + 1}:load`, { x: rowX + rowW - 200, y: row + 9, w: 48, h: 30 }, this.t('saves.load'), () => {
        const restored = loadSlot(i + 1)
        if (!restored) return
        this.show()
        this.colony.startPlay(restored)
        this.message(this.t('saves.restored', { slot: i + 1 }), 'Warden’s journal')
      }, !info)
      button(`archive:${i + 1}:export`, { x: rowX + rowW - 146, y: row + 9, w: 68, h: 30 }, this.t('saves.export'), () => this.exportPortableSlot(i + 1), !info)
      button(`archive:${i + 1}:import`, { x: rowX + rowW - 72, y: row + 9, w: 64, h: 30 }, this.t('saves.import'), () => this.importPortableSlot(i + 1))
    })
    if (focusKey) {
      // Close is always the first enabled control, and safe if the action vanished.
      const index = actions.filter(action => !action.disabled).findIndex(action => action.key === focusKey)
      this.focus = Math.max(0, index)
    }
    for (const { key, box, label, run, disabled } of actions) this.button(box, label, run, disabled, false, key)
    this.fitText(this.archiveNotice ?? this.t('saves.footer'), rowX, y + 104 + 3 * 58 + 6, rowW, 11, this.archiveNotice ? ink : muted)
  }

  private skills(s: State, x: number, y: number) {
    const crew = this.selectedCrew
    const xp = s.crew[crew]
    const level = crewLevel(xp ?? 0)
    for (const [i, id] of crewOrder.entries()) {
      this.button({ x: x + i * 156, y, w: 150, h: 30 }, CREW[id].name, () => {
        this.selectedCrew = id
        this.paint()
      }, false, id === crew)
    }
    this.text(xp === undefined ? crewRole(crew) + ' · Not recruited' : `LEVEL ${level} · ${xp % 60} / 60 XP TO NEXT LEVEL`,
      x, y + 42, 13, CREW[crew].color, 750)
    this.text(crewSkillPoints(s, crew) + ' SP AVAILABLE', x + 620, y + 42, 13, mint, 750, 'right')
    this.text(CREW[crew].perk + (level >= 2 ? ' · Active' : ''), x, y + 65, 14)
    this.text('Earn 1 SP at levels 3, 5, 7 and 9.', x, y + 86, 12, muted)
    skillBranches[crew].forEach((branch, col) => {
      const cx = x + col * 316
      this.text(branch.name, cx, y + 115, 15, gold, 750)
      branch.skills.forEach((id, rank) => {
        const row = y + 142 + 94 * rank
        const { name, effect } = SKILLS[id]
        const status = crewSkillStatus(s, crew, id)
        const hint = status === 'locked' && rank > 0 ? `LV ${skillLevel(rank)} · Requires ${SKILLS[branch.skills[0]].name}` : `LV ${skillLevel(rank)}`
        this.text(name, cx, row, 14, ink, 700)
        this.text(hint, cx + 300, row, 11, muted, 500, 'right')
        this.wrap(effect, cx, row + 20, 300, 12, muted)
        const label = { available: 'Learn · 1 SP', 'no-points': 'Needs 1 SP', locked: 'Locked', learned: 'Learned' }[status]
        this.button({ x: cx, y: row + 53, w: 300, h: 26 }, label, () => {
          this.colony.trainCompanion(crew, id)
        }, status !== 'available', status === 'available')
      })
    })
  }

  private plans(s: State, x: number, y: number) {
    for (const [i, id] of facilityOrder.entries()) {
      this.button({ x, y: y + i * 36, w: 166, h: 30 }, structureDisplayName(id), () => {
        this.selectedFacility = id
        this.paint()
      }, false, id === this.selectedFacility)
    }
    const id = this.selectedFacility
    const tier = structureTier(s, id)
    const next = nextTier(s, id)
    const cost = next && projectCost(s, id, next)
    const energy = constructionEnergy(s)
    const reserved = cost && canAfford(s.inventory, cost) && reservesShelterAlloy(s, id, cost)
    x += 190
    this.text(structureDisplayName(id), x, y + 2, 20, ink, 750)
    this.text(tier ? 'TIER ' + tierLabel[tier] : 'UNBUILT', x, y + 36, 13, gold, 750)
    if (tier) this.wrap(FACILITIES[id][tier - 1], x, y + 58, 421)
    if (next && cost) {
      this.text('NEXT · TIER ' + tierLabel[next], x, y + 105, 13, gold, 750)
      this.wrap(FACILITIES[id][next - 1], x, y + 128, 421)
      this.wrap(formatCost(cost) + ' · ' + energy + ' energy' + (reserved ? ' · Reserve 1 Alloy for the caravan' : ''),
        x, y + 158, 421, 14, canAfford(s.inventory, cost) && !reserved && s.energy >= energy ? mint : muted)
    } else this.text('Fully upgraded', x, y + 105, 14, mint)
    this.wrap('Build at the marked pads. Start with the Scrap Foundry and Sky Scanner for renewable building materials.',
      x, y + 218, 421, 14, muted)
  }
}
