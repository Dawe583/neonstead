import Phaser from 'phaser'
import { Noise, RNG } from 'rot-js'
import { CAMP, CREW, STRUCTURES, crewOrder } from '../data/colony'
import type { CrewId } from '../data/colony'
import { SITES } from '../data/expedition'
import { SKILLS } from '../data/skills'
import type { SkillId } from '../data/skills'
import { ARCHIVES } from '../data/story'
import type { Chapter } from '../data/story'
import { HEIGHT, WIDTH, landmarks, noise } from '../data/world'
import { makeActors } from '../entities/sprites'
import type { Direction } from '../entities/sprites'
import { cue } from '../systems/audio'
import type { AudioCue } from '../systems/audio'
import { TILE, canOccupy, chapter, currentTarget, discover, eatCrop, interact, save, spendSkill, storyTarget, structureTier, tick, trainCrew, world } from '../systems/state'
import type { Action, Point, State } from '../systems/state'
import { drawLandmarks, drawObjects, drawProps, tile } from './art'
import { drawExpedition, drawFieldRecords } from './expeditionArt'

export const VIEW = { width: 480, height: 288 }
const SPEED = 100
const CODES = Phaser.Input.Keyboard.KeyCodes
RNG.setSeed(21633)
const windNoise = new Noise.Simplex()
const gameKeys = {
  up: CODES.W, left: CODES.A, down: CODES.S, right: CODES.D,
  action: CODES.E, food: CODES.FOUR,
  arrowUp: CODES.UP, arrowLeft: CODES.LEFT, arrowDown: CODES.DOWN, arrowRight: CODES.RIGHT,
}

const PIXEL_EFFECTS = [
  { id: 'campfire', frames: 36, pivotY: .875 },
  { id: 'energy-core', frames: 29, pivotY: .88 },
  { id: 'hologram', frames: 48, pivotY: .885 },
  { id: 'plasma-ball', frames: 36, pivotY: .923 },
] as const
type PixelEffect = typeof PIXEL_EFFECTS[number]['id']

const actionCue: Partial<Record<Action['type'], AudioCue>> = {
  crew: 'select',
  build: 'build',
  salvage: 'collect',
  archive: 'signal',
  crop: 'collect',
  camp: 'rest',
  supply: 'collect',
  activate: 'signal',
  'site-log': 'signal',
  'site-cache': 'collect',
}

export interface ColonyUI {
  update(s: State): void
  message(text: string, name?: string, portrait?: CrewId): void
  ending(chapter: Chapter): void
}

export class ColonyScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Image
  private objects!: Phaser.GameObjects.Graphics
  private records!: Phaser.GameObjects.Graphics
  private glow!: Phaser.GameObjects.Graphics
  private tint!: Phaser.GameObjects.Rectangle
  private animatedFx = {} as Record<PixelEffect, Phaser.GameObjects.Sprite>
  private keys!: { [K in keyof typeof gameKeys]: Phaser.Input.Keyboard.Key }
  private direction: Direction = 'down'
  private activePlay = false
  private panelOpen = false
  private autosave = 0
  private uiTimer = 0

  constructor(private s: State, private ui: ColonyUI) {
    super('colony')
  }

  preload() {
    for (const effect of PIXEL_EFFECTS) {
      this.load.atlas(`fx-${effect.id}`, `assets/fx/${effect.id}.png`, `assets/fx/${effect.id}.json`)
    }
  }

  create() {
    const chunk = 16
    for (let y = 0; y < HEIGHT; y += chunk) for (let x = 0; x < WIDTH; x += chunk) {
      const g = this.add.graphics()
      for (let j = y; j < y + chunk; j++) for (let i = x; i < x + chunk; i++) tile(g, i, j, x, y)
      const key = `ground-${x}-${y}`
      const span = chunk * TILE
      g.generateTexture(key, span, span)
      g.destroy()
      this.add.image(x * TILE, y * TILE, key).setOrigin(0)
      drawProps(this.add.graphics().setDepth(1), x, y, chunk, chunk)
    }

    drawLandmarks(this.add.graphics().setDepth(2))
    drawExpedition(this.add.graphics().setDepth(2))
    this.objects = this.add.graphics().setDepth(3)
    this.records = this.add.graphics().setDepth(3)
    makeActors(this)
    for (const id of crewOrder) {
      const point = world(CREW[id])
      this.add.image(point.x, point.y + 4, `${id}-down-0`).setOrigin(.5, 1).setDepth(4)
    }
    this.player = this.add.image(this.s.x, this.s.y + 4, 'warden-down-0').setOrigin(.5, 1).setDepth(5)
    this.tint = this.add.rectangle(0, 0, VIEW.width, VIEW.height, 0x232147)
      .setOrigin(0).setScrollFactor(0).setDepth(6).setAlpha(0)
    this.glow = this.add.graphics().setDepth(7)
    this.cameras.main.setBounds(0, 0, WIDTH * TILE, HEIGHT * TILE)
    this.cameras.main.setRoundPixels(true)
    this.cameras.main.centerOn(this.s.x, this.s.y)
    this.keys = this.input.keyboard!.addKeys(gameKeys, false) as typeof this.keys
    this.keys.action.on('down', () => this.perform())
    this.keys.food.on('down', () => this.eat())
    this.createPixelEffects()
    this.refresh()
  }

  private createPixelEffects() {
    for (const effect of PIXEL_EFFECTS) {
      const key = `fx-${effect.id}`
      if (!this.anims.exists(key)) {
        this.anims.create({
          key,
          frames: this.anims.generateFrameNames(key, { prefix: `${effect.id} `, start: 0, end: effect.frames - 1 }),
          frameRate: 12,
          repeat: -1,
        })
      }
      this.animatedFx[effect.id] = this.add.sprite(0, 0, key)
        .setOrigin(.5, effect.pivotY)
        .setScale(.2)
        .setDepth(4)
        .play(key)
    }

    const camp = world(CAMP)
    this.animatedFx.campfire.setPosition(camp.x + 6, camp.y + 4).setScale(.18)
    this.animatedFx['energy-core'].setScale(.19)
    this.animatedFx.hologram.setScale(.22)
    this.animatedFx['plasma-ball'].setScale(.19)
    this.syncPixelEffects()
  }

  private syncPixelEffects() {
    const refinery = world(STRUCTURES.refinery)
    const relay = world(STRUCTURES.relay)
    const observatory = world(STRUCTURES.observatory)
    this.animatedFx['energy-core']
      .setPosition(refinery.x + 2, refinery.y + 5)
      .setVisible(this.s.structures.includes('refinery'))
    this.animatedFx.hologram
      .setPosition(relay.x, relay.y - 8)
      .setVisible(this.s.structures.includes('relay'))
    this.animatedFx['plasma-ball']
      .setPosition(observatory.x - 2, observatory.y - 12)
      .setVisible(this.s.structures.includes('observatory'))
  }

  startPlay(s: State) {
    this.s = s
    this.activePlay = true
    this.direction = 'down'
    this.player.setTexture('warden-down-0')
    this.cameras.main.centerOn(s.x, s.y)
    this.refresh()
    save(this.s)
  }

  perform(action?: Action) {
    if (!this.activePlay || this.panelOpen) return
    const target = action ?? currentTarget(this.s)
    if (!target) return
    cue(actionCue[target.type] ?? 'select')
    const before = chapter(this.s)
    const wasFreeroam = this.s.story === 'freeroam'
    const text = interact(this.s, target)
    if (chapter(this.s) !== before || (!wasFreeroam && this.s.story === 'freeroam')) {
      this.activePlay = false
      this.ui.ending(before)
    } else if (target.type === 'crew') {
      this.ui.message(text, CREW[target.id].name, target.id)
    } else if (target.type === 'site-log' || target.type === 'site-cache') {
      this.ui.message(text, SITES[target.id].name)
    } else {
      const source = target.type === 'archive' ? (target.id === 'glassline' ? 'Glassline dispatch' : 'Vault recorder') : undefined
      this.ui.message(text, source)
    }
    this.refresh()
    save(this.s)
  }

  resume() {
    this.activePlay = true
    this.ui.update(this.s)
  }

  eat() {
    if (!this.activePlay || this.panelOpen) return
    cue('eat')
    this.ui.message(eatCrop(this.s))
    this.refresh()
    save(this.s)
  }

  train() {
    if (!this.activePlay || !spendSkill(this.s)) return
    cue('train')
    this.ui.message('Endurance trained. +2 maximum energy.')
    this.refresh()
    save(this.s)
  }

  trainCompanion(crew: CrewId, skill: SkillId) {
    if (!this.activePlay || !trainCrew(this.s, crew, skill)) return
    cue('train')
    this.ui.message(`${CREW[crew].name} learned ${SKILLS[skill].name}.`, 'Crew training', crew)
    this.refresh()
    save(this.s)
  }

  panel(open: boolean) {
    this.panelOpen = open
    this.input.keyboard!.resetKeys()
  }

  private refresh() {
    this.syncPlayerPosition()
    this.syncPixelEffects()
    drawObjects(this.objects, this.s)
    drawFieldRecords(this.records, this.s)
    this.ui.update(this.s)
  }

  private syncPlayerPosition() {
    this.player.setPosition(Math.round(this.s.x), Math.round(this.s.y) + 4)
  }

  private walk(dx: number, dy: number) {
    if (canOccupy(this.s, this.s.x + dx, this.s.y)) this.s.x += dx
    if (canOccupy(this.s, this.s.x, this.s.y + dy)) this.s.y += dy
  }

  update(time: number, delta: number) {
    const dt = Math.min(delta, 50) / 1000
    if (this.activePlay && !this.panelOpen) {
      const held = (low: keyof typeof gameKeys, high: keyof typeof gameKeys) =>
        Number(this.keys[low].isDown || this.keys[high].isDown)
      const x = held('right', 'arrowRight') - held('left', 'arrowLeft')
      const y = held('down', 'arrowDown') - held('up', 'arrowUp')
      if (x || y) {
        this.direction = x ? x > 0 ? 'right' : 'left' : y > 0 ? 'down' : 'up'
        const speed = dt * SPEED / Math.hypot(x, y)
        this.walk(x * speed, y * speed)
        this.syncPlayerPosition()
        const text = discover(this.s)
        if (text) {
          cue('signal')
          this.ui.message(text, 'New region')
        }
      }
      this.player.setTexture(`warden-${this.direction}-${x || y ? 1 + Math.floor(time / 115) % 2 : 0}`)
      const camera = this.cameras.main
      const ease = Math.min(1, dt * 10)
      camera.centerOn(camera.scrollX + VIEW.width / 2 + (this.s.x - camera.scrollX - VIEW.width / 2) * ease,
        camera.scrollY + VIEW.height / 2 + (this.s.y - camera.scrollY - VIEW.height / 2) * ease)
      const plot = this.s.plot
      tick(this.s, dt)
      if (this.s.plot !== plot) this.refresh()
      this.autosave += dt
      if (this.autosave > 2) {
        this.autosave = 0
        save(this.s)
      }
      this.uiTimer += dt
      if (this.uiTimer > .12) {
        this.uiTimer = 0
        this.ui.update(this.s)
      }
    }

    const hours = this.s.time / 60
    const daylight = Math.sin((hours - 5) / 14 * Math.PI)
    this.tint.setAlpha(.49 * (1 - Math.max(0, daylight)))
    this.effects(time)
  }

  private effects(time: number) {
    const g = this.glow.clear()
    const camera = this.cameras.main
    const pulse = (.5 + .5 * Math.sin(time / 480))
    const visible = (x: number, y: number) =>
      x > camera.worldView.left - 20 && x < camera.worldView.right + 20
      && y > camera.worldView.top - 20 && y < camera.worldView.bottom + 20
    const lamp = (p: Point, dx: number, dy: number, color: number) => {
      const { x, y } = world(p)
      if (!visible(x, y)) return
      g.fillStyle(color, .06 + pulse * .04).fillRect(x + dx - 7, y + dy - 7, 15, 15)
      g.fillStyle(color, .11 + pulse * .05).fillRect(x + dx - 4, y + dy - 4, 9, 9)
      g.fillStyle(color, .78).fillRect(x + dx - 1, y + dy - 1, 3, 3)
    }
    lamp(CAMP, 6, -6, 0xffbf86)
    for (const p of landmarks) if (p.type === 'gate' || p.type === 'beacon') lamp(p, 0, -14, 0x9bf6d8)
    if (this.s.structures.includes('habitat')) lamp(STRUCTURES.habitat, -6, -7, 0xf3c097)
    if (this.s.structures.includes('condenser')) lamp(STRUCTURES.condenser, -4, -17, 0xb1f5d4)
    const relay = structureTier(this.s, 'relay')
    if (relay) lamp(STRUCTURES.relay, 0, relay === 3 ? -50 : -40, 0xf6bce1)
    if (this.s.structures.includes('refinery')) lamp(STRUCTURES.refinery, 3, -8, 0xffac70)
    if (this.s.structures.includes('observatory')) lamp(STRUCTURES.observatory, -2, -27, 0xa9dcff)
    if (this.s.structures.includes('greenhouse')) lamp(STRUCTURES.greenhouse, 1, -10, 0xc5f6a8)
    for (let i = 0; i < 34; i++) {
      const driftX = windNoise.get(i * .173, time * .00007) * 24
      const driftY = windNoise.get(time * .00006, i * .191) * 16
      const x = Math.floor(camera.scrollX / 64) * 64 + ((i * 79 + Math.floor(time / (60 + i % 7))) % (VIEW.width + 64)) + driftX
      const y = Math.floor(camera.scrollY / 64) * 64 + (i * 59 + Math.floor(time / (95 + i % 5))) % (VIEW.height + 64) + driftY
      const color = noise(i, 1) > 50 ? 0xf1c798 : 0x8ce4bd
      g.fillStyle(color, .12 + .2 * pulse).fillRect(x, y, i % 7 === 0 ? 2 : 1, 1)
    }
    if (!this.activePlay) return
    const mark = storyTarget(this.s)
    if (mark) {
      const { x, y } = world(mark)
      const height = mark.type === 'crew' ? 24 : mark.type === 'activate' ? 47 : mark.type === 'archive' ? ARCHIVES[mark.id].height : 13
      const j = Math.round(pulse * 2)
      g.fillStyle(0x34263d, .95).fillRect(x - 4, y - height - 5 - j, 8, 6)
      g.fillStyle(0xf7d29a, 1).fillRect(x - 2, y - height - 4 - j, 4, 3)
      g.fillRect(x - 1, y - height - 1 - j, 2, 2)
    }
  }

}
