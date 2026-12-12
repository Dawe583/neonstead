import { HEIGHT, WIDTH, ZONES, type Zone } from '../data/world'
import type { Bounds, hudLayout } from './hudLayout'

type Hud = ReturnType<typeof hudLayout>
const zoneCount = Object.keys(ZONES).length
const pad = (n: number) => String(n).padStart(2, '0')

export function sectorProgress(discovered: readonly Zone[]) {
  return `${pad(discovered.length)} / ${pad(zoneCount)}`
}

function fitMap(x: number, y: number, width: number, height: number) {
  const scale = Math.min(width / WIDTH, height / HEIGHT)
  const w = WIDTH * scale, h = HEIGHT * scale
  return { x: x + (width - w) / 2, y, w, h }
}

// Laying out the *whole* expanded rail, not just its background, keeps the
// third row of beacons clear of the crew card even in a short window.
export function sectorCard({ map, crew }: Hud, count: number) {
  const available = crew.y - map.y - 12
  const roadHeight = count ? 21 + Math.ceil(count / 2) * 40 : 0
  const inline = count > 0 && available >= 228 + roadHeight
  const space = inline ? roadHeight : 0
  const terrain = fitMap(map.x + 12, map.y + 42, map.w - 24, Math.min(152, available - 126 - space))
  const legend = { x: map.x + 12, y: terrain.y + terrain.h + 7, w: map.w - 24, h: 31 }
  const open = { x: legend.x, y: legend.y + legend.h + 4, w: legend.w, h: 30 }
  const routesY = open.y + open.h + 21
  const routes = inline ? twoColumns(count, open.x, routesY, open.w, 34, 6) : []
  const card = { ...map, h: open.y + open.h + 12 + space - map.y }
  return { card, terrain, legend, open, routes }
}

function twoColumns(count: number, x: number, y: number, width: number, h: number, gap: number): Bounds[] {
  const w = (width - gap) / 2
  return Array.from({ length: count }, (_, i) => ({
    x: x + i % 2 * (w + gap), y: y + Math.floor(i / 2) * (h + gap), w, h,
  }))
}

/** Scale from CSS pixels, not the small gameplay HUD. Narrow phones place
 * destinations below the terrain. Short landscape windows use two panes. */
export function sectorAtlas({ w, h, scale }: Hud, ratio: number, count: number) {
  const side = w / h >= 1.15 && w * scale / ratio >= 520
  const u = Math.min(ratio / scale, w / (side ? 520 : 320), h / (side ? 320 : 520))
  const width = Math.min(w - 16 * u, (side && count ? 850 : 500) * u)
  const height = h - 16 * u
  const x = (w - width) / 2
  const inner = width - 24 * u
  const split = side && count > 0
  const roadWidth = split ? Math.max(256 * u, inner * .44) : inner
  const mapWidth = split ? inner - roadWidth - 14 * u : inner
  const row = h / u < 400 ? 44 : 52
  const roadHeight = (count ? 58 + Math.ceil(count / 2) * (row + 6) - 6 : 25) * u
  const mapHeight = height - 72 * u - (split ? 0 : roadHeight) - 46 * u
  const terrain = fitMap(x + 12 * u, 0, mapWidth, mapHeight)
  const body = Math.max(terrain.h + 46 * u, split ? roadHeight : 0)
  const total = body + 72 * u + (split ? 0 : roadHeight)
  const y = (h - total) / 2
  const frame = { x, y, w: width, h: total }
  const close = { x: x + width - 54 * u, y: y + 7 * u, w: 44 * u, h: 44 * u }
  const top = y + 60 * u
  terrain.y = top + (body - terrain.h - 46 * u) / 2
  const legend = { x: x + 12 * u, y: terrain.y + terrain.h + 6 * u, w: mapWidth, h: 35 * u }
  const road = { x: x + width - roadWidth - 12 * u, y: split ? top + (body - roadHeight) / 2 : top + body, w: roadWidth, h: roadHeight }
  const routes = twoColumns(count, road.x, road.y + 58 * u, road.w, row * u, 6 * u)
  return { frame, close, terrain, legend, road, routes, u }
}
