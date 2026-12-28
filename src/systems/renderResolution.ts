/** Native 2x HiDPI backing-store ceiling; higher device ratios add fill cost without sharper pixels. */
export const MAX_RENDER_PIXEL_RATIO = 2
export const MIN_RENDER_PIXEL_RATIO = 1

const LOW_FRAME_MS = 3000
const HEALTHY_FPS = 55

const clampCap = (cap: number) => clampFinite(cap, MIN_RENDER_PIXEL_RATIO, MAX_RENDER_PIXEL_RATIO, MAX_RENDER_PIXEL_RATIO)

function clampFinite(value: number, lo: number, hi: number, fallback: number) {
  return Number.isFinite(value) ? Math.max(lo, Math.min(hi, value)) : fallback
}

/** Player quality override: fast=1x, sharp=2x HiDPI, auto=adaptive (0). */
export function qualityResolutionCap(quality: string) {
  return quality === 'fast' ? MIN_RENDER_PIXEL_RATIO : quality === 'sharp' ? MAX_RENDER_PIXEL_RATIO : 0
}

/** Backing-store pixel ratio for a CSS viewport, preserving native 2x HiDPI sharpness. */
export function deviceRenderRatio(devicePixelRatio: number, cap = MAX_RENDER_PIXEL_RATIO) {
  const dpr = clampFinite(devicePixelRatio, MIN_RENDER_PIXEL_RATIO, 4, MIN_RENDER_PIXEL_RATIO)
  return Math.min(clampCap(cap), dpr)
}

/**
 * One-way adaptive cap: keeps the sharper backing store while frame production
 * is healthy, then falls back to 1.0 after LOW_FRAME_MS of sustained low FPS.
 */
export function nextRenderResolutionCap(currentCap: number, fps: number, lowMs: number, sampleMs: number) {
  const cap = clampCap(currentCap)
  if (cap <= MIN_RENDER_PIXEL_RATIO) return { cap: MIN_RENDER_PIXEL_RATIO, lowMs: 0 }
  if (fps >= HEALTHY_FPS) return { cap, lowMs: 0 }
  const nextLowMs = lowMs + (Number.isFinite(sampleMs) ? Math.max(0, sampleMs) : 0)
  if (nextLowMs >= LOW_FRAME_MS) return { cap: MIN_RENDER_PIXEL_RATIO, lowMs: 0 }
  return { cap, lowMs: nextLowMs }
}
