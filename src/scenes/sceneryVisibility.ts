import type Phaser from 'phaser'

type View = Pick<Phaser.Geom.Rectangle, 'left' | 'right' | 'top' | 'bottom'>
type Prop = Pick<Phaser.GameObjects.Image, 'x' | 'y' | 'displayWidth' | 'displayHeight' | 'originX' | 'originY' | 'visible'> & {
  setVisible(value: boolean): void
}
type Entry = View & { image: Prop; seen: number }
const cell = (position: number) => Math.floor(position / 128)

/** Static scenery has a fixed origin and scale after the texture atlas is built.
 * Index its full footprint, so roofs and canopies can enter before their anchors.
 * Fixed backdrops can request a small margin for fractional zoom and rounding. */
export function createSceneryCuller(images: readonly Prop[], margin = 0) {
  const rows = new Map<number, Map<number, Entry[]>>()
  for (const image of images) {
    const { x, y, displayWidth, displayHeight, originX, originY } = image
    const left = x - displayWidth * originX, top = y - displayHeight * originY
    const right = left + displayWidth, bottom = top + displayHeight
    const entry = { image, left: left - margin, right: right + margin, top: top - margin, bottom: bottom + margin, seen: 0 }
    for (let cy = cell(entry.top); cy <= cell(entry.bottom); cy++) {
      let row = rows.get(cy)
      if (!row) rows.set(cy, row = new Map())
      for (let cx = cell(entry.left); cx <= cell(entry.right); cx++) {
        const bucket = row.get(cx)
        if (bucket) bucket.push(entry)
        else row.set(cx, [entry])
      }
    }
    image.setVisible(false)
  }

  let previous: Entry[] = [], current: Entry[] = []
  let pass = 0
  let lastLeft = NaN, lastTop = NaN, lastRight = NaN, lastBottom = NaN
  return ({ left, top, right, bottom }: View) => {
    // Phaser mutates worldView in place. A pan within one bucket or a small
    // change in zoom can still expose objects, even if the grid range is unchanged.
    if (left === lastLeft && top === lastTop && right === lastRight && bottom === lastBottom) return
    lastLeft = left
    lastTop = top
    lastRight = right
    lastBottom = bottom
    pass++
    const x0 = cell(left), x1 = cell(right), y1 = cell(bottom)
    for (let cy = cell(top); cy <= y1; cy++) {
      const row = rows.get(cy)
      if (!row) continue
      for (let cx = x0; cx <= x1; cx++) {
        const bucket = row.get(cx)
        if (!bucket) continue
        for (const item of bucket) {
          if (item.seen === pass || item.right < left || item.left > right || item.bottom < top || item.top > bottom) continue
          // The same image may span several cells. Keep it once and only write
          // visibility when crossing the viewport, never for a whole shared cell.
          item.seen = pass
          if (!item.image.visible) item.image.setVisible(true)
          current.push(item)
        }
      }
    }
    for (const item of previous) if (item.seen !== pass) item.image.setVisible(false)
    const spare = previous
    previous = current
    current = spare
    current.length = 0
  }
}
