/**
 * L03 environment barrel: sky dome, lighting rig and pure sky/weather math.
 *
 * World3D integration summary:
 *   import { LightingRig, createEnvironmentLayer } from './environment'
 *   const env = createEnvironmentLayer()        // or `new LightingRig()`
 *   scene.add(env.group)                        // sky group
 *   scene.add(env.rig.group)                    // lights + shadow target
 *   env.rig.applyTo(scene)                      // fog + background ownership
 *   // per frame:
 *   env.rig.update(timeMinutes, report.kind, report.intensity, dt, focusTiles)
 *   renderer.toneMappingExposure = env.rig.exposure   // optional
 */
export * from './skyMath'
export * as skyMath from './skyMath'
export { SkyDome } from './SkyDome'
export type { SkyDomeOptions, SkyDomeFrame } from './SkyDome'
export { LightingRig } from './LightingRig'
export type { LightingRigOptions, LightingFrame } from './LightingRig'
export { createEnvironmentLayer } from './environmentLayer'
export type { EnvironmentLayer } from './environmentLayer'
