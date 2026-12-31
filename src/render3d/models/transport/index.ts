/**
 * L13 Transport lane barrel — Glassline rail, maglev capsule, freight
 * containers and small boats.
 *
 * Importing this module registers the `transport:capsule`,
 * `transport:container` and `transport:boat` model factories in the global
 * ModelRegistry (side effect of the model modules below).
 *
 * Orchestrator integration:
 *  1. `import './models/transport'` for registration (or import this barrel).
 *  2. `const transport = createTransportLayer({ materials, quality })` and
 *     add `transport.group` to the world.
 *  3. Each frame call
 *     `updateCapsule(transport.capsuleRoot, controller.state, elapsedSeconds)`
 *     so the capsule follows the live maglev timeline / power state. The
 *     layer's own update only runs idle animation.
 */
export {
  buildRailPath,
  extractRailRuns,
  TRACK,
  RAIL_TOP_Y,
  RAIL_CENTER_Y,
  SLEEPER_Y,
  CAP_TOP_Y,
  COLONY_STATION_U,
  COLONY_STATION_RAIL,
} from './railPath'
export type { RailPath, RailSegment, RailRun } from './railPath'

export { createRailLayer } from './railLayer'
export type { RailLayer, RailLayerOptions } from './railLayer'

export {
  createCapsuleModel,
  poseCapsule,
  updateCapsule,
  CAPSULE_RAIL_Y,
  CAPSULE_FORWARD,
} from './capsule'
export type { CapsuleDriveState, CapsulePoseLike, UpdateCapsuleResult } from './capsule'

export { createContainerModel, containerFactory, CONTAINER_VARIANTS } from './containers'
export type { ContainerVariant, ContainerDesc } from './containers'

export { createBoatModel, boatFactory, BOAT_VARIANTS, createHullGeometry } from './boats'
export type { BoatVariant, BoatDesc } from './boats'

export { planContainers, planBoats, containerFootprintClear } from './placements'
export type { ContainerPlacement, BoatPlacement } from './placements'

export { createTransportLayer, STATION_PREVIEW_POSE } from './transportLayer'
export type { TransportLayerHandle, TransportLayerOptions } from './transportLayer'
