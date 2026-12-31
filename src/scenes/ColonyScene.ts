import fieldArt from './assets/field.webp'
import propArt from './assets/props.webp'
import { footwayOpen, isFootwayTile } from '../systems/shoreSurvey'
import Phaser from 'phaser'
import { CARAVAN_SETTLERS, caravanOrder } from '../data/caravan'
import type { SettlerId } from '../data/caravan'
import { CAMP, CREW, DECORATIONS, DECORATION_VARIANTS, PLOT, STRUCTURES, WRECKS, crewOrder, decorationOrder } from '../data/colony'
import type { CrewId, DecorationId } from '../data/colony'
import { SITES, siteIds } from '../data/expedition'
import { INTERIORS, ROOM_SIZE, ROOM_SPAWN, interiorIds } from '../data/interiors'
import type { InteriorId } from '../data/interiors'
import type { SkillId } from '../data/skills'
import { ARCHIVES, ARK, SLEDS } from '../data/story'
import type { Chapter } from '../data/story'
import { HEIGHT, WIDTH, zoneAt } from '../data/world'
import type { Zone } from '../data/world'
import { ACTOR_SCALE, IDLE_FRAME, WALK_FRAMES, makeActors } from '../entities/sprites'
import type { Direction } from '../entities/sprites'
import type { Cue, GameAudio } from '../systems/audio'
import { canOccupyInterior, enteringInterior, exteriorDoor, interiorOpen, interiorTarget, leavingInterior, nearbyInterior } from '../systems/interiors'
import { crewPosition, settlerPosition } from '../systems/schedules'
import { fieldAction, SUPPER_SEAT, type FieldPrompt, type RoomVisit } from '../systems/fieldAction'
import { inputActions, keyCode } from '../systems/input'
import type { InputAction } from '../systems/input'
import { createJumpState, requestJump, resetJumpState, stepJump } from '../systems/jump'
import { AO_COLOR } from './d275/ao'
import { airborneShadow, shadowSortKey } from './d275/shadow'
import { sunShadowOffset } from './depth'
import { ISO_AMBIENT_DEPTH, ISO_FLOATER_DEPTH, ISO_FX_DEPTH, ISO_GLOW_DEPTH, ISO_GROUND_DEPTH, ISO_HEIGHT, ISO_MARKER_DEPTH, ISO_ORIGIN_X, ISO_ORIGIN_Y, ISO_WIDTH, isoDepth, isoInputToWorld, isoViewToWorldBounds, toIso } from './iso'
import { nextPhotoPan, nextPhotoZoom, playerInputBlocked, worldSimulationActive } from '../systems/photoMode'
import type { PhotoPanAction, PhotoZoomAction } from '../systems/photoMode'
import { loadSettings, reducedMotionActive } from '../systems/settings'
import { capsulePose } from '../systems/maglev'
import { TILE, cacheLockOpen, canOccupy, caravanArrived, chapter, currentTarget, discover, eatCrop, interact, save, sledsOpen, spendSkill, storyTarget, structureTier, tick, trainCrew, crewTrainingText, world } from '../systems/state'
import type { Action, Point, State } from '../systems/state'
import { crittersFor, decorationLightScale, weatherAt, weatherParticleCount } from '../systems/weather'
import { hudLayout, objectiveIndicator } from '../ui/hudLayout'
import { ObjectLayer, RELAY_ART_KEY, drawScenery } from './art'
import type { Light } from './art'
import signalRelayArt from './assets/signal-relay.png?no-inline'
import { atlasScenery } from './atlas'
import { createSceneryCuller } from './sceneryVisibility'
import { drawArk, drawExpedition, drawFieldRecords } from './expeditionArt'
import { SHORELINE_CELL, drawGround, isWaterPixel, shorelineCells } from './ground'
import { InteriorArt } from './interiorArt'
import { Lighting, LIGHTING_MARGIN } from './lighting'
import { cloudVisible, WaterSparkleWindow } from './effectsMath'
import { LIGHTING_TICK } from './lightingMath'
import { expeditionSignalKey, expeditionSignalLights } from './expeditionLights'
import { hash, paint } from './pixels'
import { drawShoreSurvey } from './shoreSurveyArt'
import { badgeKinds, drawBearingDial, drawObjectiveBadge, objectivePose } from './wayfinding'

export const VIEW = { width: 1024, height: 648 }
const SPEED = 100
const LIGHT_CELL = 256
// Canonical bake-time sun (15:00, NW light / SE cast shadow), shared with
// ground.ts, buildings.ts and expeditionArt.ts.
const BAKE_SUN = sunShadowOffset(900)
function decorationOrderKey(s: State) {
  return decorationOrder.map(id => s.decorationVariants[id] ?? 'ember').join(',')
}

const sparkColors: Partial<Record<Cue, number>> = {
  recruit: 0xffc991, salvage: 0xfbc291, build: 0xffd3a1, tend: 0xc7ad88,
  water: 0x95e8df, harvest: 0xcde992, rest: 0xffc187, eat: 0xcde992,
  signal: 0xffdda5, train: 0xdba9ed, discover: 0xa9e4d4, decorate: 0xffc9de,
}
type Spark = Point & { vx: number; vy: number; color: number; birth: number; life: number }
const CODES = Phaser.Input.Keyboard.KeyCodes
function compact<T>(items: T[], keep: (item: T) => boolean) {
  let write = 0
  for (let read = 0; read < items.length; read++) {
    const item = items[read]
    if (keep(item)) items[write++] = item
  }
  items.length = write
}

// Phaser queues a sort of the entire layer even when setDepth writes the
// existing value. Preserve exact depth (including fractional rail positions)
// and only invalidate draw order on a real change.
function syncDepth(item: Phaser.GameObjects.Components.Depth, depth: number) {
  if (item.depth !== depth) item.setDepth(depth)
}

function placeActor(image: Phaser.GameObjects.Image, wx: number, wy: number) {
  const iso = toIso(wx, wy)
  image.setPosition(iso.x, iso.y)
  syncDepth(image, isoDepth(wx, wy))
}

type GameKey = InputAction | 'arrowUp' | 'arrowLeft' | 'arrowDown' | 'arrowRight'

function gameKeys() {
  const bindings = loadSettings().bindings
  const configured = Object.fromEntries(inputActions.map(action => [action, keyCode(bindings[action])])) as Record<InputAction, number>
  // Arrows are only movement shortcuts when unclaimed. If an arrow has
  // its own binding, reuse the direction's primary key as the fallback.
  const claimed = new Set(Object.values(configured))
  const arrow = (code: number, primary: number) => claimed.has(code) ? primary : code
  return {
    ...configured,
    arrowUp: arrow(CODES.UP, configured.up), arrowLeft: arrow(CODES.LEFT, configured.left),
    arrowDown: arrow(CODES.DOWN, configured.down), arrowRight: arrow(CODES.RIGHT, configured.right),
  }
}

const PIXEL_EFFECTS = [
  { id: 'campfire', frames: 36, pivotY: .875, structure: null },
  { id: 'energy-core', frames: 29, pivotY: .88, structure: 'refinery' },
  { id: 'hologram', frames: 48, pivotY: .885, structure: 'relay' },
  { id: 'plasma-ball', frames: 36, pivotY: .923, structure: 'observatory' },
] as const
type PixelEffect = typeof PIXEL_EFFECTS[number]['id']

export interface ColonyUI {
  readonly walkDirection: Point
  readonly coversWorld: boolean
  cancelPointer(only?: 'food' | 'meal'): void
  ownsConfirm(event: KeyboardEvent): boolean
  updateHud(s: State, location?: string, prompt?: FieldPrompt): void
  message(text: string, name?: string, portrait?: CrewId): void
  ending(chapter: Chapter, trigger?: KeyboardEvent, story?: string): void
}

type Puff = { x: number; y: number; born: number }

export class ColonyScene extends Phaser.Scene {
  private exterior!: Phaser.GameObjects.Layer
  private doors!: Phaser.GameObjects.Graphics
  private player!: Phaser.GameObjects.Image
  private playerShadow!: Phaser.GameObjects.Ellipse
  private jumpState = createJumpState()
  private room?: RoomVisit & { player: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Ellipse; art: InteriorArt }
  private transitioning = false
  private cancelRoomFade?: () => void
  private crew = {} as Record<CrewId, Phaser.GameObjects.Image>
  private crewShadows = {} as Record<CrewId, Phaser.GameObjects.Ellipse>
  private settlers = {} as Record<SettlerId, Phaser.GameObjects.Image>
  private settlerShadows = {} as Record<SettlerId, Phaser.GameObjects.Ellipse>
  private objects!: ObjectLayer
  private expedition!: Phaser.GameObjects.Graphics
  private expeditionBaked: Phaser.GameObjects.RenderTexture[] = []
  private expeditionBakeKey = ''
  private records!: Phaser.GameObjects.Graphics
  private ark!: Phaser.GameObjects.Graphics
  private arkBaked?: Phaser.GameObjects.RenderTexture
  private fx!: Phaser.GameObjects.Graphics
  private glow!: Phaser.GameObjects.Graphics
  private marker!: Phaser.GameObjects.Graphics
  private clouds: Phaser.GameObjects.Image[] = []
  private auroras: Phaser.GameObjects.TileSprite[] = []
  private rainFx!: Phaser.GameObjects.Blitter
  private rainGlow!: Phaser.GameObjects.Blitter
  private motesFx!: Phaser.GameObjects.Blitter
  private motesGlow!: Phaser.GameObjects.Blitter
  private rainDrops: Phaser.GameObjects.Bob[] = []
  private rainGlowDrops: Phaser.GameObjects.Bob[] = []
  private moteDust: Phaser.GameObjects.Bob[] = []
  private moteGlows: Phaser.GameObjects.Bob[] = []
  private dustFx!: Phaser.GameObjects.Blitter
  private stormFx!: Phaser.GameObjects.Blitter
  private stormGlow!: Phaser.GameObjects.Blitter
  private dustBits: Phaser.GameObjects.Bob[] = []
  private stormBits: Phaser.GameObjects.Bob[] = []
  private waterFx!: Phaser.GameObjects.Blitter
  private waterGlow!: Phaser.GameObjects.Blitter
  private shoreFx!: Phaser.GameObjects.Blitter
  private readonly waterWindow = new WaterSparkleWindow()
  private waterSparkles: Phaser.GameObjects.Bob[] = []
  private waterGlowSparkles: Phaser.GameObjects.Bob[] = []
  private shoreSparkles: Phaser.GameObjects.Bob[] = []
  private capsule!: Phaser.GameObjects.Image
  private capsuleGlow!: Phaser.GameObjects.Image
  private critterFx!: Phaser.GameObjects.Blitter
  private critterGlow!: Phaser.GameObjects.Blitter
  private critterBobs: Phaser.GameObjects.Bob[] = []
  private critterGlowBobs: Phaser.GameObjects.Bob[] = []
  private particleFx!: Phaser.GameObjects.Blitter
  private particleGlow!: Phaser.GameObjects.Blitter
  private particleBobs: Phaser.GameObjects.Bob[] = []
  private particleGlowBobs: Phaser.GameObjects.Bob[] = []
  private particleNormalCount = 0
  private particleGlowCount = 0
  private particleNormalVisible = 0
  private particleGlowVisible = 0
  private waterSparkleVisible = 0
  private waterGlowVisible = 0
  private shoreSparkleVisible = 0
  private critterNormalVisible = 0
  private critterGlowVisible = 0
  private stormGlowBits: Phaser.GameObjects.Bob[] = []
  private rippleRings: Phaser.GameObjects.Image[] = []
  private relayRing!: Phaser.GameObjects.Image
  private targetRingBack!: Phaser.GameObjects.Image
  private targetRingFront!: Phaser.GameObjects.Image
  private storyRing!: Phaser.GameObjects.Image
  private objectiveBadge!: Phaser.GameObjects.Image
  private readonly crewLight: Light = { x: 0, y: 0, radius: 36, color: 0xffc28c, intensity: .82 }
  private lighting!: Lighting
  private lastEffectsTime = 0
  private actorTextureKeys = new WeakMap<Phaser.GameObjects.Image, string>()
  private sceneLights: Light[] = []
  private sceneLightCells = new Map<number, Light[]>()
  private sceneLightLookup = new Set<Light>()
  private visibleSceneLights: Light[] = []
  private lightBuffer: Light[] = []
  private dynamicLightCache: Light[] = []
  private dynamicLightKey = ''
  private dynamicLightMinute = -1
  private relayPulseLight?: Light
  private animatedFx: Partial<Record<PixelEffect, Phaser.GameObjects.Sprite>> = {}
  private keys = {} as Record<GameKey, Phaser.Input.Keyboard.Key>
  private readonly handledFieldKeys = new WeakSet<KeyboardEvent>()
  private direction: Direction = 'down'
  private moving = false
  private lastStep = 0
  private stepFlip = false
  private puffs: Puff[] = []
  private activePlay = false
  private started = false
  private panelOpen = false
  private photoMode = false
  private photoViewPending = false
  private photoZoom = 1
  private photoPan = { x: 0, y: 0 }
  private photoCamera?: { zoom: number; centerX: number; centerY: number }
  private autosave = 0
  private uiTimer = 0
  private target?: Action & Point
  private targetScanKey = ''
  private targetScanAt = 0
  private actionFrame = -1
  private sparks: Spark[] = []
  private floaters: { text: Phaser.GameObjects.Text; born: number }[] = []
  private lastXp = 0
  private lastLevel = 1
  private exhaustedNotified = false
  private introUntil = 0
  private introZoom = 1
  private leadX = 0
  private leadY = 0
  private layout!: ReturnType<typeof hudLayout>
  private reducedMotionMedia?: MediaQueryList

  constructor(private s: State, private ui: ColonyUI, private audio: GameAudio) {
    super('colony')
  }

  preload() {
    this.load.image('field-actors', fieldArt)
    this.load.image('field-props', propArt)
    this.load.image(RELAY_ART_KEY, signalRelayArt)
    const queue = (id: PixelEffect) => this.load.atlas(`fx-${id}`, `assets/fx/${id}.webp`, `assets/fx/${id}.json`)
    const later: PixelEffect[] = []
    for (const { id, structure } of PIXEL_EFFECTS) {
      if (this.textures.exists(`fx-${id}`)) continue
      if (structure && !structureTier(this.s, structure)) later.push(id)
      else queue(id)
    }
    if (!later.length) return

    // Phaser also renders during preload. Only the first frame after CREATE
    // should trigger the warm-up for unbuilt facilities.
    const created = () => this.events.once(Phaser.Scenes.Events.RENDER, start)
    const start = () => {
      for (const id of later) queue(id)
      this.load.on(Phaser.Loader.Events.FILE_COMPLETE, ready)
      this.load.once(Phaser.Loader.Events.COMPLETE, finish)
      this.load.start()
    }
    const ready = (_key: string, type: string) => {
      // Install complete image + JSON pairs independently of slow or missing siblings.
      if (type === 'atlasjson') this.createPixelEffects()
    }
    const finish = () => {
      this.events.off(Phaser.Scenes.Events.CREATE, created)
      this.events.off(Phaser.Scenes.Events.RENDER, start)
      this.events.off(Phaser.Scenes.Events.SHUTDOWN, finish)
      this.load.off(Phaser.Loader.Events.FILE_COMPLETE, ready)
      this.load.off(Phaser.Loader.Events.COMPLETE, finish)
    }
    this.events.once(Phaser.Scenes.Events.CREATE, created)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, finish)
  }

  create() {
    const fixedArt = drawGround(this).map(part => this.add.image(part.x0, part.y0, part.key).setOrigin(0).setDepth(-10))
    // Project the entire baked terrain onto an exact 2:1 isometric diamond plane on the GPU.
    // rotate(45°) then scale(sqrt(2), 1/sqrt(2)) maps (wx, wy) -> (wx - wy, (wx + wy) * 0.5).
    const groundIso = this.add.container(ISO_ORIGIN_X, ISO_ORIGIN_Y)
      .setScale(Math.SQRT2, Math.SQRT1_2)
      .setDepth(ISO_GROUND_DEPTH)
    const groundRotated = this.add.container(0, 0).setRotation(Math.PI / 4)
    groundIso.add(groundRotated)
    for (const part of fixedArt) groundRotated.add(part)
    const scenery = drawScenery(this, this.sceneLights)
    atlasScenery(this, scenery)
    const cull = createSceneryCuller(scenery)
    const camera = this.cameras.main
    for (const light of this.sceneLights) {
      const iso = toIso(light.x, light.y)
      light.x = iso.x
      light.y = iso.y
      const x0 = Math.floor((light.x - light.radius) / LIGHT_CELL)
      const x1 = Math.floor((light.x + light.radius) / LIGHT_CELL)
      const y0 = Math.floor((light.y - light.radius) / LIGHT_CELL)
      const y1 = Math.floor((light.y + light.radius) / LIGHT_CELL)
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const key = x + y * 64
        const cell = this.sceneLightCells.get(key)
        if (cell) cell.push(light)
        else this.sceneLightCells.set(key, [light])
      }
    }
    this.expedition = this.add.graphics().setDepth(-5)
    drawExpedition(this.expedition)
    this.objects = new ObjectLayer(this)
    this.records = this.add.graphics().setDepth(-4)
    const arkCenter = toIso(world(ARK).x, world(ARK).y)
    this.ark = this.add.graphics().setDepth(isoDepth(world(ARK).x, world(ARK).y) + 6)
    void arkCenter
    makeActors(this)
    for (const id of crewOrder) {
      const point = world(CREW[id])
      const iso = toIso(point.x, point.y + 4)
      const d = isoDepth(point.x, point.y + 4)
      this.crewShadows[id] = this.add.ellipse(iso.x, iso.y, 12, 5, 0x140e1e, .34).setDepth(d - .5)
      this.crew[id] = this.add.image(iso.x, iso.y, `${id}-down-0`).setOrigin(.5, 1).setScale(ACTOR_SCALE * 1.15).setDepth(d)
    }
    for (const id of caravanOrder) {
      const point = world(CARAVAN_SETTLERS[id])
      const iso = toIso(point.x, point.y + 4)
      const d = isoDepth(point.x, point.y + 4)
      this.settlerShadows[id] = this.add.ellipse(iso.x, iso.y, 12, 5, 0x140e1e, .34).setDepth(d - .5).setVisible(false)
      this.settlers[id] = this.add.image(iso.x, iso.y, `${id}-down-0`).setOrigin(.5, 1).setScale(ACTOR_SCALE * 1.15).setDepth(d).setVisible(false)
    }
    const playerIso = toIso(this.s.x, this.s.y + 4)
    const playerDepth = isoDepth(this.s.x, this.s.y + 4)
    this.playerShadow = this.add.ellipse(playerIso.x, playerIso.y, 13, 5.5, 0x140e1e, .38).setDepth(playerDepth - .5)
    this.player = this.add.image(playerIso.x, playerIso.y, 'warden-down-0').setOrigin(.5, 1).setScale(ACTOR_SCALE * 1.15).setDepth(playerDepth)
    this.fx = this.add.graphics().setDepth(ISO_FX_DEPTH)
    const cloud = paint(this, 'cloud', 96, 48, 48, 24, (r) => {
      for (let i = 0; i < 9; i++) {
        const cx = Math.round((hash(i, 1, 9) - .5) * 60)
        const cy = Math.round((hash(i, 2, 9) - .5) * 16)
        const rx = 14 + Math.round(hash(i, 3, 9) * 14)
        for (let y = -rx; y <= rx; y++) for (let x = -rx; x <= rx; x++) {
          if ((x * x) / (rx * rx) + (y * y) / (rx * rx * .3) <= 1) r(0x140f22, cx + x, cy + y, 1, 1, .2)
        }
      }
    }, { outline: false })
    for (let i = 0; i < 5; i++) {
      this.clouds.push(this.add.image(hash(i, 0, 11) * WIDTH * TILE, hash(i, 1, 11) * HEIGHT * TILE, cloud)
        .setScale(2 + hash(i, 2, 11) * 2).setDepth(ISO_AMBIENT_DEPTH).setAlpha(.5))
    }
    this.glow = this.add.graphics().setDepth(ISO_GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD)
    const rainTexture = paint(this, 'neon-rain-streak', 1, 7, 0, 0, (r) => {
      for (let y = 0; y < 7; y++) r(0xffffff, 0, y, 1, 1, .5)
    }, { outline: false })
    this.rainFx = this.add.blitter(0, 0, rainTexture).setDepth(ISO_FX_DEPTH).setVisible(false)
    this.rainGlow = this.add.blitter(0, 0, rainTexture).setDepth(ISO_GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD).setVisible(false)
    for (let i = 0; i < 90; i++) {
      const tint = i % 5 === 0 ? 0xff9be8 : i % 3 === 0 ? 0x8ce9ff : 0x6fb7e8
      const bob = this.rainFx.create(0, 0)
      bob.tint = tint
      bob.alpha = 1
      this.rainDrops.push(bob)
      if (i % 3 === 0) {
        const glowBob = this.rainGlow.create(0, 0)
        glowBob.tint = tint
        glowBob.alpha = .55
        this.rainGlowDrops.push(glowBob)
      }
    }
    const moteTexture = paint(this, 'ambient-mote', 1, 1, 0, 0, (r) => r(0xffffff, 0, 0, 1, 1, .7), { outline: false })
    this.motesFx = this.add.blitter(0, 0, moteTexture).setDepth(ISO_FX_DEPTH).setVisible(false)
    this.motesGlow = this.add.blitter(0, 0, moteTexture).setDepth(ISO_GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD).setVisible(false)
    for (let i = 0; i < 60; i++) {
      const bob = this.motesFx.create(0, 0)
      bob.tint = i % 5 === 0 ? 0xb6ffda : i % 3 === 0 ? 0xffffff : 0xffe2b8
      bob.alpha = .32 + hash(i, 3, 513) * .3
      this.moteDust.push(bob)
      if (i < 42) {
        const glowBob = this.motesGlow.create(0, 0)
        glowBob.tint = i % 4 === 0 ? 0xb6ffda : i % 3 === 0 ? 0x9fdcff : 0xffe08a
        glowBob.alpha = .5
        this.moteGlows.push(glowBob)
      }
    }
    const weatherTextureKey = paint(this, 'weather-particle', 3, 1, 0, 0, (r) => r(0xffffff, 0, 0, 3, 1, 1), { outline: false })
    const weatherTexture = this.textures.get(weatherTextureKey)
    weatherTexture.add('single', 0, 0, 0, 1, 1)
    weatherTexture.add('double', 0, 0, 0, 2, 1)
    weatherTexture.add('triple', 0, 0, 0, 3, 1)
    this.dustFx = this.add.blitter(0, 0, weatherTextureKey).setDepth(ISO_FX_DEPTH).setVisible(false)
    for (let i = 0; i < 70; i++) {
      const bob = this.dustFx.create(0, 0, i % 5 === 0 ? 'double' : 'single')
      bob.tint = i % 4 === 0 ? 0xffb361 : i % 4 === 1 ? 0xe8874f : 0xd9a066
      bob.alpha = .3 + .25 * hash(i, 4, 324)
      this.dustBits.push(bob)
    }
    this.waterFx = this.add.blitter(0, 0, weatherTextureKey).setDepth(ISO_FX_DEPTH).setVisible(false)
    this.waterGlow = this.add.blitter(0, 0, weatherTextureKey).setDepth(ISO_GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD).setVisible(false)
    this.shoreFx = this.add.blitter(0, 0, weatherTextureKey).setDepth(ISO_FX_DEPTH).setVisible(false)
    for (let i = 0; i < 192; i++) {
      const sparkle = this.waterFx.create(0, 0, 'single', false)
      sparkle.tint = 0xe8fff8
      this.waterSparkles.push(sparkle)
      const glow = this.waterGlow.create(0, 0, 'double', false)
      glow.tint = 0x7fe6d0
      this.waterGlowSparkles.push(glow)
      const shore = this.shoreFx.create(0, 0, 'single', false)
      shore.tint = 0xf2fff8
      this.shoreSparkles.push(shore)
    }
    const critterTextureKey = paint(this, 'critter-effect-atlas', 24, 12, 0, 0, (r) => {
      r(0x6f7a95, 0, 0, 1, 1, .5)
      r(0x6f7a95, 6, 0, 1, 1, .5)
      r(0x8f9ab5, 2, 1, 3, 1)
      r(0x3a4152, 1, 2, 5, 3)
      r(0x7fa2b5, 9, 0, 3, 1, .9)
      r(0xbfd9e2, 8, 1, 5, 1, .9)
      r(0xffffff, 15, 0, 1, 1)
      for (let y = 0; y < 2; y++) for (let x = 16; x < 18; x++) r(0xffffff, x, y, 1, 1)
      r(0xffffff, 20, 0, 2, 1)
      for (let y = 3; y < 6; y++) for (let x = 12; x < 15; x++) r(0xffffff, x, y, 1, 1)
      for (let y = 3; y < 7; y++) for (let x = 16; x < 20; x++) r(0xffffff, x, y, 1, 1)
      for (let y = 6; y < 11; y++) for (let x = 0; x < 5; x++) r(0xffffff, x, y, 1, 1)
      for (let y = 6; y < 12; y++) for (let x = 6; x < 12; x++) r(0xffffff, x, y, 1, 1)
    }, { outline: false })
    const critterTexture = this.textures.get(critterTextureKey)
    critterTexture.add('drone', 0, 0, 0, 7, 5)
    critterTexture.add('skimmer', 0, 8, 0, 5, 2)
    critterTexture.add('pixel', 0, 15, 0, 1, 1)
    critterTexture.add('square2', 0, 16, 0, 2, 2)
    critterTexture.add('wide2', 0, 20, 0, 2, 1)
    critterTexture.add('square3', 0, 12, 3, 3, 3)
    critterTexture.add('square4', 0, 16, 3, 4, 4)
    critterTexture.add('square5', 0, 0, 6, 5, 5)
    critterTexture.add('square6', 0, 6, 6, 6, 6)
    this.critterFx = this.add.blitter(0, 0, critterTextureKey).setDepth(ISO_FX_DEPTH).setVisible(false)
    this.critterGlow = this.add.blitter(0, 0, critterTextureKey).setDepth(ISO_GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD).setVisible(false)
    for (let i = 0; i < 32; i++) {
      this.critterBobs.push(this.critterFx.create(0, 0, 'pixel', false))
      this.critterGlowBobs.push(this.critterGlow.create(0, 0, 'pixel', false))
    }
    this.particleFx = this.add.blitter(0, 0, critterTextureKey).setDepth(ISO_FX_DEPTH).setVisible(false)
    this.particleGlow = this.add.blitter(0, 0, critterTextureKey).setDepth(ISO_GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD).setVisible(false)
    for (let i = 0; i < 80; i++) {
      this.particleBobs.push(this.particleFx.create(0, 0, 'pixel', false))
      this.particleGlowBobs.push(this.particleGlow.create(0, 0, 'pixel', false))
    }
    const capsuleKey = paint(this, 'maglev-capsule', 14, 7, 7, 3, (r) => {
      r(0x3a3050, 1, 1, 12, 5)
      r(0x584a78, 2, 0, 10, 7, .9)
      r(0x76d8e0, 3, 2, 6, 2)
      r(0xb9a6ff, 10, 2, 2, 2)
      r(0xff8fb0, 0, 2, 1, 3)
      r(0x241f30, 2, 5, 10, 1, .8)
    }, { outline: false })
    this.capsule = this.add.image(0, 0, capsuleKey).setVisible(false)
    this.capsuleGlow = this.add.image(0, 0, capsuleKey).setBlendMode(Phaser.BlendModes.ADD).setAlpha(.5).setVisible(false)

    this.stormFx = this.add.blitter(0, 0, weatherTextureKey).setDepth(ISO_FX_DEPTH).setVisible(false)
    this.stormGlow = this.add.blitter(0, 0, weatherTextureKey).setDepth(ISO_GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD).setVisible(false)
    for (let i = 0; i < 55; i++) {
      const cyan = i % 3 === 0
      const bob = this.stormFx.create(0, 0, cyan && i % 9 === 0 ? 'triple' : 'single')
      bob.tint = cyan ? 0x86f4ff : i % 3 === 1 ? 0xffc069 : 0xe98659
      bob.alpha = .34 + .24 * hash(i, 4, 334)
      this.stormBits.push(bob)
    }
    for (let i = 0; i < 19; i++) {
      const bob = this.stormGlow.create(0, 0, 'double')
      bob.tint = 0x86f4ff
      bob.alpha = .18
      this.stormGlowBits.push(bob)
    }
    const auroraColors = [0x64ffc8, 0x9d8cff, 0x6fd7ff]
    for (let band = 0; band < auroraColors.length; band++) {
      const key = paint(this, `aurora-${band}`, 256, 44, 0, 0, (r) => {
        for (let x = 0; x < 256; x++) {
          const wave = Math.sin(x / 256 * Math.PI * 2 + band) * 8 + Math.sin(x / 256 * Math.PI * 4) * 3
          const y = Math.round(12 + wave)
          const height = 16 - band * 3
          r(auroraColors[band], x, y, 1, height, .5)
          r(auroraColors[band], x, y + height, 1, 12, .25)
        }
      }, { outline: false })
      this.auroras.push(this.add.tileSprite(0, 0, 1, 44, key)
        .setOrigin(0).setDepth(ISO_GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD).setVisible(false))
    }
    const ellipseTexture = (key: string, width: number, height: number) => paint(this, key, width, height, 0, 0, (r) => {
      const cx = (width - 1) / 2
      const cy = (height - 1) / 2
      const rx = width / 2 - 1
      const ry = height / 2 - 1
      for (let step = 0; step < 360; step++) {
        const angle = step / 180 * Math.PI
        r(0xffffff, Math.round(cx + Math.cos(angle) * rx), Math.round(cy + Math.sin(angle) * ry), 1, 1, .82)
      }
    }, { outline: false })
    const smallRing = ellipseTexture('pixel-ring-small', 20, 10)
    const largeRing = ellipseTexture('pixel-ring-large', 64, 32)
    for (let i = 0; i < 8; i++) {
      this.rippleRings.push(this.add.image(0, 0, smallRing).setOrigin(.5).setDepth(ISO_FX_DEPTH).setVisible(false))
    }
    this.relayRing = this.add.image(0, 0, largeRing).setOrigin(.5).setDepth(ISO_GLOW_DEPTH).setBlendMode(Phaser.BlendModes.ADD).setVisible(false)
    this.targetRingBack = this.add.image(0, 0, smallRing).setOrigin(.5).setDepth(ISO_MARKER_DEPTH).setVisible(false)
    this.targetRingFront = this.add.image(0, 0, smallRing).setOrigin(.5).setDepth(ISO_MARKER_DEPTH).setVisible(false)
    this.storyRing = this.add.image(0, 0, smallRing).setOrigin(.5).setDepth(ISO_MARKER_DEPTH).setVisible(false)
    for (const kind of badgeKinds) {
      paint(this, `objective-${kind}`, 18, 16, 9, 11, r => drawObjectiveBadge(r, kind), { outline: false })
    }
    const dial = paint(this, 'objective-dial', 16, 16, 8, 8, drawBearingDial, { outline: false })
    this.objectiveBadge = this.add.image(0, 0, dial).setDepth(ISO_MARKER_DEPTH).setVisible(false)
    this.marker = this.add.graphics().setDepth(ISO_MARKER_DEPTH)
    this.doors = this.add.graphics().setDepth(-3)
    const outside = this.children.getChildren().slice()
    this.exterior = this.add.layer()
    this.exterior.add(outside)
    this.animatedFx = {}
    this.createPixelEffects()
    this.lighting = new Lighting(this, this.exterior)
    this.cameras.main.setBounds(0, 0, ISO_WIDTH, ISO_HEIGHT)
    this.cameras.main.setRoundPixels(true)
    this.resizeCamera()
    this.scale.on(Phaser.Scale.Events.RESIZE, this.resizeCamera, this)
    this.rebindInput()
    this.refresh()

    // The first refresh creates the site and Ark textures. Later bakes replace
    // their pixels, not their bounds. Phaser Layers don't cull these quads.
    for (const baked of this.expeditionBaked) groundRotated.add(baked)
    if (this.arkBaked) this.exterior.add(this.arkBaked)
    groundRotated.add(this.doors)
    this.exterior.add(groundIso)
    const cullArt = createSceneryCuller(fixedArt, 2)
    const worldBounds = { left: 0, top: 0, right: WIDTH * TILE, bottom: HEIGHT * TILE }
    // worldView is current only after Scene.update. Shake translates the
    // camera matrix outside those bounds; keep all backdrops for its duration.
    const beforeDraw = () => {
      if (this.room) return
      cull(camera.worldView)
      cullArt(camera.shakeEffect.isRunning ? worldBounds : isoViewToWorldBounds(camera.worldView))
    }
    camera.on(Phaser.Cameras.Scene2D.Events.PRE_RENDER, beforeDraw)
    // The camera event is too late to hide a whole layer: Phaser already
    // selected its visible children. Decide before that list is built.
    if (!this.started) this.events.on(Phaser.Scenes.Events.PRE_RENDER, this.syncTitleCover, this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PRE_RENDER, this.syncTitleCover, this)
      camera.off(Phaser.Cameras.Scene2D.Events.PRE_RENDER, beforeDraw)
      this.scale.off(Phaser.Scale.Events.RESIZE, this.resizeCamera, this)
    })
  }

  private syncTitleCover() {
    const visible = !this.ui.coversWorld
    if (this.exterior.visible !== visible) this.exterior.setVisible(visible)
    // Don't defer the layer's pending depth sort to the first playable frame.
    if (!visible) this.exterior.depthSort()
  }

  rebindInput() {
    const keyboard = this.input.keyboard!
    for (const key of new Set(Object.values(this.keys))) {
      key.removeAllListeners()
      keyboard.removeKey(key, true, false)
    }
    this.keys = keyboard.addKeys(gameKeys()) as Record<GameKey, Phaser.Input.Keyboard.Key>
    const bindField = (action: 'jump' | 'action' | 'food' | 'meal', use: (event: KeyboardEvent) => void) => {
      this.keys[action].on('down', (_key: Phaser.Input.Keyboard.Key, event: KeyboardEvent) => {
        // Phaser can replay an earlier keydown when another key arrives
        // before the next frame. Count distinct presses, not queue scans.
        if (this.handledFieldKeys.has(event)) return
        this.handledFieldKeys.add(event)
        // Phaser dispatches the binding before the HUD sees the same confirm.
        if (this.ui.ownsConfirm(event)) return
        if (action !== 'action' && action !== 'jump') this.ui.cancelPointer(action)
        use(event)
      })
    }
    bindField('jump', () => this.jump())
    bindField('action', event => this.perform(undefined, event))
    bindField('food', () => this.eat())
    bindField('meal', () => this.shareMeal())
  }

  private jump() {
    if (!this.activePlay || playerInputBlocked(this.panelOpen, this.photoMode) || this.transitioning) return
    requestJump(this.jumpState)
  }

  packKeyDown(key: 'food' | 'meal') {
    return this.keys[key].isDown
  }

  private createPixelEffects() {
    for (const effect of PIXEL_EFFECTS) {
      if (this.animatedFx[effect.id]) continue
      const key = `fx-${effect.id}`
      // The first offline reload can have the shell but no runtime-cached
      // atlases. Phaser cannot play an animation without a first frame.
      if (!this.textures.exists(key)) continue
      if (!this.anims.exists(key)) {
        const frames = this.anims.generateFrameNames(key, { prefix: `${effect.id} `, start: 0, end: effect.frames - 1 })
        if (frames.length !== effect.frames) continue
        this.anims.create({ key, frames, frameRate: 12, repeat: -1 })
      }
      const sprite = this.add.sprite(0, 0, key)
        .setOrigin(.5, effect.pivotY)
        .setScale(.2)
        .play(key)
      this.animatedFx[effect.id] = sprite
      this.exterior.add(sprite)
    }

    const camp = toIso(world(CAMP).x + 6, world(CAMP).y + 4)
    this.animatedFx.campfire?.setPosition(camp.x, camp.y).setScale(.18)
    this.animatedFx['energy-core']?.setScale(.19)
    this.animatedFx.hologram?.setScale(.22)
    this.animatedFx['plasma-ball']?.setScale(.19)
    this.syncPixelEffects()
  }

  private syncPixelEffects() {
    const refineryW = world(STRUCTURES.refinery)
    const relayW = world(STRUCTURES.relay)
    const observatoryW = world(STRUCTURES.observatory)
    const refinery = toIso(refineryW.x + 2, refineryW.y - 2)
    const relay = toIso(relayW.x, relayW.y - 8)
    const observatory = toIso(observatoryW.x - 2, observatoryW.y - 12)
    this.animatedFx['energy-core']
      ?.setPosition(refinery.x, refinery.y)
      .setVisible(Boolean(structureTier(this.s, 'refinery')))
    this.animatedFx.hologram
      ?.setPosition(relay.x, relay.y)
      .setVisible(Boolean(structureTier(this.s, 'relay')))
    this.animatedFx['plasma-ball']
      ?.setPosition(observatory.x, observatory.y)
      .setVisible(Boolean(structureTier(this.s, 'observatory')))
    const campW = world(CAMP)
    if (this.animatedFx.campfire) syncDepth(this.animatedFx.campfire, isoDepth(campW.x + 6, campW.y + 4) + 2)
    if (this.animatedFx['energy-core']) syncDepth(this.animatedFx['energy-core'], isoDepth(refineryW.x + 2, refineryW.y - 2) + 2)
    if (this.animatedFx.hologram) syncDepth(this.animatedFx.hologram, isoDepth(relayW.x, relayW.y - 8) + 2)
    if (this.animatedFx['plasma-ball']) syncDepth(this.animatedFx['plasma-ball'], isoDepth(observatoryW.x - 2, observatoryW.y - 12) + 2)
  }

  private resizeCamera() {
    const { width, height } = this.scale.gameSize
    if (!width || !height) return
    this.layout = hudLayout(width, height, Math.max(1, window.devicePixelRatio || 1))
    const camera = this.cameras.main
    camera.setSize(width, height)
    if (this.room) {
      const { scale } = this.layout
      const availableHeight = height - 246 * scale
      const fit = Math.min((width - 544 * scale) / ROOM_SIZE.width, availableHeight / ROOM_SIZE.height)
      // Snap to integer device-pixel zoom when the room still fits, so nearest-neighbour
      // texels land on whole pixels instead of shimmering at fractional scales.
      const snapped = Math.floor(fit)
      const zoom = snapped >= 1 ? snapped : fit
      camera.removeBounds().setZoom(zoom).setBackgroundColor(0x211a29)
      camera.centerOn(ROOM_SIZE.width / 2, ROOM_SIZE.height / 2 + (height / 2 - 72 * scale - availableHeight / 2) / zoom)
      this.introUntil = 0
    } else {
      camera.setBounds(0, 0, ISO_WIDTH, ISO_HEIGHT).setBackgroundColor(0x282130)
      // Game units are device pixels: an integer zoom maps every art texel to a whole
      // number of physical pixels, keeping the pixel art perfectly crisp at any resolution.
      camera.setZoom(Math.max(1, Math.round(Math.max(height / 320, width / 680))))
      const p = toIso(this.s.x, this.s.y)
      camera.centerOn(p.x, p.y)
      if (!this.photoMode) this.lighting.resize(camera)
      if (this.introUntil) this.introZoom = camera.zoom
    }
    // A rotation or adaptive resolution change replaces the underlying view.
    // Reapply relative photo controls, not the old viewport's absolute zoom.
    if (this.photoMode) this.anchorPhotoFrame()
  }

  private finishIntroZoom() {
    if (!this.introUntil) return
    this.cameras.main.setZoom(this.introZoom)
    this.introUntil = 0
  }

  startPlay(s: State, cinematic = false) {
    this.ui.cancelPointer()
    this.cancelRoomFade?.()
    this.finishIntroZoom()
    this.transitioning = false
    this.s = s
    this.events.off(Phaser.Scenes.Events.PRE_RENDER, this.syncTitleCover, this)
    this.started = true
    this.activePlay = true
    this.lastXp = s.xp
    this.lastLevel = 1 + Math.floor(s.xp / 100)
    this.input.keyboard!.resetKeys()
    this.direction = 'down'
    this.setActorTexture(this.player, 'warden-down-0')
    this.exterior.setVisible(true)
    if (this.room) {
      this.clearRoom()
      this.resizeCamera()
    } else {
      const p = toIso(s.x, s.y)
      this.cameras.main.centerOn(p.x, p.y)
    }
    if (cinematic && !this.room && !this.motionReduced()) {
      const camp = world(CAMP)
      const p = toIso((s.x + camp.x * 2) / 3, (s.y + camp.y * 2) / 3)
      this.cameras.main.centerOn(p.x, p.y - 30)
      this.cameras.main.fadeIn(750, 25, 17, 32)
      this.introUntil = this.time.now + 1500
      this.introZoom = this.cameras.main.zoom
    }
    this.refresh()
    this.saveProgress()
  }

  saveProgress() {
    if (this.started) save(this.s)
  }

  get acceptsMovement() {
    return this.activePlay && !playerInputBlocked(this.panelOpen, this.photoMode) && !this.transitioning
  }

  perform(expectedKey?: string, confirmation?: KeyboardEvent) {
    if (!this.acceptsMovement || this.actionFrame === this.game.loop.frame) return
    // A focused prompt can use the Interact key itself to confirm. Never
    // accept a tap or an unrelated key while that binding is held.
    if (expectedKey && this.keys.action.isDown && (!confirmation || confirmation !== this.keys.action.originalEvent)) return
    this.ui.cancelPointer()
    this.syncTarget()
    const command = fieldAction(this.s, this.room, this.target)
    if (expectedKey && command?.key !== expectedKey) return
    if (!command) return this.audio.play('denied')
    if (confirmation?.repeat && (this.room?.id === 'watchroom' || (command.kind === 'enter' && command.id === 'watchroom')
      || (command.kind === 'outside' && command.target.type === 'shore-survey'))) return
    this.actionFrame = this.game.loop.frame
    if (command.kind === 'exit') return this.changeRoom()
    if (command.kind === 'enter') return this.changeRoom(command.id)
    if (command.kind === 'watch') {
      if (this.room?.id !== 'watchroom') return
      if (command.next?.step === 'inside' && this.room.watch?.step !== 'inside') this.room.art.admitCourier(this)
      this.room.watch = command.next
      if (command.wait !== undefined) {
        this.s.time = command.wait
        this.saveProgress()
      }
      this.audio.play('talk')
      this.ui.message(command.line, 'Keep the Door')
      this.updateHud()
      return
    }
    if (command.kind === 'supper') {
      if (!this.room) return
      this.room.supper = command.next
      this.direction = 'up'
      this.audio.play('talk')
      this.ui.message(command.line, INTERIORS.galley.name)
      this.updateHud()
      return
    }
    if (command.kind === 'station') {
      this.ui.message(interact(this.s, command.action, cue => this.audio.play(cue)), INTERIORS[command.id].name)
      if (this.room && command.action.type === 'galley' && command.action.id === 'bell' && this.s.caravan.requests.tobin === 'done') {
        this.room.art.ringForSupper(this)
        this.room.supper = 'join'
      }
      this.refresh()
      this.saveProgress()
      return
    }
    const { target } = command
    const before = chapter(this.s)
    const stepBefore = this.s.story
    const wasEpilogue = this.s.story === 'epilogue'
    const text = interact(this.s, target, cue => this.feedback(cue, world(target)))
    if (this.s.story !== stepBefore) this.time.delayedCall(210, () => this.audio.play('objective'))
    const awakened = !wasEpilogue && this.s.story === 'epilogue'
    if (chapter(this.s) !== before || awakened) {
      if (awakened && !this.motionReduced()) this.cameras.main.flash(380, 255, 222, 164)
      this.activePlay = false
      this.audio.maskMusic('finale', true)
      this.ui.ending(before, confirmation, target.type === 'activate' && target.via === 'wardDesk' ? text : undefined)
    } else if (target.type === 'crew') {
      this.ui.message(text, CREW[target.id].name, target.id)
    } else if (target.type === 'settler') {
      this.ui.message(text, CARAVAN_SETTLERS[target.id].name)
    } else if (target.type === 'sled') {
      const p = toIso(this.s.x, this.s.y)
      this.cameras.main.centerOn(p.x, p.y)
      this.ui.message(text, 'Tell Them We Rowed')
    } else if (target.type === 'shore-survey') {
      this.ui.message(text, 'An Honest Marker · Renn Marr')
    } else if (target.type === 'night-line') {
      this.ui.message(text, 'The Night Line')
    } else if (target.type === 'site-log' || target.type === 'site-cache' || target.type === 'site-care') {
      this.ui.message(text, SITES[target.id].name)
    } else {
      const source = target.type === 'archive' ? ARCHIVES[target.id].name : target.type === 'ark' ? 'Ark shore link' : target.type === 'decorate' ? DECORATIONS[target.id].name : undefined
      this.ui.message(text, source)
    }
    this.refresh()
    this.saveProgress()
  }

  resume() {
    this.activePlay = true
    this.input.keyboard!.resetKeys()
    this.audio.maskMusic('finale', false)
    if (this.s.story === 'epilogue') {
      this.ui.message('The Ark’s lights stay on. Neonstead is yours to grow. Mira: “Three knocks from Tidemark. I left you a page in the journal.”', 'Epilogue')
    }
    this.refresh()
  }

  eat() {
    if (!this.activePlay || playerInputBlocked(this.panelOpen, this.photoMode) || this.transitioning) return
    const energy = this.s.energy
    this.ui.message(eatCrop(this.s))
    this.feedback(this.s.energy > energy ? 'eat' : 'denied')
    this.refresh()
    this.saveProgress()
  }

  shareMeal() {
    if (!this.activePlay || playerInputBlocked(this.panelOpen, this.photoMode) || this.transitioning) return
    const roots = this.s.inventory.emberRoot
    this.ui.message(interact(this.s, { type: 'meal' }))
    this.feedback(this.s.inventory.emberRoot < roots ? 'rest' : 'denied')
    this.refresh()
    this.saveProgress()
  }

  travel(zone?: Zone) {
    if (!this.activePlay || playerInputBlocked(this.panelOpen, this.photoMode) || this.transitioning) return
    if (this.room) {
      this.ui.message('Step outside before using the road beacon.', 'Road beacon')
      this.audio.play('denied')
      return
    }
    this.ui.message(interact(this.s, { type: 'travel', zone }, cue => this.feedback(cue)), 'Road beacon')
    this.refresh()
    this.saveProgress()
  }

  train() {
    if (!this.activePlay || !spendSkill(this.s)) return
    this.ui.message('Endurance trained. +2 maximum energy.')
    this.feedback('train')
    this.refresh()
    this.saveProgress()
  }

  trainCompanion(crew: CrewId, skill: SkillId) {
    if (!this.activePlay || !trainCrew(this.s, crew, skill)) return
    this.ui.message(crewTrainingText(crew, skill), 'Crew training', crew)
    this.feedback('train')
    this.refresh()
    this.saveProgress()
  }

  panel(open: boolean) {
    this.ui.cancelPointer()
    this.panelOpen = open
    this.input.keyboard!.resetKeys()
  }

  photo(open: boolean) {
    if (this.photoMode === open) return
    this.ui.cancelPointer()
    this.photoMode = open
    const camera = this.cameras.main
    if (open) {
      this.photoZoom = 1
      this.photoPan = { x: 0, y: 0 }
      this.finishIntroZoom()
      this.anchorPhotoFrame()
    } else if (this.photoCamera) {
      camera.setZoom(this.photoCamera.zoom)
      camera.centerOn(this.photoCamera.centerX, this.photoCamera.centerY)
      this.photoCamera = undefined
      this.photoViewPending = !this.room
    }
    this.target = undefined
    this.moving = false
    this.input.keyboard!.resetKeys()
  }

  photoFrame(action: PhotoZoomAction) {
    if (!this.photoMode) return
    this.photoZoom = nextPhotoZoom(this.photoZoom, action)
    if (action === 'reset') this.photoPan = { x: 0, y: 0 }
    this.applyPhotoFrame()
  }

  photoPanFrame(action: PhotoPanAction) {
    if (!this.photoMode) return
    this.photoPan = nextPhotoPan(this.photoPan, action)
    this.applyPhotoFrame()
  }

  private anchorPhotoFrame() {
    const { zoom, midPoint } = this.cameras.main
    this.photoCamera = { zoom, centerX: midPoint.x, centerY: midPoint.y }
    this.applyPhotoFrame()
  }

  private applyPhotoFrame() {
    const camera = this.cameras.main
    const base = this.photoCamera
    camera.setZoom((base?.zoom ?? camera.zoom) * this.photoZoom)
    if (base) camera.centerOn(base.centerX + this.photoPan.x, base.centerY + this.photoPan.y)
    this.photoViewPending = !this.room
  }

  private refresh() {
    this.dynamicLightMinute = -1
    this.syncPlayerPosition()
    this.syncPixelEffects()
    this.objects.sync(this.s)
    this.syncCaravan()
    drawFieldRecords(this.records, this.s)
    this.bakeExpeditionArt()
    drawArk(this.ark, this.s)
    this.bakeArk()
    this.drawDoors()
    this.room?.art.sync(this.s.nursery, this.s.nurseryPaired, this.s.caravan.requests.tobin === 'done')
    this.syncTarget()
    this.updateHud()
  }

  private syncCaravan() {
    const visible = caravanArrived(this.s)
    for (const id of caravanOrder) {
      this.settlers[id].setVisible(visible)
      this.settlerShadows[id]?.setVisible(visible)
    }
  }

  private trackProgress() {
    if (!this.s.energy && !this.exhaustedNotified) {
      this.exhaustedNotified = true
      this.audio.play('denied')
      this.spawnFloater('EXHAUSTED · rest at camp', '#e8a05f')
    } else if (this.s.energy) this.exhaustedNotified = false
    const gained = this.s.xp - this.lastXp
    if (gained > 0) {
      this.lastXp = this.s.xp
      this.spawnFloater(`+${gained} XP`, '#d7b3eb')
    } else if (gained < 0) this.lastXp = this.s.xp
    const level = 1 + Math.floor(this.s.xp / 100)
    if (level > this.lastLevel) {
      this.lastLevel = level
      this.audio.play('levelup')
      if (!this.motionReduced()) this.cameras.main.flash(220, 215, 179, 235)
      this.spawnFloater('LEVEL ' + level + '!', '#ffc890', true)
    }
  }

  private spawnFloater(value: string, color: string, big = false) {
    if (this.room) return
    const text = this.add.text(toIso(this.s.x, this.s.y).x, toIso(this.s.x, this.s.y).y - 18, value, {
      fontFamily: 'monospace', fontSize: big ? '26px' : '18px', color,
      stroke: '#1d1826', strokeThickness: 4,
    }).setOrigin(.5, 1).setDepth(ISO_FLOATER_DEPTH).setScale(.5)
    this.floaters.push({ text, born: this.time.now })
    if (this.floaters.length > 6) {
      const old = this.floaters.shift()!
      old.text.destroy()
    }
  }

  private updateFloaters(time: number) {
    let write = 0
    for (const f of this.floaters) {
      const life = (time - f.born) / 1200
      if (life >= 1) {
        f.text.destroy()
        continue
      }
      f.text.setPosition(f.text.x, f.text.y - .35).setAlpha(1 - life * life)
      this.floaters[write++] = f
    }
    this.floaters.length = write
  }

  private updateHud() {
    const prompt = this.acceptsMovement ? fieldAction(this.s, this.room, this.target) : undefined
    this.ui.updateHud(this.s, this.room && INTERIORS[this.room.id].name, prompt)
  }

  private syncTarget(time?: number) {
    // Interaction targets only need pixel-scale responsiveness. Rescanning the
    // full target list every frame allocates dozens of temporary objects; coarse
    // 4px/150ms keys keep prompts responsive without the garbage churn.
    if (time !== undefined) {
      const key = [
        Math.round(this.s.x / 4), Math.round(this.s.y / 4),
        this.activePlay, this.transitioning, this.photoMode, this.room?.id ?? '', nearbyInterior(this.s) ?? '',
      ].join('|')
      if (key === this.targetScanKey && time - this.targetScanAt < 150) return
      this.targetScanKey = key
      this.targetScanAt = time
    } else this.targetScanKey = ''
    this.target = undefined
    if (!this.activePlay || this.transitioning || this.photoMode || this.room || nearbyInterior(this.s)) return
    this.target = currentTarget(this.s)
  }

  private feedback(cue: Cue, point: Point = this.s) {
    this.audio.play(cue)
    const color = sparkColors[cue]
    if (!color || this.room || this.motionReduced()) return
    const build = cue === 'build'
    if (build) this.cameras.main.shake(125, .003)
    if (cue === 'recruit') this.cameras.main.flash(200, 255, 201, 145)
    if (cue === 'signal') this.cameras.main.flash(300, 255, 221, 165)
    for (let i = 0; i < (build ? 19 : 9); i++) {
      this.sparks.push({
        ...point, color, birth: this.time.now, life: 340 + Math.random() * 360,
        vx: (Math.random() - .5) * (build ? 80 : 55), vy: -25 - Math.random() * 42,
      })
    }
  }

  private motionReduced() {
    this.reducedMotionMedia ??= window.matchMedia('(prefers-reduced-motion: reduce)')
    return reducedMotionActive(loadSettings().motion, this.reducedMotionMedia)
  }

  private syncPlayerPosition() {
    const { x, y } = this.room?.point ?? this.s
    const rx = Math.round(x)
    const ry = Math.round(y) + 4
    const player = this.room?.player ?? this.player
    const shadow = this.room?.shadow ?? this.playerShadow
    const z = Math.round(this.jumpState.z)
    // Indoors uses the canonical noon sun (dx 0, dy .5); outdoors follows game time.
    const air = airborneShadow(this.room ? 750 : this.s.time, this.jumpState.z)
    if (this.room) {
      const sortY = shadowSortKey(ry, z)
      shadow.setPosition(rx + air.dx, ry + air.dy).setScale(air.scaleX, air.scaleY).setAlpha(air.alpha)
      syncDepth(shadow, sortY - .5)
      player.setPosition(rx, ry - z).setScale(ACTOR_SCALE * this.jumpState.squashX, ACTOR_SCALE * this.jumpState.squashY)
      syncDepth(player, sortY)
      return
    }
    const isoGround = toIso(rx, ry, 0)
    const isoAir = toIso(rx, ry, z)
    const sortD = isoDepth(rx, ry, z)
    shadow.setPosition(isoGround.x + air.dx, isoGround.y + air.dy).setScale(air.scaleX, air.scaleY).setAlpha(air.alpha)
    syncDepth(shadow, sortD - .5)
    player.setPosition(isoAir.x, isoAir.y).setScale(ACTOR_SCALE * 1.15 * this.jumpState.squashX, ACTOR_SCALE * 1.15 * this.jumpState.squashY)
    syncDepth(player, sortD)
  }

  private walk(dx: number, dy: number) {
    if (this.room) {
      const { id, point } = this.room
      if (canOccupyInterior(id, point.x + dx, point.y)) point.x += dx
      if (canOccupyInterior(id, point.x, point.y + dy)) point.y += dy
      if (leavingInterior(point)) this.changeRoom()
      return
    }
    const before = { x: this.s.x, y: this.s.y }
    if (canOccupy(this.s, this.s.x + dx, this.s.y)) this.s.x += dx
    if (canOccupy(this.s, this.s.x, this.s.y + dy)) this.s.y += dy
    const entrance = enteringInterior(this.s, before)
    if (entrance) {
      Object.assign(this.s, before)
      this.changeRoom(entrance)
    }
  }

  private bakeExpeditionArt() {
    // Keep an empty slot for unseen sites: two saves can have the same statuses at different IDs.
    const key = siteIds.map(id => this.s.sites[id] ?? '').join(',')
    if (this.expeditionBaked.length && this.expeditionBakeKey === key) return
    this.expeditionBakeKey = key
    if (!this.expeditionBaked.length) {
      for (const id of siteIds) {
        const anchor = world(SITES[id])
        const baked = this.add.renderTexture(anchor.x - 100, anchor.y - 70, 200, 170).setOrigin(0).setDepth(-4)
        this.exterior.add(baked)
        this.expeditionBaked.push(baked)
      }
      this.expedition.setVisible(false)
      this.records.setVisible(false)
    }
    for (const [i, id] of siteIds.entries()) {
      const anchor = world(SITES[id])
      const baked = this.expeditionBaked[i]
      baked.clear()
      baked.draw(this.expedition, 100 - anchor.x, 70 - anchor.y)
      baked.draw(this.records, 100 - anchor.x, 70 - anchor.y)
    }
  }

  private bakeArk() {
    const center = world(ARK)
    const bounds = { x: center.x - 112, y: center.y - 104, w: 224, h: 150 }
    let baked = this.arkBaked
    if (!baked) {
      const isoArk = toIso(center.x, center.y)
      baked = this.add.renderTexture(isoArk.x - 112, isoArk.y - 104, bounds.w, bounds.h)
        .setOrigin(0)
        .setDepth(isoDepth(center.x, center.y) + 6)
      this.exterior.add(baked)
      this.arkBaked = baked
      this.ark.setVisible(false)
    }
    baked.clear()
    baked.draw(this.ark, -bounds.x, -bounds.y)
  }

  private drawDoors() {
    const g = this.doors.clear()
    // These are live fixtures. The separate hidden records canvas only reaches
    // the world through old cache-keyed site bakes, not survey state changes.
    drawShoreSurvey((color, x, y, w, h, alpha = 1) => g.fillStyle(color, alpha).fillRect(x, y, w, h), this.s)
    for (const id of interiorIds) {
      if (!interiorOpen(this.s, id)) continue
      const { x, y } = exteriorDoor(id)
      const color = INTERIORS[id].palette.accent
      // Contact AO then canonical directional cast shadow, both before the fixture silhouette.
      g.fillStyle(AO_COLOR, .26).fillRect(x - 8, y + 2, 17, 3)
      g.fillStyle(AO_COLOR, .18).fillRect(x - 7 + BAKE_SUN.dx, y + 3 + BAKE_SUN.dy, 15, 2)
      if (id === 'galley') {
        g.fillStyle(0x753e43).fillRect(x - 10, y + 1, 21, 12)
        for (const offset of [-9, 8]) g.fillStyle(color).fillRect(x + offset, y + 1, 2, 12)
        g.fillStyle(color).fillRect(x - 2, y + 5, 5, 4).fillRect(x - 4, y + 9, 9, 1).fillRect(x, y + 10, 1, 2)
      }
      g.fillStyle(0x2b1d31, .78).fillRect(x - 7, y - 1, 15, 4)
      g.fillStyle(color).fillRect(x - 5, y, 11, 1)
      g.fillStyle(0xffdfab).fillRect(x - 1, y, 3, 1).fillRect(x, y + 4, 1, 1)
    }
    if (!sledsOpen(this.s)) return
    // A hanging lamp and a slanting oar distinguish the two runners without color.
    const lamp = world(SLEDS.fleetanchorage), oar = world(SLEDS.longboat)
    for (const { x, y } of [lamp, oar]) {
      g.fillStyle(AO_COLOR, .26).fillRect(x - 11 + BAKE_SUN.dx, y + 4 + BAKE_SUN.dy, 23, 3)
      g.fillStyle(0x392b3a).fillRect(x - 10, y - 3, 21, 7)
      g.fillStyle(0xbc7554).fillRect(x - 9, y - 2, 19, 3)
      g.fillStyle(0xf2bc76).fillRect(x - 9, y + 2, 19, 1)
    }
    g.fillStyle(0x412d3c).fillRect(lamp.x - 7, lamp.y - 17, 3, 15).fillRect(lamp.x - 6, lamp.y - 17, 12, 3)
    g.fillStyle(0x412d3c).fillRect(lamp.x - 1, lamp.y - 14, 8, 10)
    g.fillStyle(0xffbf5f).fillRect(lamp.x, lamp.y - 12, 6, 6)
    g.fillStyle(0xfff0b2).fillRect(lamp.x + 2, lamp.y - 11, 2, 4)
    for (let i = 0; i < 13; i++) {
      g.fillStyle(0x373041).fillRect(oar.x - 7 + i, oar.y - 3 - i, 4, 3)
      g.fillStyle(0xc9f0e2).fillRect(oar.x - 6 + i, oar.y - 3 - i, 2, 2)
    }
    g.fillStyle(0x373041).fillRect(oar.x + 2, oar.y - 19, 8, 8)
    g.fillStyle(0x79d4c6).fillRect(oar.x + 3, oar.y - 18, 6, 6)
    g.fillStyle(0xd3fff0).fillRect(oar.x + 6, oar.y - 18, 3, 3)
  }

  private clearRoom() {
    this.room?.art.destroy()
    this.room?.shadow.destroy()
    this.room?.player.destroy()
    this.room = undefined
  }

  private changeRoom(id?: InteriorId) {
    this.ui.cancelPointer()
    this.transitioning = true
    this.syncTarget()
    this.moving = false
    resetJumpState(this.jumpState)
    const camera = this.cameras.main
    const swap = () => {
      if (id) {
        const art = new InteriorArt(this, id)
        const shadow = this.add.ellipse(0, 0, 12, 5, 0x140e1e, .36)
        const player = this.add.image(0, 0, 'warden-up-0').setOrigin(.5, 1).setScale(ACTOR_SCALE)
        this.room = { id, point: { ...ROOM_SPAWN }, art, shadow, player }
      } else this.clearRoom()
      this.playerShadow.setVisible(!this.room)
      this.player.setVisible(!this.room)
      this.direction = id ? 'up' : 'down'
      this.input.keyboard!.resetKeys()
      this.exterior.setVisible(!this.room)
      this.resizeCamera()
      this.refresh()
      this.saveProgress()
    }
    const finish = () => {
      this.cancelRoomFade = undefined
      this.transitioning = false
      this.syncTarget()
      this.updateHud()
    }
    if (this.motionReduced()) {
      swap()
      finish()
    } else {
      const { FADE_OUT_COMPLETE, FADE_IN_COMPLETE } = Phaser.Cameras.Scene2D.Events
      const fadeIn = () => {
        swap()
        camera.once(FADE_IN_COMPLETE, finish)
        camera.fadeIn(200, 25, 17, 32)
      }
      this.cancelRoomFade = () => {
        camera.off(FADE_OUT_COMPLETE, fadeIn)
        camera.off(FADE_IN_COMPLETE, finish)
        camera.fadeEffect.reset()
        this.cancelRoomFade = undefined
      }
      camera.once(FADE_OUT_COMPLETE, fadeIn)
      camera.fadeOut(155, 25, 17, 32)
    }
  }

  update(time: number, delta: number) {
    const dt = Math.min(delta, 50) / 1000
    if (worldSimulationActive(this.activePlay, this.panelOpen, this.transitioning)) {
      const inputBlocked = playerInputBlocked(this.panelOpen, this.photoMode)
      const held = (low: GameKey, high: GameKey) =>
        Number(this.keys[low].isDown || this.keys[high].isDown)
      const keyX = held('right', 'arrowRight') - held('left', 'arrowLeft')
      const keyY = held('down', 'arrowDown') - held('up', 'arrowUp')
      const drag = this.ui.walkDirection
      // End an active drag on keyboard takeover. Releasing the key must not
      // restart old movement, and a pending button isn't a drag.
      if ((keyX || keyY) && (drag.x || drag.y)) this.ui.cancelPointer()
      const x = keyX || keyY ? keyX : drag.x
      const y = keyX || keyY ? keyY : drag.y
      let moving = false
      if (!inputBlocked && (x || y)) {
        this.direction = x ? x > 0 ? 'right' : 'left' : y > 0 ? 'down' : 'up'
        const len = Math.hypot(x, y)
        this.leadX = x / len * 15
        this.leadY = y / len * 11
        const speed = dt * SPEED / len
        const point = this.room?.point ?? this.s
        const { x: beforeX, y: beforeY } = point
        if (this.room) {
          this.walk(x * speed, y * speed)
        } else {
          const wv = isoInputToWorld(x, y)
          this.walk(wv.x * dt * SPEED, wv.y * dt * SPEED)
        }
        moving = !this.transitioning && (beforeX !== point.x || beforeY !== point.y)
        if (moving) {
          this.syncPlayerPosition()
          const text = !this.room && discover(this.s)
          if (text) {
            this.dynamicLightMinute = -1
            this.ui.message(text, 'New region')
            this.feedback('discover')
          }
        }
      }
      const jumpResult = stepJump(this.jumpState, dt, this.motionReduced())
      if (jumpResult.jumped) {
        this.audio.play('stepHigh')
        if (!this.room && !isWaterPixel(this.s.x, this.s.y + 6)) {
          this.puffs.push({ x: this.s.x - 2, y: this.s.y + 4, born: time })
          this.puffs.push({ x: this.s.x + 2, y: this.s.y + 4, born: time })
        }
      } else if (jumpResult.landed) {
        this.audio.play('stepLow')
        if (!this.room && !isWaterPixel(this.s.x, this.s.y + 6)) {
          this.puffs.push({ x: this.s.x - 4, y: this.s.y + 4, born: time })
          this.puffs.push({ x: this.s.x + 4, y: this.s.y + 4, born: time })
          this.puffs.push({ x: this.s.x - 2, y: this.s.y + 6, born: time })
          this.puffs.push({ x: this.s.x + 2, y: this.s.y + 6, born: time })
        }
        if (!this.room && !this.photoMode && !this.motionReduced() && jumpResult.impactSpeed > 180) {
          this.cameras.main.shake(55, 0.0018)
        }
      }
      if (!this.jumpState.grounded || jumpResult.landed || this.jumpState.squashX !== 1) this.syncPlayerPosition()
      this.moving = moving
      if (!this.room && this.moving && this.jumpState.grounded && time - this.lastStep > 170) {
        this.lastStep = time
        this.stepFlip = !this.stepFlip
        this.audio.play(this.stepFlip ? 'stepLow' : 'stepHigh')
        if (!isWaterPixel(this.s.x, this.s.y + 6)) this.puffs.push({ x: this.s.x + (Math.random() * 4 - 2), y: this.s.y + 4, born: time })
      }
      const camera = this.cameras.main
      const ease = Math.min(1, dt * 10)
      const centerX = camera.scrollX + camera.width / 2
      const centerY = camera.scrollY + camera.height / 2
      const playerIso = toIso(this.s.x, this.s.y)
      const targetX = playerIso.x + this.leadX
      const targetY = playerIso.y + this.leadY
      if (!this.room && !this.photoMode) camera.centerOn(centerX + (targetX - centerX) * ease, centerY + (targetY - centerY) * ease)
      if (!this.room && time < this.introUntil) {
        const left = (this.introUntil - time) / 1500
        camera.setZoom(this.introZoom * (1 + .45 * left * left))
      } else if (!this.room && this.introUntil) {
        // A paused or suspended game can skip the final animation frames.
        this.finishIntroZoom()
      }
      this.trackProgress()
      const plot = this.s.plot
      tick(this.s, dt)
      this.objects.syncCampAmbience(this.s)
      this.syncTarget(time)
      if (this.s.plot !== plot) this.refresh()
      this.autosave += dt
      if (this.autosave > 2) {
        this.autosave = 0
        this.saveProgress()
      }
      this.uiTimer += dt
      if (this.uiTimer > .12) {
        this.uiTimer = 0
        this.updateHud()
      }
    }

    if (!this.activePlay || playerInputBlocked(this.panelOpen, this.photoMode)) this.moving = false
    this.updateFloaters(time)
    this.animateActors(time)
    this.audio.update()
    if (this.room) {
      const station = !playerInputBlocked(this.panelOpen, this.photoMode) && !this.transitioning
        ? interiorTarget(this.room.id, this.room.point) ?? (this.room.supper ? SUPPER_SEAT : undefined)
        : undefined
      this.room.art.update(time, station, this.motionReduced())
    } else {
      // Phaser normally updates worldView after update(). Resolve the final
      // bounds and zoom once per photo change so the first mask already fits.
      if (this.photoViewPending) {
        this.photoViewPending = false
        const camera = this.cameras.main
        camera.preRender()
        this.lighting.resize(camera)
      }
      this.effects(time)
      this.updateCapsule(time)
    }
  }

  private setActorTexture(image: Phaser.GameObjects.Image, key: string) {
    if (this.actorTextureKeys.get(image) === key) return
    this.actorTextureKeys.set(image, key)
    image.setTexture(key)
  }

  private animateActors(time: number) {
    const still = this.motionReduced()
    const frame = !this.jumpState.grounded
      ? (this.jumpState.vz >= 0 ? 1 : 3)
      : this.moving ? Math.floor(time / 110) % WALK_FRAMES : !still && Math.floor(time / 650) % 2 ? IDLE_FRAME : 0
    const player = this.room?.player ?? this.player
    this.setActorTexture(player, `warden-${this.direction}-${frame}`)
    if (this.room) return
    const sun = airborneShadow(this.s.time, 0)
    for (const [i, id] of crewOrder.entries()) {
      const image = this.crew[id]
      const shadow = this.crewShadows[id]
      const point = world(crewPosition(id, this.s.time, this.s.day, this.s.crew[id] !== undefined, this.s.arkProjects))
      const iso = toIso(point.x, point.y + 4)
      const walkingX = iso.x - image.x
      const walkingY = iso.y - image.y
      const walking = Math.abs(walkingX) + Math.abs(walkingY) > .2
      if (walking) placeActor(image, point.x, point.y + 4)
      if (shadow) {
        shadow.setPosition(image.x + sun.dx, image.y + sun.dy).setScale(sun.scaleX, sun.scaleY).setAlpha(sun.alpha * 0.9)
        syncDepth(shadow, isoDepth(point.x, point.y + 4) - .5)
      }
      const pIso = toIso(this.s.x, this.s.y + 4)
      const dx = pIso.x - image.x
      const dy = pIso.y - image.y
      const near = dx * dx + dy * dy < 60 * 60
      const facing: Direction = walking
        ? Math.abs(walkingX) > Math.abs(walkingY) ? walkingX > 0 ? 'right' : 'left' : walkingY > 0 ? 'down' : 'up'
        : !near ? 'down' : Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up'
      const frame = walking
        ? Math.floor(time / 110) % WALK_FRAMES
        : !still && Math.floor(time / 700 + i * .37) % 2 ? IDLE_FRAME : 0
      this.setActorTexture(image, `${id}-${facing}-${frame}`)
    }
    for (const [i, id] of caravanOrder.entries()) {
      const image = this.settlers[id]
      const shadow = this.settlerShadows[id]
      if (!image.visible) continue
      const point = world(settlerPosition(id, this.s.time, this.s.day, this.s.arkProjects))
      const iso = toIso(point.x, point.y + 4)
      const walkingX = iso.x - image.x
      const walkingY = iso.y - image.y
      const walking = Math.abs(walkingX) + Math.abs(walkingY) > .2
      if (walking) placeActor(image, point.x, point.y + 4)
      if (shadow) {
        shadow.setPosition(image.x + sun.dx, image.y + sun.dy).setScale(sun.scaleX, sun.scaleY).setAlpha(sun.alpha * 0.9)
        syncDepth(shadow, isoDepth(point.x, point.y + 4) - .5)
      }
      const pIso = toIso(this.s.x, this.s.y + 4)
      const playerX = pIso.x - image.x
      const playerY = pIso.y - image.y
      const near = playerX * playerX + playerY * playerY < 60 * 60
      const facing: Direction = walking
        ? Math.abs(walkingX) > Math.abs(walkingY) ? walkingX > 0 ? 'right' : 'left' : walkingY > 0 ? 'down' : 'up'
        : !near ? 'down' : Math.abs(playerX) > Math.abs(playerY) ? playerX > 0 ? 'right' : 'left' : playerY > 0 ? 'down' : 'up'
      const frame = walking
        ? Math.floor(time / 110) % WALK_FRAMES
        : !still && Math.floor(time / 700 + i * .37) % 2 ? IDLE_FRAME : 0
      this.setActorTexture(image, `${id}-${facing}-${frame}`)
    }
  }

  private dynamicLights(time: number) {
    // Weather and lock windows change on whole game minutes. Actions,
    // restores and discoveries invalidate this check even inside the minute.
    const minute = this.s.day * 1440 + Math.floor(this.s.time)
    const decorationWeather = weatherAt('flats', this.s.day, this.s.time).kind
    if (minute !== this.dynamicLightMinute) {
      const variantKey = decorationOrderKey(this.s)
      const key = [this.s.story, this.s.plot, this.s.wrecks.join(','), this.s.structures.join(','), this.s.decorations.join(','), variantKey, decorationWeather, expeditionSignalKey(this.s)].join('|')
      if (key !== this.dynamicLightKey) {
        this.dynamicLightKey = key
        this.dynamicLightCache = []
        this.relayPulseLight = undefined
      }
      this.dynamicLightMinute = minute
    }
    const lights = this.dynamicLightCache
    if (lights.length) {
      const playerLight = lights[lights.length - 1]
      const pIso = toIso(this.s.x, this.s.y - 4)
      playerLight.x = pIso.x
      playerLight.y = pIso.y
      if (this.relayPulseLight) this.relayPulseLight.intensity = .7 + .3 * Math.sin(Math.floor(time / LIGHTING_TICK) * LIGHTING_TICK / 300)
      return lights
    }
    const at = (p: { x: number; y: number }, dx: number, dy: number, radius: number, color: number, intensity = 1, flicker = 0) => {
      const w = world(p)
      const iso = toIso(w.x + dx, w.y + dy)
      lights.push({ x: iso.x, y: iso.y, radius, color, intensity, flicker })
    }
    const palette = (id: DecorationId) => DECORATION_VARIANTS[this.s.decorationVariants[id] ?? 'ember']
    at(CAMP, 6, 0, 70, 0xffa860, 1.1, 1)
    at(CAMP, 17, -10, 26, 0xffc074, .8)
    if (this.s.structures.includes('habitat')) { at(STRUCTURES.habitat, -6, -10, 46, 0xffc074); at(STRUCTURES.habitat, 7, -6, 26, 0x7fe6d0, .7) }
    if (this.s.structures.includes('condenser')) at(STRUCTURES.condenser, 0, -18, 52, 0x6fd0d4)
    if (this.s.structures.includes('refinery')) { at(STRUCTURES.refinery, 4, -8, 44, 0xffac70, 1, .8); at(STRUCTURES.refinery, 15, -36, 18, 0xea986d, .8) }
    if (this.s.structures.includes('observatory')) at(STRUCTURES.observatory, 0, -26, 44, 0xa9dcff)
    if (this.s.structures.includes('greenhouse')) at(STRUCTURES.greenhouse, 0, -12, 48, 0xc5f6a8)
    if (this.s.structures.includes('maglev')) {
      at(STRUCTURES.maglev, 8, -18, 40, 0xb9a6ff); at(STRUCTURES.maglev, -8, -4, 30, 0x76d8e0, .7)
      for (const [rx, ry] of [[10, 31], [18, 31], [26, 31], [7, 28]]) {
        const point = world({ x: rx, y: ry })
        const iso = toIso(point.x, point.y)
        lights.push({ x: iso.x, y: iso.y, radius: 26, color: 0x76d8e0, intensity: .5, pulse: 6 })
      }
    }
    const relay = structureTier(this.s, 'relay')
    if (relay) {
      at(STRUCTURES.relay, 0, -56, 40, 0xff8fc7, 1)
      at(STRUCTURES.relay, 0, -4, 50, 0xbba6d9, .7 + .3 * Math.sin(Math.floor(time / LIGHTING_TICK) * LIGHTING_TICK / 300))
      this.relayPulseLight = lights[lights.length - 1]
    }
    if (this.s.story === 'arkManifest' || this.s.story === 'arkOpen') at(ARK, 0, -37, 78, 0x91e1e3, .9)
    if (this.s.story === 'epilogue') {
      at(ARK, 0, -15, 76, 0xffd18e, 1.2)
      at(ARK, -43, -42, 41, 0xffd18e, .8)
      at(ARK, 43, -42, 41, 0xffd18e, .8)
    }
    const glowScale = decorationLightScale(decorationWeather)
    const decorationAt = (p: { x: number; y: number }, dx: number, dy: number, radius: number, color: number, intensity = 1) =>
      at(p, dx, dy, Math.round(radius * glowScale.radius), color, intensity * glowScale.intensity)
    if (this.s.decorations.includes('waylights')) {
      decorationAt(DECORATIONS.waylights, -8, -15, 20, palette('waylights').glow, .75)
      decorationAt(DECORATIONS.waylights, 0, -14, 22, palette('waylights').glow, .8)
      decorationAt(DECORATIONS.waylights, 8, -15, 20, palette('waylights').glow, .75)
    }
    if (this.s.decorations.includes('memorialPlanter')) decorationAt(DECORATIONS.memorialPlanter, 0, -12, 22, palette('memorialPlanter').accent, .45)
    if (this.s.decorations.includes('signalBanner')) decorationAt(DECORATIONS.signalBanner, 5, -20, 24, palette('signalBanner').signal, .65)
    if (this.s.decorations.includes('beaconWindchime')) {
      decorationAt(DECORATIONS.beaconWindchime, -6, -18, 18, palette('beaconWindchime').signal, .5)
      decorationAt(DECORATIONS.beaconWindchime, 7, -17, 18, palette('beaconWindchime').violet, .45)
    }
    if (this.s.decorations.includes('arkMemoryArch')) decorationAt(DECORATIONS.arkMemoryArch, 0, -18, 24, palette('arkMemoryArch').signal, .55)
    if (this.s.decorations.includes('seedTapestry')) decorationAt(DECORATIONS.seedTapestry, 0, -13, 18, palette('seedTapestry').accent, .35)
    if (this.s.decorations.includes('tideGlassLantern')) decorationAt(DECORATIONS.tideGlassLantern, 0, -17, 25, palette('tideGlassLantern').glow, .8)
    for (const light of Object.values(expeditionSignalLights(this.s))) {
      const iso = toIso(light.x, light.y)
      lights.push({ ...light, x: iso.x, y: iso.y })
    }
    if (this.s.plot === 'ripe') at(PLOT, 0, -6, 30, 0x9ff6dc, .7)
    WRECKS.forEach((p, i) => { if (!this.s.wrecks.includes(i)) at(p, 4, -2, 22, 0x7fe6d0, .6) })
    const playerLightIso = toIso(this.s.x, this.s.y - 4)
    lights.push({ x: playerLightIso.x, y: playerLightIso.y, radius: 46, color: 0xbfeee0, intensity: .55 })
    return lights
  }

  private weather(time: number, view: Phaser.Geom.Rectangle, g: Phaser.GameObjects.Graphics, add: Phaser.GameObjects.Graphics, dark: number) {
    const zone = zoneAt(Math.floor(this.s.x / TILE), Math.floor(this.s.y / TILE))
    const report = weatherAt(zone, this.s.day, this.s.time)
    const still = this.motionReduced()
    const raining = report.kind === 'neon-rain'
    for (const sprite of this.rippleRings) sprite.setVisible(false)
    this.rainFx.setVisible(raining)
    this.rainGlow.setVisible(raining && dark > .25)
    const stormglass = report.kind === 'stormglass'
    this.dustFx.setVisible(report.kind === 'ember-dust')
    this.stormFx.setVisible(stormglass)
    this.stormGlow.setVisible(stormglass && dark > .25)
    if (raining) {
      const span = 64
      const cycle = view.height + span
      this.rainFx.setAlpha(.92 * report.intensity)
      this.rainGlow.setAlpha(.5 * dark * report.intensity)
      const count = weatherParticleCount(90, report.intensity, view.width, view.height)
      const glowCount = Math.ceil(count / 3)
      for (const [i, bob] of this.rainDrops.entries()) {
        bob.setVisible(i < count)
        if (i >= count) continue
        const speed = 340 + hash(i, 2, 302) * 130
        const drift = speed * .34
        const fall = still ? hash(i, 3, 303) * cycle : (time / 1000 * speed + hash(i, 3, 303) * cycle) % cycle
        const x = view.left - 40 + ((hash(i, 4, 304) * (view.width + 120) + (still ? 0 : time / 1000 * drift)) % (view.width + 120))
        bob.setPosition(Math.round(x), Math.round(view.top - span + fall))
      }
      for (const [i, bob] of this.rainGlowDrops.entries()) {
        bob.setVisible(i < glowCount)
        if (i >= glowCount) continue
        const source = i * 3
        const speed = 340 + hash(source, 2, 302) * 130
        const drift = speed * .34
        const fall = still ? hash(source, 3, 303) * cycle : (time / 1000 * speed + hash(source, 3, 303) * cycle) % cycle
        const x = view.left - 40 + ((hash(source, 4, 304) * (view.width + 120) + (still ? 0 : time / 1000 * drift)) % (view.width + 120))
        bob.setPosition(Math.round(x), Math.round(view.top - span + fall))
      }
      let rippleIndex = 0
      for (let i = 0; i < 8; i++) {
        const seed = hash(i, this.s.day, 311)
        const px = Math.round(view.left + hash(i, 5, 312) * view.width)
        const py = Math.round(view.top + hash(i, 6, 313) * view.height)
        const ripple = (time / 700 + seed * 4) % 1
        if (ripple >= .3) continue
        const sprite = this.rippleRings[rippleIndex++]
        sprite.setVisible(true).setPosition(px, py).setTint(0x9fdcff).setAlpha(.35 * (1 - ripple / .3))
          .setScale((3 + ripple * 22) / 20, (1 + ripple * 8) / 10)
      }
    } else if (report.kind === 'ember-dust') {
      const count = weatherParticleCount(70, report.intensity, view.width, view.height)
      for (const [i, bob] of this.dustBits.entries()) {
        bob.setVisible(i < count)
        if (i >= count) continue
        const speed = 12 + hash(i, 1, 321) * 26
        const sway = still ? 0 : Math.sin(time / 900 + i) * 6
        const wx = (hash(i, 2, 322) * (view.width + 80) + (still ? hash(i, 7, 327) * 200 : time / 1000 * speed)) % (view.width + 80)
        const x = Math.round(view.left - 40 + wx + sway)
        const y = Math.round(view.top + hash(i, 3, 323) * view.height + (still ? 0 : Math.sin(time / 1300 + i * 2) * 5))
        bob.setPosition(x, y)
      }
      if (report.intensity > .6) {
        g.fillStyle(0xd98a4f, .05 * report.intensity).fillRect(view.left - 2, view.top - 2, view.width + 4, view.height + 4)
      }
    }

    // Rain and dust can follow a luminous night without a clear frame in between.
    if (report.kind === 'aurora' || stormglass) {
      for (const [band, aurora] of this.auroras.entries()) {
        aurora.setVisible(true)
        aurora.setPosition(view.left, view.top + band * 26 + (still ? 0 : Math.sin(time / 1700 + band * 2) * 5))
        aurora.setSize(view.width, 44)
        // Even an identical scroll assignment makes Phaser repaint the whole Canvas strip.
        const scroll = still ? band * 31 : time / (stormglass ? 130 : 90) + band * 31
        if (aurora.tilePositionX !== scroll) aurora.tilePositionX = scroll
        aurora.setAlpha((stormglass ? .22 : .32) * report.intensity * (1 - band * .22))
      }
      if (stormglass) {
        const count = weatherParticleCount(55, report.intensity, view.width, view.height)
        for (const [i, bob] of this.stormBits.entries()) {
          bob.setVisible(i < count)
          if (i >= count) continue
          const speed = 8 + hash(i, 1, 331) * 18
          const sway = still ? 0 : Math.sin(time / 700 + i) * 4
          const wx = (hash(i, 2, 332) * (view.width + 80) + (still ? hash(i, 7, 337) * 160 : time / 1000 * speed)) % (view.width + 80)
          const x = Math.round(view.left - 40 + wx + sway)
          const y = Math.round(view.top + hash(i, 3, 333) * view.height + (still ? 0 : Math.sin(time / 1100 + i * 2) * 4))
          bob.setPosition(x, y)
        }
        for (const [i, bob] of this.stormGlowBits.entries()) {
          const source = i * 3
          bob.setVisible(dark > .25 && source < count)
          if (dark <= .25 || source >= count) continue
          const speed = 8 + hash(source, 1, 331) * 18
          const sway = still ? 0 : Math.sin(time / 700 + source) * 4
          const wx = (hash(source, 2, 332) * (view.width + 80) + (still ? hash(source, 7, 337) * 160 : time / 1000 * speed)) % (view.width + 80)
          const x = Math.round(view.left - 40 + wx + sway)
          const y = Math.round(view.top + hash(source, 3, 333) * view.height + (still ? 0 : Math.sin(time / 1100 + source * 2) * 4))
          bob.alpha = .18 * dark
          bob.setPosition(x, y)
        }
      }
    } else for (const aurora of this.auroras) aurora.setVisible(false)

    const critterCount = { normal: 0, glow: 0 }
    for (const kind of crittersFor(zone, report.kind)) {
      this.critters(time, view, kind, dark, critterCount)
    }
    for (let i = critterCount.normal; i < this.critterNormalVisible; i++) this.critterBobs[i].setVisible(false)
    for (let i = critterCount.glow; i < this.critterGlowVisible; i++) this.critterGlowBobs[i].setVisible(false)
    this.critterNormalVisible = critterCount.normal
    this.critterGlowVisible = critterCount.glow
    this.critterFx.setVisible(critterCount.normal > 0)
    this.critterGlow.setVisible(critterCount.glow > 0)
  }

  private particle(frame: string, x: number, y: number, alpha: number, tint: number, additive = false) {
    const pool = additive ? this.particleGlowBobs : this.particleBobs
    const index = additive ? this.particleGlowCount : this.particleNormalCount
    const bob = pool[index]
    if (!bob) return
    if (additive) this.particleGlowCount++
    else this.particleNormalCount++
    const data = bob.data as { frameName?: string }
    if (data.frameName !== frame) {
      bob.setFrame(frame)
      data.frameName = frame
    }
    bob.x = x
    bob.y = y
    bob.alpha = alpha
    bob.tint = tint
    bob.setVisible(true)
  }

  private updateCapsule(time: number) {
    const powered = this.s.structures.includes('maglev')
    if (!powered || this.motionReduced()) {
      this.capsule.setVisible(false)
      this.capsuleGlow.setVisible(false)
      return
    }
    const pose = capsulePose(time / 1000, this.s.sites.tithehouse === 'recovered')
    const iso = toIso(pose.x, pose.y, 2)
    const view = this.cameras.main.worldView
    const visible = iso.x > view.left - 32 && iso.x < view.right + 32 && iso.y > view.top - 32 && iso.y < view.bottom + 32
    this.capsule.setVisible(visible)
    this.capsuleGlow.setVisible(visible)
    if (!visible) return
    const depth = isoDepth(pose.x, pose.y) + 4
    this.capsule.setPosition(Math.round(iso.x), Math.round(iso.y))
    this.capsule.setAngle(pose.angle)
    syncDepth(this.capsule, depth)
    const bob = pose.moving ? Math.sin(time / 90) * .6 : 0
    this.capsuleGlow.setPosition(Math.round(iso.x), Math.round(iso.y + bob))
    this.capsuleGlow.setAngle(pose.angle)
    syncDepth(this.capsuleGlow, ISO_GLOW_DEPTH)
    this.capsuleGlow.setAlpha(pose.moving ? .5 : .3)
  }

  private finishParticles() {
    for (let i = this.particleNormalCount; i < this.particleNormalVisible; i++) this.particleBobs[i].setVisible(false)
    for (let i = this.particleGlowCount; i < this.particleGlowVisible; i++) this.particleGlowBobs[i].setVisible(false)
    this.particleNormalVisible = this.particleNormalCount
    this.particleGlowVisible = this.particleGlowCount
    this.particleFx.setVisible(this.particleNormalCount > 0)
    this.particleGlow.setVisible(this.particleGlowCount > 0)
  }

  private critters(time: number, view: Phaser.Geom.Rectangle, kind: 'moth' | 'drone' | 'firefly' | 'skimmer', dark: number, count: { normal: number; glow: number }) {
    const normal = (frame: string, x: number, y: number, alpha = 1, tint = 0xffffff) => {
      const bob = this.critterBobs[count.normal]
      if (!bob) return
      count.normal++
      const data = bob.data as { frameName?: string }
      if (data.frameName !== frame) {
        bob.setFrame(frame)
        data.frameName = frame
      }
      bob.x = x
      bob.y = y
      bob.alpha = alpha
      bob.tint = tint
      bob.setVisible(true)
    }
    const glow = (frame: string, x: number, y: number, alpha = 1, tint = 0xffffff) => {
      const bob = this.critterGlowBobs[count.glow]
      if (!bob) return
      count.glow++
      const data = bob.data as { frameName?: string }
      if (data.frameName !== frame) {
        bob.setFrame(frame)
        data.frameName = frame
      }
      bob.x = x
      bob.y = y
      bob.alpha = alpha
      bob.tint = tint
      bob.setVisible(true)
    }
    const still = this.motionReduced()
    const total = kind === 'drone' ? 2 : 4
    for (let i = 0; i < total; i++) {
      const phase = hash(i, kind.length, 401)
      const spanX = view.width + 120
      const travel = still ? phase * spanX : (time / 1000 * (kind === 'skimmer' ? 55 : kind === 'drone' ? 24 : 10) + phase * spanX) % spanX
      const dir = hash(i, 2, 402) > .5 ? 1 : -1
      const x = Math.round(dir > 0 ? view.left - 60 + travel : view.right + 60 - travel)
      const baseY = view.top + hash(i, 3, 403) * view.height * .7 + view.height * .1
      const bob = still ? 0 : Math.sin(time / (kind === 'moth' ? 160 : 480) + i * 2) * (kind === 'moth' ? 5 : 2)
      const y = Math.round(baseY + bob)
      if (x < view.left - 10 || x > view.right + 10) continue
      if (kind === 'drone') {
        normal('drone', x - 3, y - 3)
        const blink = Math.sin(time / 300 + i * 5) > .4
        glow('pixel', x + (dir > 0 ? 2 : -2), y - 1, blink ? .9 : .5, blink ? 0xff5f6d : 0x54181d)
      } else if (kind === 'moth') {
        const flutter = still ? 0 : Math.round(Math.sin(time / 90 + i * 3) * 1)
        normal('pixel', x - 1, y - flutter, .85, 0xd9c9a8)
        normal('pixel', x - 1, y - flutter + 1, .85, 0xd9c9a8)
        normal('pixel', x + 1, y + flutter, .85, 0xd9c9a8)
        normal('pixel', x + 1, y + flutter + 1, .85, 0xd9c9a8)
        normal('pixel', x, y, 1, 0x8a7a5c)
      } else if (kind === 'firefly') {
        const pulse = Math.max(0, Math.sin(time / 800 + i * 2.6))
        if (dark > .2) {
          glow('pixel', x, y, pulse * dark, 0xc8ff9a)
          if (pulse > .5) glow('square3', x - 1, y - 1, .3 * pulse * dark, 0xc8ff9a)
        } else {
          normal('pixel', x, y, .8, 0x5a6e4a)
        }
      } else {
        normal('skimmer', x - 2, y - 1)
        if (dark > .3) glow('pixel', x - dir * 3, y, .4 * dark, 0x9fdcff)
      }
    }
  }

  private visibleStaticLights(view: Phaser.Geom.Rectangle, margin = 0) {
    const visible = this.visibleSceneLights
    visible.length = 0
    this.sceneLightLookup.clear()
    const x0 = Math.floor((view.left - margin) / LIGHT_CELL)
    const x1 = Math.floor((view.right + margin) / LIGHT_CELL)
    const y0 = Math.floor((view.top - margin) / LIGHT_CELL)
    const y1 = Math.floor((view.bottom + margin) / LIGHT_CELL)
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const cell = this.sceneLightCells.get(x + y * 64)
      if (!cell) continue
      for (const light of cell) {
        if (this.sceneLightLookup.has(light)) continue
        this.sceneLightLookup.add(light)
        if (light.x + light.radius >= view.left - margin && light.x - light.radius <= view.right + margin
          && light.y + light.radius >= view.top - margin && light.y - light.radius <= view.bottom + margin) visible.push(light)
      }
    }
    return visible
  }

  private showBadge(key: string, x: number, y: number) {
    if (this.objectiveBadge.texture.key !== key) {
      this.objectiveBadge.setTexture(key).setOrigin(.5, key === 'objective-dial' ? .5 : 11 / 16)
    }
    this.objectiveBadge.setPosition(Math.round(x), Math.round(y)).setVisible(true)
  }

  private effects(time: number) {
    const camera = this.cameras.main
    const view = camera.worldView
    const dt = this.lastEffectsTime ? Math.min(50, time - this.lastEffectsTime) / 1000 : 0
    this.lastEffectsTime = time
    const hours = this.s.time / 60
    const lights = this.lightBuffer
    lights.length = 0
    for (const light of this.visibleStaticLights(view, LIGHTING_MARGIN)) lights.push(light)
    for (const light of this.dynamicLights(time)) lights.push(light)
    const showMarkers = this.activePlay && !playerInputBlocked(this.panelOpen, this.photoMode)
    const mark = showMarkers ? storyTarget(this.s) : undefined
    const point = mark && world(mark)
    if (mark?.type === 'crew' && point) {
      // Keep the speaker's face visible at night. Reuse the light for the lighting cache.
      const iso = toIso(point.x, point.y - 10)
      this.crewLight.x = iso.x
      this.crewLight.y = iso.y
      lights.push(this.crewLight)
    }
    this.lighting.render(camera, hours, lights, time)
    const dark = this.lighting.darkness
    const g = this.fx.clear()
    const add = this.glow.clear()
    const visible = (x: number, y: number, m = 20) => x > view.left - m && x < view.right + m && y > view.top - m && y < view.bottom + m

    for (const c of this.clouds) {
      c.x += 4.8 * dt
      if (c.x - 200 > WIDTH * TILE) c.x = -200
      c.setAlpha(.45 * (1 - dark)).setVisible(cloudVisible(dark))
    }

    this.weather(time, view, g, add, dark)

    const candidates = this.waterWindow.update(view)
    const footway = view.right >= 283 * TILE && view.left < 286 * TILE && view.bottom >= 100 * TILE && view.top < 108 * TILE && footwayOpen(this.s)
    let waterSparkleCount = 0
    let waterGlowCount = 0
    for (let i = 0; i < candidates; i++) {
      const { tx, ty, slot, offset } = this.waterWindow.points[i]
      if (footway && isFootwayTile(tx, ty)) continue
      const phase = (time / 1400 + offset) % 1
      if (phase > .18) continue
      // Only resolve positions for live sparkles. A changing view must not
      // pay for two extra hashes per dormant slot on every cache miss.
      const x = tx * TILE + Math.floor(hash(tx, ty, 30 + slot) * 14)
      const y = ty * TILE + Math.floor(hash(tx, ty, 40 + slot) * 14)
      const a = Math.sin(phase / .18 * Math.PI)
      const sparkle = this.waterSparkles[waterSparkleCount]
      if (sparkle) {
        waterSparkleCount++
        sparkle.setFrame(phase < .09 ? 'single' : 'triple').setPosition(x, y)
        sparkle.alpha = .75 * a
        sparkle.setVisible(true)
      }
      const glowSparkle = this.waterGlowSparkles[waterGlowCount]
      if (dark > .3 && glowSparkle) {
        waterGlowCount++
        glowSparkle.setPosition(x, y)
        glowSparkle.alpha = .5 * a * dark
        glowSparkle.setVisible(true)
      }
    }
    for (let i = waterSparkleCount; i < this.waterSparkleVisible; i++) this.waterSparkles[i].setVisible(false)
    for (let i = waterGlowCount; i < this.waterGlowVisible; i++) this.waterGlowSparkles[i].setVisible(false)
    this.waterSparkleVisible = waterSparkleCount
    this.waterGlowVisible = waterGlowCount
    this.waterFx.setVisible(waterSparkleCount > 0)
    this.waterGlow.setVisible(waterGlowCount > 0)

    let shoreSparkleCount = 0
    shoreline: for (let cy = Math.floor((view.top - 4) / SHORELINE_CELL); cy <= Math.floor((view.bottom + 4) / SHORELINE_CELL); cy++) {
      for (let cx = Math.floor((view.left - 4) / SHORELINE_CELL); cx <= Math.floor((view.right + 4) / SHORELINE_CELL); cx++) {
        const cell = shorelineCells.get(cx + cy * 64)
        if (!cell) continue
        for (const p of cell) {
          if (shoreSparkleCount >= this.shoreSparkles.length) break shoreline
          if (!visible(p.x, p.y, 4)) continue
          const wave = Math.sin(time / 650 + p.x * .045 + p.y * .03)
          if (wave < .2 || (footway && isFootwayTile(Math.floor(p.x / TILE), Math.floor((p.y + Math.round(wave)) / TILE)))) continue
          const shore = this.shoreSparkles[shoreSparkleCount]
          shoreSparkleCount++
          shore.setPosition(p.x, p.y + Math.round(wave))
          shore.alpha = .55 * (wave - .2)
          shore.setVisible(true)
        }
      }
    }

    for (let i = shoreSparkleCount; i < this.shoreSparkleVisible; i++) this.shoreSparkles[i].setVisible(false)
    this.shoreSparkleVisible = shoreSparkleCount
    this.shoreFx.setVisible(shoreSparkleCount > 0)

    this.particleNormalCount = 0
    this.particleGlowCount = 0

    const camp = world(CAMP)
    const fx = camp.x + 6
    const fy = camp.y + 2
    if (visible(fx, fy, 40)) {
      // The animated campfire sprite already carries the flame; these sparse motes only add drift.
      for (let i = 0; i < 3; i++) {
        const life = (time / 1800 + hash(i, 0, 50)) % 1
        const sx = fx + Math.sin(life * 9 + i) * 3 + (hash(i, 1, 50) - .5) * 6
        const sy = fy - 6 - life * 34
        this.particle('pixel', Math.round(sx), Math.round(sy), (1 - life) * .9, i % 3 ? 0xffb050 : 0xffe9a0, true)
      }
      for (let i = 0; i < 2; i++) {
        const life = (time / 4200 + i / 2) % 1
        const sx = fx + life * 14 + Math.sin(life * 6 + i) * 2
        const sy = fy - 10 - life * 42
        const r = 2 + Math.floor(life * 4)
        this.particle(`square${r}`, Math.round(sx - r / 2), Math.round(sy - r / 2), .28 * (1 - life), 0x9a8ea4)
      }
    }

    if (this.s.structures.includes('condenser')) {
      const c = world(STRUCTURES.condenser)
      for (let i = 0; i < 4; i++) {
        const life = (time / 1600 + i / 4) % 1
        this.particle('square2', c.x - 6 + i * 4, c.y - 44 - life * 18, .45 * (1 - life), 0xd8f3ff)
      }
    }
    const relayBuilt = this.s.structures.includes('relay')
    this.relayRing.setVisible(relayBuilt)
    if (relayBuilt) {
      const r = toIso(world(STRUCTURES.relay).x, world(STRUCTURES.relay).y)
      const life = (time / 1600) % 1
      this.relayRing.setPosition(r.x, r.y - 58).setTint(0xff8fc7).setAlpha(.7 * (1 - life))
        .setScale((8 + life * 70) / 64, (4 + life * 30) / 32)
    }

    compact(this.puffs, p => time - p.born < 420)
    for (const p of this.puffs) {
      const life = (time - p.born) / 420
      const color = zoneAt(Math.floor(p.x / TILE), Math.floor(p.y / TILE)) === 'canopy' ? 0x6f8a72 : 0xc9a484
      this.particle('wide2', Math.round(p.x - 1 - life * 3), Math.round(p.y - life * 3), .5 * (1 - life), color)
      this.particle('pixel', Math.round(p.x + life * 3), Math.round(p.y - 1 - life * 2), .4 * (1 - life), color)
    }

    const still = this.motionReduced()
    const moteDriftX = still ? 0 : time / 1000 * 3.2
    const moteDriftY = still ? 0 : time / 1000 * 1.7
    const dustAlpha = .58 * Math.max(0, 1 - dark * 1.25)
    this.motesFx.setVisible(dustAlpha > .025)
    this.motesFx.setAlpha(dustAlpha)
    if (dustAlpha > .025) {
      const count = weatherParticleCount(60, 1, view.width, view.height)
      for (const [i, bob] of this.moteDust.entries()) {
        bob.setVisible(i < count)
        if (i >= count) continue
        const x = view.left - 12 + ((hash(i, 1, 511) * (view.width + 24) + moteDriftX) % (view.width + 24))
        const y = view.top - 12 + ((hash(i, 2, 512) * (view.height + 24) + moteDriftY) % (view.height + 24))
        bob.setPosition(Math.round(x), Math.round(y))
      }
    }
    const glowAlpha = .34 * dark * (.82 + .18 * Math.sin(time / 800))
    this.motesGlow.setVisible(glowAlpha > .025)
    this.motesGlow.setAlpha(glowAlpha)
    if (glowAlpha > .025) {
      const count = weatherParticleCount(42, 1, view.width, view.height)
      for (const [i, bob] of this.moteGlows.entries()) {
        bob.setVisible(i < count)
        if (i >= count) continue
        const seed = i + 37
        const x = view.left - 12 + ((hash(seed, 1, 511) * (view.width + 24) + moteDriftX * 1.4) % (view.width + 24))
        const y = view.top - 12 + ((hash(seed, 2, 512) * (view.height + 24) + moteDriftY * 1.2) % (view.height + 24))
        bob.alpha = .25 + .55 * Math.max(0, Math.sin(time / 900 + i * 1.7))
        bob.setPosition(Math.round(x), Math.round(y))
      }
    }

    const m = this.marker.clear()
    this.targetRingBack.setVisible(false)
    this.targetRingFront.setVisible(false)
    this.storyRing.setVisible(false)
    this.objectiveBadge.setVisible(false)
    compact(this.sparks, spark => time - spark.birth < spark.life)
    for (const spark of this.sparks) {
      const age = Math.max(0, time - spark.birth)
      const seconds = age / 1000
      this.particle('square2', Math.round(spark.x + spark.vx * seconds), Math.round(spark.y + spark.vy * seconds + 36 * seconds ** 2), 1 - age / spark.life, spark.color, true)
    }
    this.finishParticles()
    if (!showMarkers) return
    const pose = objectivePose(time, still)
    if (this.target) {
      const { x, y } = world(this.target)
      const lockedCache = this.target.type === 'site-cache' && !cacheLockOpen(this.s, this.target.id)
      const ring = lockedCache ? 0x9de6e2 : 0xf7d29a
      const center = lockedCache ? 0xd9ffff : 0xfff4e0
      this.targetRingBack.setVisible(true).setPosition(x, y + 5).setTint(0x1d1826).setAlpha(.82).setScale(1.02, .9)
      this.targetRingFront.setVisible(true).setPosition(x, y + 5).setTint(ring).setAlpha(pose.focusAlpha).setScale(.9, .8)
      m.fillStyle(center, .95).fillRect(x - 1, y + 4, 2, 2)
      if (lockedCache) m.fillStyle(0x9de6e2, .88).fillRect(x - 3, y + 2, 1, 1).fillRect(x + 2, y + 2, 1, 1)
    }
    if (mark && point) {
      const { x, y } = point
      const height = mark.type === 'crew' ? 30 : mark.type === 'camp' ? 26 : mark.type === 'salvage' ? 20
        : mark.type === 'activate' ? (structureTier(this.s, 'relay') === 3 ? 76 : 66)
        : mark.type === 'archive' ? ARCHIVES[mark.id].height + 6 : mark.type === 'ark' ? (mark.id === 'arkManifest' ? 34 : 21) : 18
      // Only animate the art, not the threshold between world and edge markers.
      const aim = y - height
      const ratio = camera.zoom / this.layout.scale
      const arrow = objectiveIndicator(this.layout.objectiveArea, (x - view.left) * ratio, (aim - view.top) * ratio)
      if (arrow) {
        const ex = Math.round(view.left + arrow.x / ratio)
        const ey = Math.round(view.top + arrow.y / ratio)
        const { ux, uy } = arrow
        this.showBadge('objective-dial', ex, ey)
        const tipX = ex + ux * 5, tipY = ey + uy * 5
        const baseX = ex - ux * 3, baseY = ey - uy * 3
        m.fillStyle(0xffedb5, 1).fillTriangle(tipX, tipY, baseX - uy * 4, baseY + ux * 4, ex - ux, ey - uy)
        m.fillStyle(0xffaf62, 1).fillTriangle(tipX, tipY, ex - ux, ey - uy, baseX + uy * 4, baseY - ux * 4)
        return
      }
      const top = Math.round(aim) - pose.lift
      if (mark.type === 'crew' || mark.type === 'camp' || mark.type === 'salvage') {
        this.showBadge(`objective-${mark.type}`, x, top)
      } else {
        m.fillStyle(0x1d1826, 1).fillRect(x - 4, top - 6, 9, 7).fillRect(x - 2, top + 1, 5, 2).fillRect(x - 1, top + 3, 3, 1)
        m.fillStyle(0xffd38a, 1).fillRect(x - 3, top - 5, 7, 5).fillRect(x - 1, top, 3, 2)
        m.fillStyle(0xfff4e0, 1).fillRect(x - 3, top - 5, 3, 1)
        add.fillStyle(0xffd38a, .35).fillRect(x - 5, top - 7, 11, 11)
      }
      if (this.target?.x === mark.x && this.target.y === mark.y) return
      this.storyRing.setVisible(true).setPosition(x, y + 3).setTint(0xffd38a).setAlpha(pose.ringAlpha)
        .setScale(pose.ringScale, .85 * pose.ringScale)
    }
  }
}
