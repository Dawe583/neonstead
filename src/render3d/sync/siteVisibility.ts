/**
 * Pure state-driven visibility selectors for expedition sites and the eight
 * colony decorations (W17). No THREE objects, DOM or State mutation here.
 *
 * Keys use the L10/L11 renderer convention `site:<id>` so World3D can apply
 * the result directly to layer roots and their `anchor-glow` / `anchor-beacon`
 * children. Values are simulation-independent (0..1 intensities).
 */
import {
  DECORATIONS,
  DECORATION_VARIANTS,
  decorationOrder,
  decorationVariantOrder,
  type DecorationId,
  type DecorationVariantId,
} from '../../data/colony'
import { CACHE_LOCKS, SITES, siteIds, type SiteId } from '../../data/expedition'
import { zoneAt } from '../../data/world'
import {
  TILE,
  cacheLockOpen,
  decorationVariant,
  type State,
} from '../../systems/state'
import { decorationLightScale, weatherAt, type Weather } from '../../systems/weather'

export type SiteStatus = 'unseen' | 'charted' | 'recovered'

export interface SiteVisibility {
  id: SiteId
  /** Renderer root key (`site:<id>`). */
  key: `site:${SiteId}`
  status: SiteStatus
  /** Revealed once the site's zone is discovered or the site has a journal record. */
  visible: boolean
  zoneDiscovered: boolean
  /** 0..1 status glow applied to the site's light/beacon anchors. */
  glow: number
  /** Field-record lectern pool intensity (expeditionArt.drawFieldRecords). */
  recordGlow: number
  /** Cache marker pool intensity (0.26 charted, 0.18 recovered). */
  cacheGlow: number
  /** True only for a charted site whose cache lock is currently open. */
  cacheReady: boolean
}

export interface DecorVisibility {
  id: DecorationId
  key: `decor:${DecorationId}`
  visible: boolean
  built: boolean
  variant: DecorationVariantId
  /** Exact palette for the active variant (DECORATION_VARIANTS). */
  palette: (typeof DECORATION_VARIANTS)[DecorationVariantId]
  /** 0..1 glow intensity, including day/night and weather scaling. */
  glow: number
  lightRadius: number
  lightIntensity: number
}

const SITE_GLOW: Readonly<Record<Exclude<SiteStatus, 'unseen'>, number>> = {
  charted: 0.45,
  recovered: 0.85,
}

const RECORD_GLOW: Readonly<Record<Exclude<SiteStatus, 'unseen'>, number>> = {
  charted: 0.22,
  recovered: 0.22,
}

const CACHE_GLOW: Readonly<Record<Exclude<SiteStatus, 'unseen'>, number>> = {
  charted: 0.26,
  recovered: 0.18,
}

function isNight(time: number): boolean {
  const hours = time / 60
  return hours < 5.5 || hours >= 19.5
}

function playerWeather(s: State): Weather {
  const tileX = Math.floor(s.x / TILE)
  const tileY = Math.floor(s.y / TILE)
  return weatherAt(zoneAt(tileX, tileY), s.day, s.time).kind
}

/** Pure site status + glow map for every `site:<id>` in `data/expedition`. */
export function selectSiteVisibility(s: State): Record<`site:${SiteId}`, SiteVisibility> {
  const result = {} as Record<`site:${SiteId}`, SiteVisibility>
  for (const id of siteIds) {
    const raw = s.sites[id]
    const status: SiteStatus = raw === 'charted' || raw === 'recovered' ? raw : 'unseen'
    const zoneDiscovered = s.discovered.includes(SITES[id].zone)
    const active = status === 'unseen' ? undefined : status
    result[`site:${id}`] = {
      id,
      key: `site:${id}`,
      status,
      visible: zoneDiscovered || active !== undefined,
      zoneDiscovered,
      glow: active ? SITE_GLOW[active] : 0,
      recordGlow: active ? RECORD_GLOW[active] : 0,
      cacheGlow: active ? CACHE_GLOW[active] : 0,
      cacheReady: active === 'charted' && Boolean(CACHE_LOCKS[id]) && cacheLockOpen(s, id),
    }
  }
  return result
}

/** Pure visibility + variant palette map for all eight colony decorations. */
export function selectDecorVisibility(s: State): Record<DecorationId, DecorVisibility> {
  const weather = playerWeather(s)
  const scale = decorationLightScale(weather)
  const night = isNight(s.time)
  const result = {} as Record<DecorationId, DecorVisibility>
  for (const id of decorationOrder) {
    const built = s.decorations.includes(id)
    const variant = decorationVariant(s, id)
    const base = built ? (night ? 0.85 : 0.35) : 0
    result[id] = {
      id,
      key: `decor:${id}`,
      visible: built,
      built,
      variant,
      palette: DECORATION_VARIANTS[variant],
      glow: base * scale.intensity,
      lightRadius: scale.radius,
      lightIntensity: base * scale.intensity,
    }
  }
  return result
}

export { DECORATIONS, decorationOrder, decorationVariantOrder, siteIds }
