/**
 * L18 — Minimap + Sector Atlas barrel.
 *
 * App wiring (open state is parent-controlled):
 * ```tsx
 * const [atlasOpen, setAtlasOpen] = useState(false)
 * const mapVm = useMemo(
 *   () => createMapViewModel(controller.state, { facing: mapFacing }),
 *   [hudRevision, mapFacing],
 * )
 * <>
 *   <Minimap vm={mapVm} onOpen={() => setAtlasOpen(true)} />
 *   <SectorAtlasModal
 *     open={atlasOpen}
 *     onClose={() => setAtlasOpen(false)}
 *     vm={mapVm}
 *     onTravel={(zone) => controller.travelToZone?.(zone)}
 *   />
 * </>
 * ```
 */
import './map.css'

export {
  MAP_TILE_PX,
  MAP_WORLD_HEIGHT,
  MAP_WORLD_WIDTH,
  WORLD_BOUNDS,
  ZONE_ORDER,
  ZONE_SHORT,
  createMapViewModel,
  fitBounds,
  fitMapView,
  tileToMap,
  worldToMap,
} from './mapViewModel'

export type {
  MapBounds,
  MapCounts,
  MapFacing,
  MapPlayerMarker,
  MapPoint,
  MapRect,
  MapRoadSegment,
  MapRouteStop,
  MapSiteMarker,
  MapSiteStatus,
  MapSize,
  MapStructureMarker,
  MapView,
  MapViewModel,
  MapViewModelOptions,
  MapZoneVM,
} from './mapViewModel'

export { Minimap } from './Minimap'
export type { MinimapProps } from './Minimap'

export { SectorAtlasModal } from './SectorAtlasModal'
export type { SectorAtlasModalProps } from './SectorAtlasModal'

export { MapScene } from './MapScene'
export type { MapSceneProps, MapSceneVariant } from './MapScene'
