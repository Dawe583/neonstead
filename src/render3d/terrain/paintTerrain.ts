/**
 * Deterministic CanvasTexture painter for one terrain chunk.
 *
 * Pipeline (all coordinates are world tile units mapped into the chunk's
 * texel grid, so strokes crossing chunk borders line up exactly):
 *   1. low-resolution continuous colour field (smooth zone-border blend +
 *      tile-scale `noise()` variation), upscaled with smoothing;
 *   2. broad zone-tinted wash gradients;
 *   3. road mask from data/world.ts (asphalt tiles, curbs, faded dashes,
 *      cracks and speckle wear);
 *   4. shared deterministic grain pattern;
 *   5. per-tile baked decals (pebbles, cracks, drift, ripples, moss,
 *      bioluminescent specks, salt crystals, tide marks).
 *
 * No Math.random: every choice comes from hashUnit/hashInt/mulberry32 or the
 * simulation `noise()` field. This module touches `document` only inside
 * functions invoked by the layer factory; importing it in node is safe.
 */
import { terrain } from '../../data/world'
import type { Zone } from '../../data/world'
import {
  ASPHALT,
  ASPHALT_TONES,
  ROAD_CURB,
  ROAD_CURB_LIGHT,
  ROAD_DASH,
  ROAD_SHOULDER,
  WET_SAND,
  ZONE_STYLES,
} from './terrainPalette'
import {
  CHUNK_FIELD_SAMPLES,
  CHUNK_SIZE,
  CHUNK_TEX_SIZE,
  dashBlockedByCrossing,
  groundColorContinuous,
  hashInt,
  hashUnit,
  hexToRgb,
  mixRgb,
  mulberry32,
  rgbToCss,
  roadSegments,
  scaleRgb,
  terrainZoneAtTile,
  tileNoise01,
  wetnessAt,
} from './terrainMath'
import type { RGB } from './terrainMath'

const TAU = Math.PI * 2
const RUST = 0x8a4f38

export interface PaintChunkOptions {
  /** Texture edge length in px (defaults to CHUNK_TEX_SIZE). */
  texSize?: number
  /** 0..1 detail multiplier (quality tier). */
  detail?: number
}

interface TileCell {
  kind: 'ground' | 'road' | 'water'
  zone: Zone
}

// ---------------------------------------------------------------------------
// Shared grain source (one 256px canvas reused as a pattern by every chunk)
// ---------------------------------------------------------------------------

let grainCanvas: HTMLCanvasElement | null = null

function getGrainCanvas(): HTMLCanvasElement {
  if (grainCanvas) return grainCanvas
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const g = canvas.getContext('2d')
  if (!g) throw new Error('Terrain grain canvas 2D context unavailable')
  const image = g.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const h = hashInt(x, y, 5)
      const i = (y * size + x) * 4
      const light = (h & 1) === 1
      image.data[i] = light ? 255 : 0
      image.data[i + 1] = light ? 255 : 0
      image.data[i + 2] = light ? 255 : 0
      image.data[i + 3] = 14 + ((h >>> 8) % 30)
    }
  }
  g.putImageData(image, 0, 0)
  grainCanvas = canvas
  return canvas
}

// ---------------------------------------------------------------------------
// Tile grid
// ---------------------------------------------------------------------------

function buildTileGrid(tx0: number, ty0: number): TileCell[] {
  const cells: TileCell[] = new Array(CHUNK_SIZE * CHUNK_SIZE)
  for (let ly = 0; ly < CHUNK_SIZE; ly++) {
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const tx = tx0 + lx
      const ty = ty0 + ly
      cells[ly * CHUNK_SIZE + lx] = {
        kind: terrain(tx, ty),
        zone: terrainZoneAtTile(tx, ty),
      }
    }
  }
  return cells
}

// ---------------------------------------------------------------------------
// 1. Continuous colour field
// ---------------------------------------------------------------------------

function paintField(
  ctx: CanvasRenderingContext2D,
  cells: TileCell[],
  tx0: number,
  ty0: number,
  texSize: number,
): void {
  const fieldSize = CHUNK_SIZE * CHUNK_FIELD_SAMPLES
  const field = document.createElement('canvas')
  field.width = fieldSize
  field.height = fieldSize
  const fctx = field.getContext('2d')
  if (!fctx) throw new Error('Terrain field canvas 2D context unavailable')
  const image = fctx.createImageData(fieldSize, fieldSize)
  const data = image.data
  const wetRgb = hexToRgb(WET_SAND)

  for (let fy = 0; fy < fieldSize; fy++) {
    const wz = ty0 + (fy + 0.5) / CHUNK_FIELD_SAMPLES
    const ty = Math.floor(wz)
    const ly = ty - ty0
    for (let fx = 0; fx < fieldSize; fx++) {
      const wx = tx0 + (fx + 0.5) / CHUNK_FIELD_SAMPLES
      const tx = Math.floor(wx)
      const lx = tx - tx0
      const cell = cells[ly * CHUNK_SIZE + lx]

      // groundColorContinuous already resolves water tiles to seabed tones;
      // only land receives the smooth wet-sand darkening near the shore.
      let color: RGB = groundColorContinuous(wx, wz)
      if (cell.kind !== 'water') {
        const wet = wetnessAt(wx, wz)
        if (wet > 0) {
          color = mixRgb(scaleRgb(color, 1 - 0.22 * wet), wetRgb, 0.45 * wet)
        }
      }

      const i = (fy * fieldSize + fx) * 4
      data[i] = color.r
      data[i + 1] = color.g
      data[i + 2] = color.b
      data[i + 3] = 255
    }
  }
  fctx.putImageData(image, 0, 0)

  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(field, 0, 0, fieldSize, fieldSize, 0, 0, texSize, texSize)
  ctx.restore()
}

// ---------------------------------------------------------------------------
// 2. Broad zone washes
// ---------------------------------------------------------------------------

function paintWashes(
  ctx: CanvasRenderingContext2D,
  cells: TileCell[],
  cx: number,
  cz: number,
  X: (wx: number) => number,
  Y: (wz: number) => number,
  P: number,
  detail: number,
): void {
  const rng = mulberry32(hashInt(cx, cz, 101))
  const count = Math.round((8 + rng() * 8) * detail)
  for (let i = 0; i < count; i++) {
    // Keep centres a few tiles inside the chunk so gradients fully fade
    // before the seam (no clipped wash edges).
    const lx = 2 + Math.floor(rng() * (CHUNK_SIZE - 4))
    const ly = 2 + Math.floor(rng() * (CHUNK_SIZE - 4))
    const cell = cells[ly * CHUNK_SIZE + lx]
    const style = ZONE_STYLES[cell.zone]
    const pick = rng()
    const hex = pick < 0.5 ? style.accent : pick < 0.8 ? style.detailLight : style.detailDark
    const edgeDist = Math.min(
      lx + 0.5,
      CHUNK_SIZE - (lx + 0.5),
      ly + 0.5,
      CHUNK_SIZE - (ly + 0.5),
    )
    const radius = P * Math.min(1.2 + rng() * 2.2, edgeDist * 0.85)
    const px = X(cx * CHUNK_SIZE + lx + 0.5)
    const py = Y(cz * CHUNK_SIZE + ly + 0.5)
    const alpha = 0.04 + rng() * 0.07
    const c = hexToRgb(hex)
    const gradient = ctx.createRadialGradient(px, py, 0, px, py, radius)
    gradient.addColorStop(0, rgbToCss(c, alpha))
    gradient.addColorStop(1, rgbToCss(c, 0))
    ctx.fillStyle = gradient
    ctx.fillRect(px - radius, py - radius, radius * 2, radius * 2)
  }
}

// ---------------------------------------------------------------------------
// 3. Roads
// ---------------------------------------------------------------------------

type CurbEdge = 'n' | 's' | 'w' | 'e'

function paintCurb(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  edge: CurbEdge,
  X: (wx: number) => number,
  Y: (wz: number) => number,
  P: number,
): void {
  const x0 = X(tx)
  const y0 = Y(ty)
  const strip = (fromOuter: number, depth: number, color: string) => {
    ctx.fillStyle = color
    if (edge === 'n') ctx.fillRect(x0, y0 + fromOuter * P, P, depth * P)
    else if (edge === 's') ctx.fillRect(x0, y0 + P - (fromOuter + depth) * P, P, depth * P)
    else if (edge === 'w') ctx.fillRect(x0 + fromOuter * P, y0, depth * P, P)
    else ctx.fillRect(x0 + P - (fromOuter + depth) * P, y0, depth * P, P)
  }
  strip(0, 0.22, rgbToCss(hexToRgb(ROAD_CURB)))
  strip(0.02, 0.05, rgbToCss(hexToRgb(ROAD_CURB_LIGHT)))
  strip(0.22, 0.07, rgbToCss(hexToRgb(ROAD_SHOULDER)))
}

function paintRoadWear(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  X: (wx: number) => number,
  Y: (wz: number) => number,
  P: number,
): void {
  const s = P / 16

  // Asphalt speckle / aggregate.
  if (hashUnit(tx, ty, 81) < 0.72) {
    const count = 1 + Math.floor(hashUnit(tx, ty, 82) * 3)
    for (let k = 0; k < count; k++) {
      const px = X(tx + 0.15 + hashUnit(tx, ty, 83 + k) * 0.7)
      const py = Y(ty + 0.15 + hashUnit(tx, ty, 86 + k) * 0.7)
      ctx.fillStyle = k % 2 === 0 ? 'rgba(18,14,26,0.32)' : 'rgba(196,186,200,0.16)'
      const size = Math.max(1, 1.5 * s)
      ctx.fillRect(px, py, size, size)
    }
  }

  // Branching asphalt crack.
  if (hashUnit(tx, ty, 88) < 0.2) {
    let cxT = tx + 0.2 + hashUnit(tx, ty, 89) * 0.3
    let cyT = ty + 0.2 + hashUnit(tx, ty, 90) * 0.6
    ctx.strokeStyle = 'rgba(16,12,22,0.55)'
    ctx.lineWidth = Math.max(1, 0.9 * s)
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(X(cxT), Y(cyT))
    for (let k = 0; k < 3; k++) {
      cxT = Math.min(tx + 0.92, Math.max(tx + 0.08, cxT + (hashUnit(tx, ty, 91 + k) - 0.5) * 0.5))
      cyT = Math.min(ty + 0.92, Math.max(ty + 0.08, cyT + (hashUnit(tx, ty, 94 + k) - 0.5) * 0.5))
      ctx.lineTo(X(cxT), Y(cyT))
    }
    ctx.stroke()
  }

  // Occasional repair patch.
  if (hashUnit(tx, ty, 97) < 0.1) {
    const px = X(tx + 0.12 + hashUnit(tx, ty, 98) * 0.2)
    const py = Y(ty + 0.12 + hashUnit(tx, ty, 99) * 0.2)
    ctx.fillStyle = 'rgba(24,20,32,0.35)'
    ctx.fillRect(px, py, P * (0.4 + hashUnit(tx, ty, 100) * 0.35), P * (0.28 + hashUnit(tx, ty, 101) * 0.3))
  }
}

function paintRoadDashes(
  ctx: CanvasRenderingContext2D,
  tx0: number,
  ty0: number,
  X: (wx: number) => number,
  Y: (wz: number) => number,
  P: number,
): void {
  const dashColor = rgbToCss(mixRgb(hexToRgb(ROAD_DASH), hexToRgb(ASPHALT), 0.42))
  ctx.fillStyle = dashColor
  for (const seg of roadSegments()) {
    if (seg.axis === 'h') {
      const zc = seg.az
      for (let tx = seg.tx1; tx <= seg.tx2; tx++) {
        if (tx < tx0 || tx >= tx0 + CHUNK_SIZE) continue
        const along = tx + 0.28
        if (dashBlockedByCrossing(seg, along)) continue
        ctx.fillRect(X(tx + 0.07), Y(zc - 0.07), 0.42 * P, 0.14 * P)
      }
    } else if (seg.axis === 'v') {
      const xc = seg.ax
      for (let ty = seg.ty1; ty <= seg.ty2; ty++) {
        if (ty < ty0 || ty >= ty0 + CHUNK_SIZE) continue
        const along = ty + 0.28
        if (dashBlockedByCrossing(seg, along)) continue
        ctx.fillRect(X(xc - 0.07), Y(ty + 0.07), 0.14 * P, 0.42 * P)
      }
    }
  }
}

function paintRoads(
  ctx: CanvasRenderingContext2D,
  cells: TileCell[],
  tx0: number,
  ty0: number,
  X: (wx: number) => number,
  Y: (wz: number) => number,
  P: number,
): void {
  // Asphalt fill for every road-mask tile (the mask already includes the
  // one-tile shoulder expansion from data/world.ts roadAt).
  for (let ly = 0; ly < CHUNK_SIZE; ly++) {
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const cell = cells[ly * CHUNK_SIZE + lx]
      if (cell.kind !== 'road') continue
      const tx = tx0 + lx
      const ty = ty0 + ly
      const tone = ASPHALT_TONES[hashInt(tx, ty, 51) % ASPHALT_TONES.length]
      ctx.fillStyle = rgbToCss(hexToRgb(tone))
      // +0.6px overlap prevents hairline seams between tone variants.
      ctx.fillRect(X(tx), Y(ty), P + 0.6, P + 0.6)
    }
  }

  // Wear + curbs. Curbs only where the neighbouring tile leaves the road
  // mask, which naturally outlines segments, junctions and end caps.
  for (let ly = 0; ly < CHUNK_SIZE; ly++) {
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const cell = cells[ly * CHUNK_SIZE + lx]
      if (cell.kind !== 'road') continue
      const tx = tx0 + lx
      const ty = ty0 + ly
      paintRoadWear(ctx, tx, ty, X, Y, P)
      if (terrain(tx, ty - 1) !== 'road') paintCurb(ctx, tx, ty, 'n', X, Y, P)
      if (terrain(tx, ty + 1) !== 'road') paintCurb(ctx, tx, ty, 's', X, Y, P)
      if (terrain(tx - 1, ty) !== 'road') paintCurb(ctx, tx, ty, 'w', X, Y, P)
      if (terrain(tx + 1, ty) !== 'road') paintCurb(ctx, tx, ty, 'e', X, Y, P)
    }
  }

  paintRoadDashes(ctx, tx0, ty0, X, Y, P)
}

// ---------------------------------------------------------------------------
// 4. Grain
// ---------------------------------------------------------------------------

function paintGrain(ctx: CanvasRenderingContext2D, texSize: number): void {
  const pattern = ctx.createPattern(getGrainCanvas(), 'repeat')
  if (!pattern) return
  ctx.save()
  ctx.globalAlpha = 0.5
  ctx.fillStyle = pattern
  ctx.fillRect(0, 0, texSize, texSize)
  ctx.restore()
}

// ---------------------------------------------------------------------------
// 5. Decals
// ---------------------------------------------------------------------------

function paintPebble(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  s: number,
  base: number,
  light: number,
  dark: number,
  seed: number,
): void {
  const ox = (hashUnit(seed, 1) - 0.5) * 2.4 * s
  const oy = (hashUnit(seed, 2) - 0.5) * 1.6 * s
  const r = (1.6 + hashUnit(seed, 3) * 1.4) * s
  ctx.fillStyle = rgbToCss(hexToRgb(dark), 0.35)
  ctx.beginPath()
  ctx.ellipse(px + ox + 0.8 * s, py + oy + 1.1 * s, r * 1.25, r * 0.85, 0, 0, TAU)
  ctx.fill()
  ctx.fillStyle = rgbToCss(hexToRgb(base))
  ctx.beginPath()
  ctx.ellipse(px + ox, py + oy, r, r * 0.72, 0, 0, TAU)
  ctx.fill()
  ctx.fillStyle = rgbToCss(hexToRgb(light), 0.75)
  ctx.beginPath()
  ctx.ellipse(px + ox - r * 0.3, py + oy - r * 0.28, r * 0.32, r * 0.2, 0, 0, TAU)
  ctx.fill()
}

function paintGroundCrack(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  X: (wx: number) => number,
  Y: (wz: number) => number,
  P: number,
  color: number,
  seedSalt: number,
): void {
  let cxT = tx + 0.2 + hashUnit(tx, ty, seedSalt) * 0.3
  let cyT = ty + 0.2 + hashUnit(tx, ty, seedSalt + 1) * 0.6
  ctx.strokeStyle = rgbToCss(hexToRgb(color), 0.5)
  ctx.lineWidth = Math.max(1, P / 16)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(X(cxT), Y(cyT))
  for (let k = 0; k < 4; k++) {
    cxT = Math.min(tx + 0.9, Math.max(tx + 0.1, cxT + (hashUnit(tx, ty, seedSalt + 2 + k) - 0.5) * 0.42))
    cyT = Math.min(ty + 0.9, Math.max(ty + 0.1, cyT + (hashUnit(tx, ty, seedSalt + 8 + k) - 0.5) * 0.42))
    ctx.lineTo(X(cxT), Y(cyT))
  }
  ctx.stroke()
}

function paintDrift(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  s: number,
  color: number,
  seed: number,
): void {
  const rx = (4 + hashUnit(seed, 4) * 5) * s
  const ry = (1.2 + hashUnit(seed, 5) * 1.6) * s
  ctx.fillStyle = rgbToCss(hexToRgb(color), 0.12)
  ctx.beginPath()
  ctx.ellipse(px, py, rx, ry, (hashUnit(seed, 6) - 0.5) * 0.5, 0, TAU)
  ctx.fill()
}

function paintMoss(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  s: number,
  color: number,
  seed: number,
): void {
  const r = (4 + hashUnit(seed, 7) * 5) * s
  const gradient = ctx.createRadialGradient(px, py, 0, px, py, r)
  const c = hexToRgb(color)
  gradient.addColorStop(0, rgbToCss(c, 0.26))
  gradient.addColorStop(1, rgbToCss(c, 0))
  ctx.fillStyle = gradient
  ctx.beginPath()
  ctx.arc(px, py, r, 0, TAU)
  ctx.fill()
}

function paintBiolume(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  s: number,
  seed: number,
): void {
  const color = hashUnit(seed, 8) < 0.5 ? 0x7ff0c8 : 0x67e8f9
  const c = hexToRgb(color)
  const halo = 3.2 * s
  ctx.fillStyle = rgbToCss(c, 0.14)
  ctx.beginPath()
  ctx.arc(px, py, halo, 0, TAU)
  ctx.fill()
  ctx.fillStyle = rgbToCss(c, 0.92)
  ctx.beginPath()
  ctx.arc(px, py, Math.max(1, 1.15 * s), 0, TAU)
  ctx.fill()
  if (hashUnit(seed, 9) < 0.55) {
    const dx = (hashUnit(seed, 10) - 0.5) * 7 * s
    const dy = (hashUnit(seed, 11) - 0.5) * 7 * s
    ctx.fillStyle = rgbToCss(c, 0.7)
    ctx.beginPath()
    ctx.arc(px + dx, py + dy, Math.max(0.8, 0.8 * s), 0, TAU)
    ctx.fill()
  }
}

function paintRipple(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  s: number,
  light: number,
  dark: number,
  seed: number,
): void {
  const offset = hashUnit(seed, 12) * 3 * s
  ctx.lineWidth = Math.max(1, 0.9 * s)
  for (let k = 0; k < 3; k++) {
    const r = (3.5 + k * 2.4) * s
    ctx.strokeStyle = rgbToCss(hexToRgb(dark), 0.22)
    ctx.beginPath()
    ctx.arc(px, py + offset + 1 * s, r, Math.PI * 1.04, Math.PI * 1.96)
    ctx.stroke()
    ctx.strokeStyle = rgbToCss(hexToRgb(light), 0.3)
    ctx.beginPath()
    ctx.arc(px, py + offset, r, Math.PI * 1.04, Math.PI * 1.96)
    ctx.stroke()
  }
}

function paintSaltCrystal(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  s: number,
  seed: number,
): void {
  const count = 2 + Math.floor(hashUnit(seed, 13) * 3)
  ctx.fillStyle = 'rgba(253,248,236,0.9)'
  for (let k = 0; k < count; k++) {
    const dx = (hashUnit(seed, 14 + k) - 0.5) * 7 * s
    const dy = (hashUnit(seed, 18 + k) - 0.5) * 7 * s
    const r = Math.max(1, (0.9 + hashUnit(seed, 22 + k) * 0.9) * s)
    ctx.beginPath()
    ctx.moveTo(px + dx, py + dy - r)
    ctx.lineTo(px + dx + r * 0.7, py + dy)
    ctx.lineTo(px + dx, py + dy + r)
    ctx.lineTo(px + dx - r * 0.7, py + dy)
    ctx.closePath()
    ctx.fill()
  }
}

function paintConcreteSeam(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  X: (wx: number) => number,
  Y: (wz: number) => number,
  P: number,
  seed: number,
): void {
  const horizontal = hashUnit(seed, 24) < 0.5
  const at = 0.25 + hashUnit(seed, 25) * 0.5
  ctx.lineWidth = Math.max(1, 1.1 * (P / 16))
  if (horizontal) {
    const y = Y(ty + at)
    ctx.strokeStyle = 'rgba(40,34,38,0.35)'
    ctx.beginPath()
    ctx.moveTo(X(tx + 0.05), y)
    ctx.lineTo(X(tx + 0.95), y)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(190,182,172,0.16)'
    ctx.beginPath()
    ctx.moveTo(X(tx + 0.05), y + 1)
    ctx.lineTo(X(tx + 0.95), y + 1)
    ctx.stroke()
  } else {
    const x = X(tx + at)
    ctx.strokeStyle = 'rgba(40,34,38,0.35)'
    ctx.beginPath()
    ctx.moveTo(x, Y(ty + 0.05))
    ctx.lineTo(x, Y(ty + 0.95))
    ctx.stroke()
    ctx.strokeStyle = 'rgba(190,182,172,0.16)'
    ctx.beginPath()
    ctx.moveTo(x + 1, Y(ty + 0.05))
    ctx.lineTo(x + 1, Y(ty + 0.95))
    ctx.stroke()
  }
}

function paintWaterSilt(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  X: (wx: number) => number,
  Y: (wz: number) => number,
  P: number,
): void {
  if (hashUnit(tx, ty, 120) > 0.35) return
  const s = P / 16
  ctx.strokeStyle = 'rgba(214,232,226,0.14)'
  ctx.lineWidth = Math.max(1, 0.8 * s)
  const py = Y(ty + 0.3 + hashUnit(tx, ty, 121) * 0.4)
  const x0 = X(tx + 0.15)
  const x1 = X(tx + 0.85)
  ctx.beginPath()
  ctx.moveTo(x0, py)
  ctx.quadraticCurveTo((x0 + x1) / 2, py + 1.6 * s, x1, py)
  ctx.stroke()
}

function paintLandDecal(
  ctx: CanvasRenderingContext2D,
  cell: TileCell,
  tx: number,
  ty: number,
  X: (wx: number) => number,
  Y: (wz: number) => number,
  P: number,
  detail: number,
): void {
  const style = ZONE_STYLES[cell.zone]
  const density = Math.min(0.95, 0.58 * style.decal * detail)
  // Tile-scale gate driven by the simulation noise field.
  if (tileNoise01(tx, ty, 41) > density) return

  const seed = hashInt(tx, ty, 70)
  const px = X(tx + 0.18 + hashUnit(tx, ty, 71) * 0.64)
  const py = Y(ty + 0.18 + hashUnit(tx, ty, 72) * 0.64)
  const s = P / 16
  const roll = hashUnit(tx, ty, 92)

  switch (cell.zone) {
    case 'flats':
      if (roll < 0.45) {
        paintPebble(ctx, px, py, s, style.ramp[2], style.detailLight, style.detailDark, seed)
      } else if (roll < 0.7) {
        paintGroundCrack(ctx, tx, ty, X, Y, P, style.detailDark, 130)
      } else {
        paintDrift(ctx, px, py, s, style.detailLight, seed)
      }
      break
    case 'ruins':
      if (roll < 0.32) {
        paintConcreteSeam(ctx, tx, ty, X, Y, P, seed)
      } else if (roll < 0.58) {
        paintPebble(ctx, px, py, s, style.ramp[3], style.detailLight, style.detailDark, seed)
      } else if (roll < 0.78) {
        paintGroundCrack(ctx, tx, ty, X, Y, P, style.detailDark, 140)
      } else {
        paintDrift(ctx, px, py, s, RUST, seed)
      }
      break
    case 'dunes':
      if (roll < 0.5) {
        paintRipple(ctx, px, py, s, style.detailLight, style.detailDark, seed)
      } else if (roll < 0.75) {
        paintPebble(ctx, px, py, s, style.ramp[2], style.detailLight, style.detailDark, seed)
      } else {
        paintDrift(ctx, px, py, s, style.detailLight, seed)
      }
      break
    case 'canopy':
      if (roll < 0.38) {
        paintMoss(ctx, px, py, s, style.accent, seed)
      } else if (roll < 0.68) {
        paintBiolume(ctx, px, py, s, seed)
      } else if (roll < 0.85) {
        paintGroundCrack(ctx, tx, ty, X, Y, P, style.detailDark, 150)
      } else {
        paintPebble(ctx, px, py, s, style.ramp[3], style.detailLight, style.detailDark, seed)
      }
      break
    case 'coast':
      if (roll < 0.4) {
        paintRipple(ctx, px, py, s, style.detailLight, style.detailDark, seed)
      } else if (roll < 0.7) {
        paintPebble(ctx, px, py, s, style.ramp[4], style.detailLight, style.detailDark, seed)
      } else {
        paintDrift(ctx, px, py, s, style.detailLight, seed)
      }
      break
    case 'strand':
      if (roll < 0.4) {
        paintSaltCrystal(ctx, px, py, s, seed)
      } else if (roll < 0.7) {
        paintGroundCrack(ctx, tx, ty, X, Y, P, style.detailDark, 160)
      } else {
        paintDrift(ctx, px, py, s, style.detailLight, seed)
      }
      break
  }
}

function paintDecals(
  ctx: CanvasRenderingContext2D,
  cells: TileCell[],
  tx0: number,
  ty0: number,
  X: (wx: number) => number,
  Y: (wz: number) => number,
  P: number,
  detail: number,
): void {
  for (let ly = 0; ly < CHUNK_SIZE; ly++) {
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const cell = cells[ly * CHUNK_SIZE + lx]
      const tx = tx0 + lx
      const ty = ty0 + ly
      if (cell.kind === 'road') continue
      if (cell.kind === 'water') {
        paintWaterSilt(ctx, tx, ty, X, Y, P)
        continue
      }
      paintLandDecal(ctx, cell, tx, ty, X, Y, P, detail)
    }
  }
}

// ---------------------------------------------------------------------------
// Shared tileable micro-detail (bump) texture
// ---------------------------------------------------------------------------

/**
 * Paint a seamlessly tileable grayscale height/grit map shared by every
 * chunk material as its bump map. The per-chunk colour maps carry the large
 * features; this one supplies crisp close-range surface relief without
 * multiplying texture memory across 80 chunks.
 */
export function paintDetailCanvas(ctx: CanvasRenderingContext2D, size: number): void {
  const image = ctx.createImageData(size, size)
  const data = image.data

  // Periodic value noise: lattice cells wrap with `period`, so the result
  // tiles exactly. Three octaves give coarse grit + fine grain.
  const octaves: ReadonlyArray<{ period: number; weight: number; seed: number }> = [
    { period: 8, weight: 0.5, seed: 201 },
    { period: 24, weight: 0.32, seed: 202 },
    { period: 72, weight: 0.18, seed: 203 },
  ]
  const lattice = (ix: number, iy: number, period: number, seed: number): number =>
    hashInt(((ix % period) + period) % period, ((iy % period) + period) % period, seed) / 4294967296

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let height = 0.5
      for (const oct of octaves) {
        const gx = (x / size) * oct.period
        const gy = (y / size) * oct.period
        const x0 = Math.floor(gx)
        const y0 = Math.floor(gy)
        const fx = gx - x0
        const fy = gy - y0
        const sx = fx * fx * (3 - 2 * fx)
        const sy = fy * fy * (3 - 2 * fy)
        const n00 = lattice(x0, y0, oct.period, oct.seed)
        const n10 = lattice(x0 + 1, y0, oct.period, oct.seed)
        const n01 = lattice(x0, y0 + 1, oct.period, oct.seed)
        const n11 = lattice(x0 + 1, y0 + 1, oct.period, oct.seed)
        const top = n00 + (n10 - n00) * sx
        const bottom = n01 + (n11 - n01) * sx
        const n = top + (bottom - top) * sy
        height += (n - 0.5) * oct.weight
      }
      const v = Math.max(0, Math.min(255, Math.round(128 + (height - 0.5) * 220)))
      const i = (y * size + x) * 4
      data[i] = v
      data[i + 1] = v
      data[i + 2] = v
      data[i + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)

  // Sparse wrapped pebble bumps; each dot is drawn at all nine wrap
  // positions so dots near an edge continue on the opposite side.
  const rng = mulberry32(909)
  for (let k = 0; k < 260; k++) {
    const x = rng() * size
    const y = rng() * size
    const r = 1 + rng() * 2.6
    for (let ox = -size; ox <= size; ox += size) {
      for (let oy = -size; oy <= size; oy += size) {
        const px = x + ox
        const py = y + oy
        if (px + r < 0 || px - r > size || py + r < 0 || py - r > size) continue
        const g = ctx.createRadialGradient(px, py, 0, px, py, r * 1.8)
        g.addColorStop(0, 'rgba(255,255,255,0.55)')
        g.addColorStop(1, 'rgba(128,128,128,0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(px, py, r * 1.8, 0, TAU)
        ctx.fill()
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

/**
 * Paint one chunk's complete ground texture. `cx`/`cz` are chunk indices
 * (see chunkKey/chunkTileRange). The caller owns the canvas/context.
 */
export function paintChunk(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cz: number,
  options: PaintChunkOptions = {},
): void {
  const texSize = options.texSize ?? CHUNK_TEX_SIZE
  const detail = options.detail ?? 1
  const P = texSize / CHUNK_SIZE
  const tx0 = cx * CHUNK_SIZE
  const ty0 = cz * CHUNK_SIZE
  const X = (wx: number) => (wx - tx0) * P
  const Y = (wz: number) => (wz - ty0) * P

  const cells = buildTileGrid(tx0, ty0)
  paintField(ctx, cells, tx0, ty0, texSize)
  paintWashes(ctx, cells, cx, cz, X, Y, P, detail)
  paintRoads(ctx, cells, tx0, ty0, X, Y, P)
  paintGrain(ctx, texSize)
  paintDecals(ctx, cells, tx0, ty0, X, Y, P, detail)
}
