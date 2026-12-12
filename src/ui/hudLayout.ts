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
  return {
    scale, w, h,
    mission: { x: 20, y: 78, w: 232, h: 284 },
    vitals: { x: 20, y: h - 174, w: 232, h: 154 },
    crew: { x: w - 252, y: h - 234, w: 232, h: 214 },
    map: { x: w - 252, y: 78, w: 232, h: 252 },
    pack: { x: w / 2 - 246, y: h - 112, w: 492, h: 92 },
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
