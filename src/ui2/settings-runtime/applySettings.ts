/**
 * Runtime application of `Settings` to CSS variables, motion attributes,
 * renderer pixel ratio and audio bridge.
 *
 * Pure resolvers are separated from the DOM/renderer/audio side effects so the
 * decision logic is unit-testable in node and the wiring is testable in jsdom.
 */
import { useEffect } from 'react'
import {
  MAX_RENDER_PIXEL_RATIO,
  deviceRenderRatio,
  qualityResolutionCap,
} from '../../systems/renderResolution'
import { reducedMotionActive, type MotionSetting, type QualitySetting, type Settings } from '../../systems/settings'

export const HUD_SCALE_VAR = '--n3d-hud-scale'
export const MOTION_ATTR = 'data-n3d-motion'
export const QUALITY_ATTR = 'data-n3d-quality'

export interface AudioSettingsTarget {
  setVolume(volume: number): void
  setMusicVolume?(volume: number): void
  setEffectsVolume?(volume: number): void
}

export interface RendererPixelRatioTarget {
  setPixelRatio(ratio: number): void
}

export interface ApplySettingsContext {
  /** Root element receiving CSS vars and data attributes (default: documentElement). */
  root?: HTMLElement | null
  renderer?: RendererPixelRatioTarget | null
  audio?: AudioSettingsTarget | null
  /** Media query result used for `motion: 'auto'`. */
  media?: { matches: boolean } | null
  /** Overrides `window.devicePixelRatio` (default: 1). */
  devicePixelRatio?: number
}

export interface AppliedSettings {
  hudScale: number
  cssVars: Readonly<Record<string, string>>
  motion: 'on' | 'off'
  quality: QualitySetting
  dprCap: number
  pixelRatio: number | null
  audioSynced: boolean
}

type SettingsSlice = Pick<Settings, 'hudScale' | 'quality' | 'motion' | 'volume' | 'musicVolume' | 'effectsVolume'>

/** CSS custom properties derived from the HUD scale (80/100/120 -> 0.8/1/1.2). */
export function settingsCssVars(s: Pick<Settings, 'hudScale'>): Record<string, string> {
  const scale = s?.hudScale === 80 || s?.hudScale === 120 ? s.hudScale : 100
  return { [HUD_SCALE_VAR]: String(scale / 100) }
}

/** Resolve `motion` including the OS `prefers-reduced-motion` signal for 'auto'. */
export function resolveMotion(
  motion: MotionSetting,
  media?: { matches: boolean } | null,
): 'on' | 'off' {
  return reducedMotionActive(motion, media ?? undefined) ? 'on' : 'off'
}

/** DPR cap selected by quality: fast = 1x, sharp = 2x, auto = adaptive 2x ceiling. */
export function qualityDprCap(quality: QualitySetting): number {
  const cap = qualityResolutionCap(quality)
  return cap > 0 ? cap : MAX_RENDER_PIXEL_RATIO
}

/** Final backing-store pixel ratio for a device ratio and quality setting. */
export function resolvePixelRatio(
  quality: QualitySetting,
  devicePixelRatio = 1,
  adaptiveCap = MAX_RENDER_PIXEL_RATIO,
): number {
  const cap = qualityDprCap(quality) === 1 ? 1 : adaptiveCap
  return deviceRenderRatio(devicePixelRatio, cap)
}

/** Pure resolution of all derived settings effects (no DOM/audio side effects). */
export function resolveAppliedSettings(s: SettingsSlice, ctx: ApplySettingsContext = {}): AppliedSettings {
  const cssVars = settingsCssVars(s)
  const motion = resolveMotion(s.motion, ctx.media)
  const quality: QualitySetting = s.quality === 'fast' || s.quality === 'sharp' || s.quality === 'auto'
    ? s.quality
    : 'auto'
  const dprCap = qualityDprCap(quality)
  const deviceRatio = Number.isFinite(ctx.devicePixelRatio)
    ? ctx.devicePixelRatio!
    : (typeof window !== 'undefined' && Number.isFinite(window.devicePixelRatio) ? window.devicePixelRatio : 1)
  const adaptiveCap = quality === 'fast' ? 1 : MAX_RENDER_PIXEL_RATIO
  const pixelRatio = deviceRenderRatio(deviceRatio, adaptiveCap)
  return {
    hudScale: s.hudScale === 80 || s.hudScale === 120 ? s.hudScale : 100,
    cssVars,
    motion,
    quality,
    dprCap,
    pixelRatio,
    audioSynced: Boolean(ctx.audio),
  }
}

/**
 * Apply settings to the DOM root, renderer and audio bridge.
 * Safe in node (no document), jsdom and browsers; missing targets are skipped.
 */
export function applySettings(s: SettingsSlice, ctx: ApplySettingsContext = {}): AppliedSettings {
  const { cssVars, motion, quality, dprCap, pixelRatio, hudScale } = resolveAppliedSettings(s, ctx)
  const root = ctx.root ?? (typeof document !== 'undefined' ? document.documentElement : null)
  if (root) {
    try {
      for (const [name, value] of Object.entries(cssVars)) root.style.setProperty(name, value)
      root.setAttribute(MOTION_ATTR, motion)
      root.setAttribute(QUALITY_ATTR, quality)
    } catch { /* detached or read-only element */ }
  }

  if (ctx.renderer && pixelRatio != null) {
    try {
      ctx.renderer.setPixelRatio(pixelRatio)
    } catch { /* renderer already disposed */ }
  }

  let audioSynced = false
  if (ctx.audio) {
    try {
      ctx.audio.setVolume(s.volume)
      ctx.audio.setMusicVolume?.(s.musicVolume)
      ctx.audio.setEffectsVolume?.(s.effectsVolume)
      audioSynced = true
    } catch { /* audio bridge unavailable */ }
  }

  return { hudScale, cssVars, motion, quality, dprCap, pixelRatio, audioSynced }
}

/** React helper applying `settings` whenever it or the runtime context changes. */
export function useSettingsRuntime(settings: SettingsSlice, ctx: ApplySettingsContext = {}): AppliedSettings {
  useEffect(() => {
    applySettings(settings, ctx)
    // Context targets are expected to be stable refs supplied by App/Engine.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings, ctx.root, ctx.renderer, ctx.audio, ctx.media?.matches, ctx.devicePixelRatio])
  return resolveAppliedSettings(settings, ctx)
}
