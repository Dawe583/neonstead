import type Phaser from 'phaser'
import { FIRST_WATER_TILE_X, HEIGHT, WIDTH, terrain } from '../data/world'
import { TILE } from '../systems/state'
import { hash } from './pixels'

export function waterSparkleSlots(tx: number, ty: number) {
  return hash(tx, ty, 19) < .35 ? 1 : 0
}

// Cache static water slots in one scene-local, row-major window.
// Phaser mutates worldView in place, so key it by all four inclusive tile edges.
// Reuse the high-water pool: only the returned prefix belongs to this view.
export class WaterSparkleWindow {
  readonly points: { tx: number; ty: number; slot: number; offset: number }[] = []
  private x0 = -1
  private y0 = -1
  private x1 = -1
  private y1 = -1
  private count = 0

  update(view: Pick<Phaser.Geom.Rectangle, 'left' | 'top' | 'right' | 'bottom'>) {
    const x1 = Math.min(WIDTH - 1, Math.ceil(view.right / TILE))
    if (x1 < FIRST_WATER_TILE_X) return 0
    const x0 = Math.max(FIRST_WATER_TILE_X, Math.floor(view.left / TILE))
    const y0 = Math.max(0, Math.floor(view.top / TILE))
    const y1 = Math.min(HEIGHT - 1, Math.ceil(view.bottom / TILE))
    if (x0 === this.x0 && y0 === this.y0 && x1 === this.x1 && y1 === this.y1) return this.count
    this.x0 = x0
    this.y0 = y0
    this.x1 = x1
    this.y1 = y1
    this.count = 0
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (terrain(tx, ty) !== 'water') continue
      const slots = waterSparkleSlots(tx, ty)
      for (let k = 0; k < slots; k++) {
        const point = this.points[this.count] ??= { tx, ty, slot: k, offset: 0 }
        point.tx = tx
        point.ty = ty
        point.slot = k
        point.offset = hash(tx, ty, 20 + k) * 7
        this.count++
      }
    }
    return this.count
  }
}

export function cloudVisible(darkness: number) {
  return .45 * (1 - darkness) > .015
}
