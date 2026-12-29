import type Phaser from 'phaser'

export type AtlasInput = { id: string; width: number; height: number }
export type PackedRectangle = AtlasInput & { x: number; y: number }

const powerOfTwo = (value: number) => 2 ** Math.ceil(Math.log2(Math.max(1, value)))

export function packRectangles(input: AtlasInput[], maxWidth: number, padding = 2) {
  const rects = [...input].sort((a, b) => b.height - a.height || b.width - a.width || a.id.localeCompare(b.id))
  for (const rect of rects) {
    if (rect.width + padding * 2 > maxWidth) throw new Error(`Sprite ${rect.id} is wider than the atlas`)
    if (rect.width <= 0 || rect.height <= 0) throw new Error(`Sprite ${rect.id} has an invalid size`)
  }

  const packed: PackedRectangle[] = []
  let x = padding
  let y = padding
  let shelfHeight = 0
  let bottom = padding
  for (const rect of rects) {
    if (x + rect.width + padding > maxWidth) {
      x = padding
      y += shelfHeight + padding
      shelfHeight = 0
    }
    packed.push({ ...rect, x, y })
    x += rect.width + padding
    shelfHeight = Math.max(shelfHeight, rect.height)
    bottom = Math.max(bottom, y + rect.height + padding)
  }

  return {
    width: powerOfTwo(maxWidth),
    height: powerOfTwo(bottom),
    rects: packed.sort((a, b) => a.id.localeCompare(b.id)),
  }
}

/** Copies the many small generated scenery textures into one texture atlas so Phaser can batch them. */
export function atlasScenery(scene: Phaser.Scene, images: Phaser.GameObjects.Image[], key = 'scenery-atlas') {
  const byKey = new Map<string, HTMLCanvasElement>()
  for (const image of images) {
    const textureKey = image.texture.key
    // Skip unique oversized iso buildings so the shared scenery atlas never exceeds GPU texture limits.
    if (textureKey.startsWith('iso-block-') || byKey.has(textureKey)) continue
    const source = scene.textures.get(textureKey).getSourceImage() as HTMLCanvasElement
    if (source.width > 128 || source.height > 128) continue
    byKey.set(textureKey, source)
  }
  if (!byKey.size) return undefined

  const packed = packRectangles([...byKey].map(([id, source]) => ({ id, width: source.width, height: source.height })), 1024, 2)
  const canvas = document.createElement('canvas')
  canvas.width = packed.width
  canvas.height = packed.height
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false

  for (const rect of packed.rects) {
    ctx.drawImage(byKey.get(rect.id)!, rect.x, rect.y)
  }

  if (scene.textures.exists(key)) scene.textures.remove(key)
  const atlas = scene.textures.addCanvas(key, canvas)
  if (!atlas) throw new Error(`Could not create ${key}`)
  for (const rect of packed.rects) atlas.add(rect.id, 0, rect.x, rect.y, rect.width, rect.height)
  for (const image of images) {
    if (byKey.has(image.texture.key)) image.setTexture(key, image.texture.key)
  }

  return { key, width: packed.width, height: packed.height, sprites: byKey.size }
}
