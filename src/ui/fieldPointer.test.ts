import { describe, expect, it } from 'vitest'
import { FieldPointer } from './fieldPointer'

describe('field input', () => {
  it('uses a CSS-pixel dead zone and eight directions, even at a scaled render ratio', () => {
    for (const ratio of [1, 1.25, 2]) {
      const field = new FieldPointer()
      field.down(1, 100, 100, -1, undefined, true)
      field.move(1, 100 + 7 * ratio, 100 + 2 * ratio, ratio)
      expect(field.direction).toEqual({ x: 0, y: 0 })
      field.move(1, 100 - 36 * ratio, 100 + 5 * ratio, ratio)
      expect(field.direction).toEqual({ x: -1, y: 0 })
      field.move(1, 100 + 31 * ratio, 100 - 24 * ratio, ratio)
      expect(field.direction).toEqual({ x: 1, y: -1 })
      field.move(1, 100 + 2 * ratio, 100 + 41 * ratio, ratio)
      expect(field.direction).toEqual({ x: 0, y: 1 })
      field.move(1, 100, 100, ratio)
      expect(field.direction).toEqual({ x: 0, y: 0 })
    }
  })

  it('owns one finger and never converts a walk ending over a button into a press', () => {
    const field = new FieldPointer()
    field.down(2, 101, 100, -1, undefined, true)
    field.down(3, 104, 100, 5, 'camp', false)
    field.move(3, 110, 30, 1)
    expect(field.direction.y).toBe(0)
    field.move(2, 41, 100, 1)
    expect(field.up(3, 5, 'camp')).toBe(false)
    expect(field.direction.x).toBe(-1)
    expect(field.up(2, 5, 'camp')).toBe(false)
    expect(field.direction).toEqual({ x: 0, y: 0 })
  })

  it('never steers from a blocked card, mouse press or button; cancellation clears stale input', () => {
    for (const hit of [-1, 0, 3]) {
      const field = new FieldPointer()
      field.down(1, 100, 100, hit, undefined, false)
      field.move(1, 18, 88, 1)
      expect(field.direction).toEqual({ x: 0, y: 0 })
      field.reset()
      expect(field.up(1, hit)).toBe(false)
    }
    const field = new FieldPointer()
    field.down(2, 130, 110, -1, undefined, true)
    field.move(2, 86, 82, 1)
    field.reset()
    field.move(2, 37, 91, 1)
    expect(field.direction).toEqual({ x: 0, y: 0 })
    expect(field.origin).toBeUndefined()
  })

  it('preserves a held pack slot when the preceding slot empties, but rejects another item or a miss', () => {
    const field = new FieldPointer()
    field.down(1, 100, 100, 10, 'meal', false)
    expect(field.up(1, 9, 'meal')).toBe(true)
    expect(field.up(1, 9, 'meal')).toBe(false)
    field.down(1, 100, 100, 9, 'food', false)
    expect(field.up(1, 9, 'meal')).toBe(false)
    field.down(1, 100, 100, 10, 'meal', false)
    expect(field.up(1, -1)).toBe(false)
  })

  it('rejects a swapped action at the same index and activates only once on a matching release', () => {
    const field = new FieldPointer()
    field.down(1, 100, 100, 2, 'loot:1', false)
    expect(field.up(1, 2, 'loot:2')).toBe(false)
    field.down(1, 100, 100, 2, 'loot:2', false)
    expect(field.up(1, 1, 'loot:2')).toBe(false)
    field.down(1, 100, 100, 2, 'loot:2', false)
    expect(field.up(1, 2, 'loot:2')).toBe(true)
    expect(field.up(1, 2, 'loot:2')).toBe(false)
  })
})
