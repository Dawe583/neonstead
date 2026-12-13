export type Bounds = { x: number; y: number; w: number; h: number }

// HUD panels target a compact physical size (like a native PC game's UI) instead of
// a constant fraction of the screen, leaving most of the world visible. `dpr` converts
// game units (device pixels) to CSS size.
export const collapsiblePanelIds = ['mission', 'vitals', 'crew', 'map', 'pack'] as const

export function initialCollapsedPanels(serialized: string | null) {
  if (serialized === null) return new Set<string>(collapsiblePanelIds)
  try {
    const stored = JSON.parse(serialized)
    return new Set<string>(Array.isArray(stored.collapsed) ? stored.collapsed : collapsiblePanelIds)
  } catch {
    return new Set<string>()
  }
}

export function hudLayout(width: number, height: number, dpr = 1, interfaceScale = 100) {
  const fit = Math.min(width / 1024, height / 648)
  const target = Math.min(1, Math.max(.6, height / dpr / 1250)) * dpr
  const scale = Math.min(fit, target) * interfaceScale / 100
  const w = Math.ceil(width / scale)
  const h = Math.ceil(height / scale)
  const mission = { x: 20, y: 78, w: 232, h: 284 }
  const map = { x: w - 252, y: 78, w: 232, h: 252 }
  // At 120% the pack can cover both training buttons. Give it its own
  // row when there's room for a radio message below the player (104 CSS
  // pixels including header and padding); otherwise fit it between the rails.
  const gap = 12
  const lane = map.x - mission.x - mission.w - 2 * gap
  const packY = h - 112
  const crewHeight = 214
  const separate = lane < 492 && packY - 2 * gap - crewHeight - h / 2 >= 104 * dpr / scale
  const bottom = separate ? packY - gap : h - 20
  const packWidth = separate ? 492 : Math.min(492, lane)
  return {
    scale, w, h, mission, map,
    vitals: { x: mission.x, y: bottom - 154, w: mission.w, h: 154 },
    crew: { x: map.x, y: bottom - crewHeight, w: map.w, h: crewHeight },
    pack: { x: (w - packWidth) / 2, y: packY, w: packWidth, h: 92 },
    objectiveArea: { x: 270, y: 82, w: w - 540, h: h - 382 },
  }
}

export function routeMarkerLegend() {
  return '!SIGN +CARE *CACHE'
}

export function patrolMarker(careReady: number, careActive: number, cacheOpen = 0) {
  return careActive ? '!' : careReady ? '+' : cacheOpen ? '*' : ''
}

export function contains(box: Bounds, x: number, y: number) {
  return x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h
}

export type Overlay = 'title' | 'confirm' | 'pause' | 'skills' | 'plans' | 'ending' | 'settings' | 'saves' | 'journal' | 'atlas'

export function escapeOverlay(overlay?: Overlay): Overlay | undefined {
  if (overlay === 'confirm') return 'title'
  if (overlay === 'settings' || overlay === 'saves' || overlay === 'journal') return 'pause'
  if (overlay === 'title' || overlay === 'ending') return overlay
  return overlay ? undefined : 'pause'
}

export function escapeAction(overlay: Overlay | undefined, hasFieldMessage: boolean) {
  return !overlay && hasFieldMessage ? 'dismiss' : escapeOverlay(overlay)
}

export function objectiveIndicator(area: Bounds, x: number, y: number) {
  const cx = area.x + area.w / 2
  const cy = area.y + area.h / 2
  const dx = x - cx, dy = y - cy
  const edge = Math.max(Math.abs(dx) / (area.w / 2), Math.abs(dy) / (area.h / 2))
  if (edge <= 1) return
  const length = Math.hypot(dx, dy)
  return { x: cx + dx / edge, y: cy + dy / edge, ux: dx / length, uy: dy / length }
}
