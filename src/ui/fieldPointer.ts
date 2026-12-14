import type { Point } from '../systems/state'

// One contact owns either a control or the field, never both. Phaser coordinates
// are backing-store pixels. The dead zone must feel the same at every density.
export class FieldPointer {
  readonly direction = { x: 0, y: 0 }
  origin?: Point
  private owner?: number
  private pressed = -1
  private key?: string
  private holdUntil?: number

  down(id: number, x: number, y: number, hit: number, key: string | undefined, canWalk: boolean, holdUntil?: number) {
    if (this.owner !== undefined) return
    this.owner = id
    this.pressed = hit
    this.key = key
    this.holdUntil = holdUntil
    if (canWalk && hit < 0) this.origin = { x, y }
  }

  move(id: number, x: number, y: number, ratio: number) {
    if (id !== this.owner || !this.origin) return
    const dx = x - this.origin.x
    const dy = y - this.origin.y
    const active = Math.hypot(dx, dy) >= 10 * ratio
    // Snap to the closest of eight keyboard directions; the scene already
    // normalizes diagonal speed and handles obstacles and doors.
    const edge = Math.SQRT2 - 1
    this.direction.x = active && Math.abs(dx) >= Math.abs(dy) * edge ? Math.sign(dx) : 0
    this.direction.y = active && Math.abs(dy) >= Math.abs(dx) * edge ? Math.sign(dy) : 0
  }

  up(id: number, hit: number, key?: string, timeStamp?: number) {
    if (id !== this.owner) return false
    // Pack slots have fixed positions, but emptying a preceding slot removes
    // it from the active controls. Other buttons still need the same index.
    const packSlot = this.pressed >= 0 && (key === 'food' || key === 'meal')
    const ready = this.holdUntil === undefined || (timeStamp !== undefined && timeStamp >= this.holdUntil)
    const activate = ready && hit >= 0 && key === this.key && (hit === this.pressed || packSlot)
    this.reset()
    return activate
  }

  reset(only?: string, owner?: number) {
    if (owner !== undefined && owner !== this.owner) return false
    if (only !== undefined && this.key !== only) return false
    this.owner = this.origin = this.key = this.holdUntil = undefined
    this.pressed = -1
    this.direction.x = this.direction.y = 0
    return true
  }
}
