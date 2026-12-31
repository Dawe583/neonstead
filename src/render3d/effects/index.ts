/**
 * L15 effects + weather particles barrel.
 *
 * Primary integration entry: createEffectsLayer(deps) -> EffectsLayer.
 * The individual systems and the pure particleMath helpers are exported for
 * reuse (e.g. attaching CampfireFX to a props anchor) and for tests.
 */
export { createEffectsLayer } from './EffectsLayer'
export type { EffectsLayer, BurstOptions, CampfireAnchor } from './EffectsLayer'

export * from './particleMath'

export { PointCloud } from './pointCloud'
export type { PointCloudOptions } from './pointCloud'

export { RainSystem } from './RainSystem'
export { EmberDustSystem } from './EmberDustSystem'
export { MoteSystem } from './MoteSystem'
export { SparkBurst } from './SparkBurst'
export { LandingDust } from './LandingDust'
export { GlowPool } from './GlowPool'
export type { GlowOptions } from './GlowPool'
export { TargetMarker, MARKER_TONES } from './TargetMarker'
export type { EffectTarget, MarkerTone } from './TargetMarker'
export { CampfireFX } from './CampfireFX'
