import { bevelWeights, sunShadowOffset } from '../scenes/depth'
import { AO_COLOR } from '../scenes/d275/ao'
import { rgba } from '../scenes/pixels'
import type { Bounds, hudLayout } from './hudLayout'

/**
 * Fixed early-afternoon HUD sun. UI depth is baked once instead of following
 * game time, so HUD cells stay stable while sharing the world's sun vector:
 * shadows fall south-east, top/west lips catch light, south/east edges shade.
 */
export const HUD_SUN_MINUTES = 780
const hudSun = sunShadowOffset(HUD_SUN_MINUTES)
const hudWeights = bevelWeights(HUD_SUN_MINUTES)
const RIM_COLOR = 0xfff4e0
const clamp01 = (v: number) => Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0

/** Integer, sun-aligned contact shadow offset in HUD units. */
export const hudShadowOffset = {
  dx: Math.max(1, Math.round(hudSun.dx * 2 + 1)),
  dy: Math.max(1, Math.round(hudSun.dy * 2 + 1)),
}

export type DepthRect = Bounds & { color: string }

/**
 * Disjoint, bounded-alpha 2.75D bevel rects for a raised chamfered card:
 * sunlit top/west lip, shaded south/east edge, and a soft contact AO band
 * just inside the lower rim. Intended to be painted inside the card's clip.
 */
export function raisedDepthRects(box: Bounds, cut = 0, strength = 1): DepthRect[] {
  const s = clamp01(strength)
  const X = Math.round(box.x), Y = Math.round(box.y)
  const W = Math.round(box.w), H = Math.round(box.h)
  if (s <= 0 || W < 8 || H < 8) return []
  const c = Math.round(Math.max(0, Math.min(cut, W / 5, H / 3)))
  const inset = c + 2
  const lipW = W - inset * 2
  const lipH = H - inset * 2
  const rects: DepthRect[] = []
  if (lipW > 2) {
    rects.push({ x: X + inset, y: Y + 1, w: lipW, h: 1, color: rgba(RIM_COLOR, .16 * s * hudWeights.top) })
    rects.push({ x: X + inset, y: Y + H - 2, w: lipW, h: 1, color: rgba(AO_COLOR, .24 * s) })
    rects.push({ x: X + inset + 1, y: Y + H - 3, w: lipW - 2, h: 1, color: rgba(AO_COLOR, .1 * s) })
  }
  if (lipH > 2) {
    rects.push({ x: X + 1, y: Y + inset, w: 1, h: lipH, color: rgba(RIM_COLOR, .1 * s * hudWeights.left) })
    rects.push({ x: X + W - 2, y: Y + inset, w: 1, h: lipH, color: rgba(AO_COLOR, .2 * s / hudWeights.right) })
  }
  return rects
}

/** Inverse bevel for a sunken map/terrain well: AO on top/west, lit lower/east lip. */
export function recessedDepthRects(box: Bounds, strength = 1): DepthRect[] {
  const s = clamp01(strength)
  const X = Math.round(box.x), Y = Math.round(box.y)
  const W = Math.round(box.w), H = Math.round(box.h)
  if (s <= 0 || W < 6 || H < 6) return []
  return [
    { x: X, y: Y, w: W, h: 1, color: rgba(AO_COLOR, .3 * s) },
    { x: X, y: Y + 1, w: W, h: 1, color: rgba(AO_COLOR, .14 * s) },
    { x: X, y: Y + 2, w: 1, h: H - 3, color: rgba(AO_COLOR, .18 * s) },
    { x: X, y: Y + H - 1, w: W, h: 1, color: rgba(RIM_COLOR, .14 * s * hudWeights.top) },
    { x: X + W - 1, y: Y + 2, w: 1, h: H - 3, color: rgba(RIM_COLOR, .09 * s * hudWeights.right) },
  ]
}

/** Geometry is in HUD units; Phaser's text texture is in backing-store pixels. */
export function fieldLayout(layout: ReturnType<typeof hudLayout>, pixelRatio: number, preset: number, portrait: boolean) {
  const { w, h, scale, mission, map, crew, pack } = layout
  const unit = pixelRatio / scale
  const short = h / unit < 450
  const lane = map.x - mission.x - mission.w - 24
  const stacked = !short && lane / unit < 350
  const width = Math.min(560 * unit, stacked ? w - 24 * unit : lane)
  const x = (w - width) / 2
  // On phones, move above the side menus rather than squeezing between them.
  const bottom = (stacked ? crew.y : pack.y) - 12
  const padding = (short ? 9 : 13) * unit
  const header = (stacked ? 54 : short ? 34 : 40) * unit
  const inset = portrait && width / unit >= 390 ? 57 * unit : 0
  const font = Math.round(Math.max(12, (short ? 13 : 15) + (preset - 100) / 10) * pixelRatio)
  const spacing = Math.round((short ? 3 : 4) * pixelRatio)
  const wrapWidth = Math.floor((width - padding * 2 - inset) * scale) - font
  const available = (bottom - h / 2 - 7 * unit - header - padding) * scale
  const promptWidth = Math.min(lane, 390 * unit)
  const action = { x: (w - promptWidth) / 2, y: 76, w: promptWidth, h: 44 * unit }
  return { action, unit, scale, short, stacked, x, width, bottom, padding, header, inset, font, spacing, wrapWidth, available, promptWidth }
}

/** Even a long unbroken export filename must stay inside the radio card. */
export function fieldRows(text: string, width: number, measure: (value: string) => number) {
  const rows: string[] = []
  for (const paragraph of text.split(/\r?\n/)) {
    let line = ''
    for (const word of paragraph.trim().split(/\s+/)) {
      const next = line ? line + ' ' + word : word
      if (measure(next) <= width) {
        line = next
        continue
      }
      if (line) rows.push(line)
      line = word
      if (measure(word) <= width) continue
      line = ''
      for (const char of word) {
        if (line && measure(line + char) > width) {
          rows.push(line)
          line = ''
        }
        line += char
      }
    }
    rows.push(line)
  }
  return rows
}

export function fieldPage(f: ReturnType<typeof fieldLayout>, rows: string[], lineHeight: number, page: number) {
  const capacity = Math.max(1, Math.floor((f.available + f.spacing) / (lineHeight + f.spacing)))
  const pages = Math.ceil(rows.length / capacity)
  const index = Math.min(page, pages - 1)
  // Reserve the same space on every page, including the last, to keep controls stationary.
  const body = Math.min(capacity, rows.length) * (lineHeight + f.spacing) - f.spacing
  const y = f.bottom - f.header - f.padding - body / f.scale
  return { y, pages, index, text: rows.slice(index * capacity, (index + 1) * capacity).join('\n') }
}
