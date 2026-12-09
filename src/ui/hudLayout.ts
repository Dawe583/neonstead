export type Bounds = { x: number; y: number; w: number; h: number }

export function hudLayout(width: number, height: number) {
  const scale = Math.min(width / 1024, height / 648)
  const w = Math.ceil(width / scale)
  const h = Math.ceil(height / scale)
  return {
    scale, w, h,
    mission: { x: 20, y: 78, w: 232, h: 284 },
    vitals: { x: 20, y: h - 174, w: 232, h: 154 },
    crew: { x: w - 252, y: h - 234, w: 232, h: 214 },
    map: { x: w - 252, y: 78, w: 232, h: 221 },
    pack: { x: w / 2 - 246, y: h - 112, w: 492, h: 92 },
  }
}

export function contains(box: Bounds, x: number, y: number) {
  return x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h
}

export type Overlay = 'title' | 'confirm' | 'pause' | 'skills' | 'plans' | 'ending'

export function escapeOverlay(overlay?: Overlay): Overlay | undefined {
  if (overlay === 'confirm') return 'title'
  if (overlay === 'title' || overlay === 'ending') return overlay
  return overlay ? undefined : 'pause'
}
