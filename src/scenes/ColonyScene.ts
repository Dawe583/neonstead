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
import { ACTOR_SCALE, IDLE_FRAME, WALK_FRAMES, makeActors } from '../entities/sprites'
import type { Direction } from '../entities/sprites'
import type { Cue, GameAudio } from '../systems/audio'
import { TILE, actionLabel, canOccupy, chapter, currentTarget, discover, eatCrop, interact, save, spendSkill, storyTarget, structureTier, tick, trainCrew, world } from '../systems/state'
import type { Action, Point, State } from '../systems/state'
import { hudLayout, objectiveIndicator } from '../ui/hudLayout'
import { drawLandmarks, drawObjects, drawProps, tile } from './art'
import { drawExpedition, drawFieldRecords } from './expeditionArt'

export const VIEW = { width: 1024, height: 648 }
const SPEED = 100
const sparkColors: Partial<Record<Cue, number>> = {
  recruit: 0xffc991, salvage: 0xfbc291, build: 0xffd3a1, tend: 0xc7ad88,
  water: 0x95e8df, harvest: 0xcde992, rest: 0xffc187, eat: 0xcde992,
  signal: 0xffdda5, train: 0xdba9ed, discover: 0xa9e4d4,
}
type Spark = Point & { vx: number; vy: number; color: number; birth: number; life: number }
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

export interface ColonyUI {
  updateHud(s: State): void
  prompt(label?: string): void
  message(text: string, name?: string, portrait?: CrewId): void
  ending(chapter: Chapter): void
}

export class ColonyScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Image
  private crewSprites = new Map<CrewId, Phaser.GameObjects.Image>()
  private objects!: Phaser.GameObjects.Graphics
  private records!: Phaser.GameObjects.Graphics
  private glow!: Phaser.GameObjects.Graphics
  private tint!: Phaser.GameObjects.Rectangle
  private animatedFx = {} as Record<PixelEffect, Phaser.GameObjects.Sprite>
  private keys!: { [K in keyof typeof gameKeys]: Phaser.Input.Keyboard.Key }
  private direction: Direction = 'down'
  private activePlay = false
  private started = false
  private panelOpen = false
  private autosave = 0
  private uiTimer = 0
  private target?: Action & Point
  private prompt?: string
  private sparks: Spark[] = []
  private layout!: ReturnType<typeof hudLayout>
  private motion = window.matchMedia('(prefers-reduced-motion: reduce)')

  constructor(private s: State, private ui: ColonyUI, private audio: GameAudio) {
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
      const sprite = this.add.image(point.x, point.y + 4, `${id}-down-0`)
        .setOrigin(.5, 1)
        .setScale(ACTOR_SCALE)
        .setDepth(4)
      this.crewSprites.set(id, sprite)
    }
    this.player = this.add.image(this.s.x, this.s.y + 4, 'warden-down-0')
      .setOrigin(.5, 1)
      .setScale(ACTOR_SCALE)
      .setDepth(5)
    this.tint = this.add.rectangle(0, 0, 1, 1, 0x232147)
      .setScrollFactor(0).setDepth(6).setAlpha(0)
    this.glow = this.add.graphics().setDepth(7)
    this.cameras.main.setBounds(0, 0, WIDTH * TILE, HEIGHT * TILE)
    this.cameras.main.setRoundPixels(true)
    this.resizeCamera()
    this.scale.on(Phaser.Scale.Events.RESIZE, this.resizeCamera, this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.resizeCamera, this))
    this.keys = this.input.keyboard!.addKeys(gameKeys) as typeof this.keys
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
      .setPosition(refinery.x + 2, refinery.y - 2)
      .setVisible(Boolean(structureTier(this.s, 'refinery')))
    this.animatedFx.hologram
      .setPosition(relay.x, relay.y - 8)
      .setVisible(Boolean(structureTier(this.s, 'relay')))
    this.animatedFx['plasma-ball']
      .setPosition(observatory.x - 2, observatory.y - 12)
      .setVisible(Boolean(structureTier(this.s, 'observatory')))
  }

  private resizeCamera() {
    const { width, height } = this.scale.gameSize
    if (!width || !height) return
    this.layout = hudLayout(width, height)
    const camera = this.cameras.main
    camera.setSize(width, height)
    camera.setZoom(Math.max(height / 320, width / 680))
    camera.centerOn(this.s.x, this.s.y)
    this.tint.setPosition(width / 2, height / 2).setSize(camera.displayWidth + 2, camera.displayHeight + 2)
  }

  startPlay(s: State) {
    this.s = s
    this.started = true
    this.activePlay = true
    this.input.keyboard!.resetKeys()
    this.direction = 'down'
    this.player.setTexture('warden-down-0')
    this.cameras.main.centerOn(s.x, s.y)
    this.refresh()
    this.saveProgress()
  }

  saveProgress() {
    if (this.started) save(this.s)
  }

  perform() {
    if (!this.activePlay || this.panelOpen) return
    const target = this.target
    if (!target) return this.audio.play('denied')
    const before = chapter(this.s)
    const wasFreeroam = this.s.story === 'freeroam'
    const text = interact(this.s, target, cue => this.feedback(cue, world(target)))
    if (chapter(this.s) !== before || (!wasFreeroam && this.s.story === 'freeroam')) {
      this.activePlay = false
      this.audio.maskMusic('finale', true)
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
    this.saveProgress()
  }

  resume() {
    this.activePlay = true
    this.input.keyboard!.resetKeys()
    this.audio.maskMusic('finale', false)
    if (this.s.story === 'freeroam') this.ui.message('The relay is listening. Keep exploring the sector.')
    this.refresh()
  }

  eat() {
    if (!this.activePlay || this.panelOpen) return
    const energy = this.s.energy
    this.ui.message(eatCrop(this.s))
    this.feedback(this.s.energy > energy ? 'eat' : 'denied')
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
    this.ui.message(`${CREW[crew].name} learned ${SKILLS[skill].name}.`, 'Crew training', crew)
    this.feedback('train')
    this.refresh()
    this.saveProgress()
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
    this.syncTarget()
    this.ui.updateHud(this.s)
  }

  private syncTarget() {
    this.target = this.activePlay ? currentTarget(this.s) : undefined
    const label = this.target && actionLabel(this.s, this.target)
    if (label === this.prompt) return
    this.prompt = label
    this.ui.prompt(label)
  }

  private feedback(cue: Cue, point: Point = this.s) {
    this.audio.play(cue)
    const color = sparkColors[cue]
    if (!color || this.motion.matches) return
    const build = cue === 'build'
    if (build) this.cameras.main.shake(125, .003)
    for (let i = 0; i < (build ? 19 : 9); i++) {
      this.sparks.push({
        ...point, color, birth: this.time.now, life: 340 + Math.random() * 360,
        vx: (Math.random() - .5) * (build ? 80 : 55), vy: -25 - Math.random() * 42,
      })
    }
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
      let moving = false
      if (x || y) {
        this.direction = x ? x > 0 ? 'right' : 'left' : y > 0 ? 'down' : 'up'
        const speed = dt * SPEED / Math.hypot(x, y)
        const { x: beforeX, y: beforeY } = this.s
        this.walk(x * speed, y * speed)
        moving = beforeX !== this.s.x || beforeY !== this.s.y
        if (moving) {
          this.syncPlayerPosition()
          const text = discover(this.s)
          if (text) {
            this.ui.message(text, 'New region')
            this.feedback('discover')
          }
        }
      }
      const walkFrame = moving
        ? (Math.floor(time / 115) % WALK_FRAMES)
        : (!this.motion.matches && Math.floor(time / 680) % 2 === 1 ? IDLE_FRAME : 0)
      this.player.setTexture(`warden-${this.direction}-${walkFrame}`)
      if (!this.motion.matches) {
        crewOrder.forEach((id, i) => {
          const idle = Math.floor((time + i * 240) / 760) % 2 === 1 ? IDLE_FRAME : 0
          this.crewSprites.get(id)?.setTexture(`${id}-down-${idle}`)
        })
      }
      const camera = this.cameras.main
      const ease = Math.min(1, dt * 10)
      const centerX = camera.scrollX + camera.width / 2
      const centerY = camera.scrollY + camera.height / 2
      camera.centerOn(centerX + (this.s.x - centerX) * ease, centerY + (this.s.y - centerY) * ease)
      const plot = this.s.plot
      tick(this.s, dt)
      this.syncTarget()
      if (this.s.plot !== plot) this.refresh()
      this.autosave += dt
      if (this.autosave > 2) {
        this.autosave = 0
        this.saveProgress()
      }
      this.uiTimer += dt
      if (this.uiTimer > .12) {
        this.uiTimer = 0
        this.ui.updateHud(this.s)
      }
    }

    const hours = this.s.time / 60
    const daylight = Math.sin((hours - 5) / 14 * Math.PI)
    this.tint.setAlpha(.49 * (1 - Math.max(0, daylight)))
    this.audio.update()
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
      const x = Math.floor(camera.worldView.left / 64) * 64 + ((i * 79 + Math.floor(time / (60 + i % 7))) % (camera.displayWidth + 64)) + driftX
      const y = Math.floor(camera.worldView.top / 64) * 64 + (i * 59 + Math.floor(time / (95 + i % 5))) % (camera.displayHeight + 64) + driftY
      const color = noise(i, 1) > 50 ? 0xf1c798 : 0x8ce4bd
      g.fillStyle(color, .12 + .2 * pulse).fillRect(x, y, i % 7 === 0 ? 2 : 1, 1)
    }
    this.sparks = this.sparks.filter(spark => time - spark.birth < spark.life)
    for (const spark of this.sparks) {
      const age = Math.max(0, time - spark.birth)
      const seconds = age / 1000
      g.fillStyle(spark.color, 1 - age / spark.life)
        .fillRect(Math.round(spark.x + spark.vx * seconds), Math.round(spark.y + spark.vy * seconds + 36 * seconds ** 2), 2, 2)
    }
    if (!this.activePlay || this.panelOpen) return
    if (this.target) {
      const { x, y } = world(this.target)
      g.lineStyle(1, 0xf7d29a, .46 + .24 * pulse)
        .strokeEllipse(x, y + 5, 18, 8)
    }
    const mark = storyTarget(this.s)
    if (mark) {
      const { x, y } = world(mark)
      const height = mark.type === 'crew' ? 30 : mark.type === 'activate' ? (relay === 3 ? 57 : 47)
        : mark.type === 'archive' ? ARCHIVES[mark.id].height : 13
      const j = Math.round(pulse * 2)
      const view = camera.worldView
      const ratio = camera.zoom / this.layout.scale
      const arrow = objectiveIndicator(this.layout.objectiveArea, (x - view.left) * ratio, (y - height - view.top) * ratio)
      if (arrow) {
        const ex = Math.round(view.left + arrow.x / ratio)
        const ey = Math.round(view.top + arrow.y / ratio)
        const { ux, uy } = arrow
        g.fillStyle(0x34263d, .9).fillRect(ex - 7, ey - 7, 14, 14)
        g.fillStyle(0xf7d29a, .8 + pulse * .2)
          .fillTriangle(ex + ux * 5, ey + uy * 5, ex - ux * 3 - uy * 4, ey - uy * 3 + ux * 4,
            ex - ux * 3 + uy * 4, ey - uy * 3 - ux * 4)
        return
      }
      g.fillStyle(0x34263d, .95).fillRect(x - 4, y - height - 5 - j, 8, 6)
      g.fillStyle(0xf7d29a, 1).fillRect(x - 2, y - height - 4 - j, 4, 3)
      g.fillRect(x - 1, y - height - 1 - j, 2, 2)
    }
  }

}
