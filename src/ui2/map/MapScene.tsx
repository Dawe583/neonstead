/**
 * L18 — Shared crisp SVG map renderer used by both the compact minimap and
 * the full sector atlas. All geometry is projected from tile coordinates into
 * a fixed design-pixel viewBox via the pure helpers in `mapViewModel`; the
 * SVG then scales sharply at any DPI. Marker sizes are expressed in design
 * pixels so they stay legible instead of scaling with the world tiles.
 */
import { memo, useMemo } from 'react'
import type { Zone } from '../../data/world'
import {
  fitMapView,
  tileToMap,
  type MapRect,
  type MapRoadSegment,
  type MapViewModel,
  type MapView,
} from './mapViewModel'

export type MapSceneVariant = 'mini' | 'atlas'

/** Cartographic terrain shades inherited from the shipped Phaser map. */
const TERRAIN_SHADE: Record<Zone, string> = {
  flats: '#ae7d6b',
  ruins: '#6d648e',
  dunes: '#aa795f',
  canopy: '#4c806d',
  coast: '#53798c',
  strand: '#b0a184',
}

const COLOR = {
  ocean: '#141a2e',
  water: '#2d4758',
  road: '#d8c3b2',
  roadCore: '#bca293',
  roadCasing: 'rgba(9, 7, 18, 0.62)',
  siteUnknownFill: '#2c2740',
  siteUnknownStroke: 'rgba(242, 189, 231, 0.42)',
  siteChartedFill: '#f2bde7',
  siteChartedStroke: '#432a4d',
  siteRecoveredFill: '#9de4c3',
  siteRecoveredStroke: '#173a2e',
  structureFill: '#7fe3c8',
  structureStroke: '#0e2a24',
  playerFill: '#eafff8',
  playerStroke: '#0c1420',
  playerHalo: 'rgba(8, 12, 26, 0.62)',
} as const

interface SceneMetrics {
  readonly width: number
  readonly height: number
  readonly roadCasing: number
  readonly roadCore: number
  readonly siteUnknown: number
  readonly siteCharted: number
  readonly siteRecovered: number
  readonly siteStroke: number
  readonly structureHalf: number
  readonly structureStroke: number
  readonly playerLength: number
  readonly playerWidth: number
  readonly playerHalo: number
  readonly playerStroke: number
}

// The design viewBox keeps the exact 320:256 = 5:4 world aspect.
const METRICS: Record<MapSceneVariant, SceneMetrics> = {
  mini: {
    width: 200,
    height: 160,
    roadCasing: 1.7,
    roadCore: 0.85,
    siteUnknown: 1.7,
    siteCharted: 2.3,
    siteRecovered: 2.7,
    siteStroke: 0.55,
    structureHalf: 2.5,
    structureStroke: 0.7,
    playerLength: 7.6,
    playerWidth: 3.5,
    playerHalo: 6.6,
    playerStroke: 1,
  },
  atlas: {
    width: 720,
    height: 576,
    roadCasing: 4.2,
    roadCore: 2,
    siteUnknown: 3.4,
    siteCharted: 4.7,
    siteRecovered: 5.5,
    siteStroke: 1.1,
    structureHalf: 5,
    structureStroke: 1.4,
    playerLength: 15,
    playerWidth: 7,
    playerHalo: 13,
    playerStroke: 2,
  },
}

function rectsToPath(rects: readonly MapRect[], view: MapView): string {
  return rects
    .map((rect) => {
      const p = tileToMap(rect.x, rect.y, view)
      const w = rect.w * view.scale
      const h = rect.h * view.scale
      return `M${p.x.toFixed(2)} ${p.y.toFixed(2)}h${w.toFixed(2)}v${h.toFixed(2)}h${(-w).toFixed(2)}Z`
    })
    .join('')
}

function roadsToPath(roads: readonly MapRoadSegment[], view: MapView): string {
  // Road endpoints name road TILES; draw the centreline through tile centres.
  return roads
    .map((road) => {
      const a = tileToMap(road.x1 + 0.5, road.y1 + 0.5, view)
      const b = tileToMap(road.x2 + 0.5, road.y2 + 0.5, view)
      return `M${a.x.toFixed(2)} ${a.y.toFixed(2)}L${b.x.toFixed(2)} ${b.y.toFixed(2)}`
    })
    .join('')
}

export interface MapSceneProps {
  vm: MapViewModel
  variant?: MapSceneVariant
  /** When set, other sectors are dimmed to focus this one. */
  highlightZone?: Zone | null
  /** Hide the SVG from assistive tech (the parent button supplies the name). */
  decorative?: boolean
  className?: string
}

export const MapScene = memo(function MapScene({
  vm,
  variant = 'mini',
  highlightZone = null,
  decorative = false,
  className,
}: MapSceneProps) {
  const metrics = METRICS[variant]
  const view = useMemo(
    () => fitMapView({ width: metrics.width, height: metrics.height }),
    [metrics.width, metrics.height],
  )

  const waterPath = useMemo(() => rectsToPath(vm.water, view), [vm.water, view])
  const roadPath = useMemo(() => roadsToPath(vm.roads, view), [vm.roads, view])
  const zonePaths = useMemo(
    () =>
      vm.zones.map(zone => ({
        id: zone.id,
        name: zone.name,
        discovered: zone.discovered,
        shade: TERRAIN_SHADE[zone.id],
        d: rectsToPath(zone.rects, view),
      })),
    [vm.zones, view],
  )

  const player = tileToMap(vm.player.x, vm.player.y, view)

  const summary = `Sector map of the ${vm.world.width} by ${vm.world.height} tile frontier. `
    + `${vm.counts.zonesDiscovered} of ${vm.counts.zonesTotal} sectors charted. `
    + `${vm.counts.sitesRecovered} of ${vm.counts.sitesTotal} sites recovered.`

  const classes = ['n3d-map-scene', `n3d-map-scene--${variant}`, className].filter(Boolean).join(' ')

  return (
    <svg
      className={classes}
      viewBox={`0 0 ${metrics.width} ${metrics.height}`}
      preserveAspectRatio="xMidYMid meet"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : summary}
      aria-hidden={decorative ? true : undefined}
      focusable={decorative ? 'false' : undefined}
    >
      {/* Base ocean/ground fill prevents hairline gaps between region paths. */}
      <rect x={0} y={0} width={metrics.width} height={metrics.height} fill={COLOR.ocean} />

      {/* Sector terrain tints. */}
      {zonePaths.map((zone) => {
        const active = highlightZone === zone.id
        const dimmed = highlightZone !== null && !active
        const opacity = dimmed ? 0.4 : 1
        return (
          <path
            key={zone.id}
            d={zone.d}
            fill={zone.shade}
            fillOpacity={opacity}
            className="n3d-map-zone"
            data-zone={zone.id}
            data-discovered={zone.discovered ? 'true' : 'false'}
          >
            <title>{`${zone.name}${zone.discovered ? '' : ' (uncharted)'}`}</title>
          </path>
        )
      })}

      {/* Water overlays the coast terrain. */}
      <path d={waterPath} fill={COLOR.water} className="n3d-map-water">
        <title>Coastal water</title>
      </path>

      {/* Highlight wash for the selected sector. */}
      {highlightZone && (
        <path
          d={zonePaths.find(z => z.id === highlightZone)?.d ?? ''}
          fill={vm.zones.find(z => z.id === highlightZone)?.color ?? '#ffffff'}
          fillOpacity={0.16}
          className="n3d-map-zone-wash"
          pointerEvents="none"
        />
      )}

      {/* Roads: dark casing then light core for contrast on every terrain. */}
      <path
        d={roadPath}
        fill="none"
        stroke={COLOR.roadCasing}
        strokeWidth={metrics.roadCasing}
        strokeLinecap="round"
        strokeLinejoin="round"
        pointerEvents="none"
      />
      <path
        d={roadPath}
        fill="none"
        stroke={COLOR.roadCore}
        strokeWidth={metrics.roadCore}
        strokeLinecap="round"
        strokeLinejoin="round"
        pointerEvents="none"
      />

      {/* Colony structures (built = filled; atlas also shows empty pads). */}
      {vm.structures.map((structure) => {
        if (!structure.built && variant === 'mini') return null
        const p = tileToMap(structure.x + 0.5, structure.y + 0.5, view)
        const half = metrics.structureHalf
        return (
          <g key={`structure-${structure.id}`}>
            <rect
              x={p.x - half}
              y={p.y - half}
              width={half * 2}
              height={half * 2}
              rx={Math.max(0.6, half * 0.22)}
              fill={structure.built ? COLOR.structureFill : 'transparent'}
              fillOpacity={structure.built ? 0.95 : 0}
              stroke={structure.built ? COLOR.structureStroke : COLOR.structureFill}
              strokeOpacity={structure.built ? 0.9 : 0.55}
              strokeWidth={metrics.structureStroke}
            >
              <title>
                {structure.built
                  ? `${structure.name} — tier ${structure.tier}`
                  : `${structure.name} — not built`}
              </title>
            </rect>
          </g>
        )
      })}

      {/* Expedition sites. */}
      {vm.sites.map((site) => {
        const p = tileToMap(site.x + 0.5, site.y + 0.5, view)
        const radius = site.status === 'recovered'
          ? metrics.siteRecovered
          : site.status === 'charted'
            ? metrics.siteCharted
            : metrics.siteUnknown
        const fill = site.status === 'recovered'
          ? COLOR.siteRecoveredFill
          : site.status === 'charted'
            ? COLOR.siteChartedFill
            : COLOR.siteUnknownFill
        const stroke = site.status === 'recovered'
          ? COLOR.siteRecoveredStroke
          : site.status === 'charted'
            ? COLOR.siteChartedStroke
            : COLOR.siteUnknownStroke
        const statusLabel = site.status === 'recovered'
          ? 'recovered'
          : site.status === 'charted'
            ? 'charted'
            : 'uncharted'
        return (
          <circle
            key={`site-${site.id}`}
            cx={p.x}
            cy={p.y}
            r={radius}
            fill={fill}
            stroke={stroke}
            strokeWidth={metrics.siteStroke}
            className={`n3d-map-site n3d-map-site--${site.status}`}
          >
            <title>{`${site.name} — ${statusLabel}`}</title>
          </circle>
        )
      })}

      {/* Player arrow, rotated by the view-model heading. */}
      <g
        transform={`translate(${player.x.toFixed(2)} ${player.y.toFixed(2)}) rotate(${vm.player.rotationDeg})`}
        className="n3d-map-player"
        pointerEvents="none"
      >
        <circle r={metrics.playerHalo} fill={COLOR.playerHalo} />
        <path
          d={`M0 ${(-metrics.playerLength).toFixed(2)}
              L${metrics.playerWidth.toFixed(2)} ${(metrics.playerLength * 0.72).toFixed(2)}
              L0 ${(metrics.playerLength * 0.34).toFixed(2)}
              L${(-metrics.playerWidth).toFixed(2)} ${(metrics.playerLength * 0.72).toFixed(2)} Z`}
          fill={COLOR.playerFill}
          stroke={COLOR.playerStroke}
          strokeWidth={metrics.playerStroke}
          strokeLinejoin="round"
        />
      </g>
    </svg>
  )
})
