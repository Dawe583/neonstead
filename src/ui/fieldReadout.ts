import type { Bounds, hudLayout } from './hudLayout'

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

// The room camera is centered, unrotated and pixel-rounded. During resize
// its preRender matrix can still belong to the previous viewport.
export function guideCoversProp(
  guide: Bounds, scale: number, prop: Bounds,
  camera: { width: number; height: number; zoom: number; scrollX: number; scrollY: number },
) {
  const { width, height, zoom, scrollX, scrollY } = camera
  const left = Math.round(width / 2) + (prop.x - Math.floor(scrollX) - width / 2) * zoom
  const top = Math.round(height / 2) + (prop.y - Math.floor(scrollY) - height / 2) * zoom
  // Include the guide panel's one-unit outline and its offset shadow.
  return (guide.x - 1) * scale < left + prop.w * zoom && (guide.x + guide.w + 3) * scale > left
    && (guide.y - 1) * scale < top + prop.h * zoom && (guide.y + guide.h + 4) * scale > top
}
