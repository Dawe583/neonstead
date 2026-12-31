/**
 * Optional WorldLayer adapter for the environment lane.
 *
 * The layer's `group` is the SkyDome group (gradient shell + discs + stars +
 * aurora). The lights live in `rig.group`; the orchestrator must add that
 * group to the scene as well and is expected to call `rig.update(...)` every
 * frame with the live WeatherReport (the WorldSnapshot only carries the
 * weather kind string, not its intensity).
 *
 * If the generic World3D layer loop forwards `update(dt, elapsed, snapshot)`
 * to this layer, the adapter drives the rig with a fixed fallback intensity
 * (see ADAPTER_WEATHER_INTENSITY). Do NOT run both drivers: when the
 * orchestrator calls `rig.update` itself, skip forwarding this layer's update.
 */
import type { LayerDeps, WorldLayer, WorldSnapshot } from '../contracts'
import type { Weather } from '../../systems/weather'
import { isWeather } from './skyMath'
import { LightingRig } from './LightingRig'
import { SkyDome } from './SkyDome'

export interface EnvironmentLayer extends WorldLayer {
  readonly sky: SkyDome
  readonly rig: LightingRig
  /** Always provided by createEnvironmentLayer (narrows the optional base). */
  update: (dt: number, elapsed: number, snapshot: WorldSnapshot) => void
  dispose: () => void
}

/** Simulation TILE = 16 px (systems/state.ts); inlined per the env import boundary. */
const PX_PER_TILE = 16
/** Snapshot has no weather intensity; use a stable active-weather midpoint. */
const ADAPTER_WEATHER_INTENSITY = 0.7

export function createEnvironmentLayer(deps?: LayerDeps): EnvironmentLayer {
  const starCount = deps?.quality === 'low' ? 420 : deps?.quality === 'balanced' ? 650 : 850
  const sky = new SkyDome({ starCount })
  // The sky is layer-owned: the rig drives it but neither adds nor disposes it.
  const rig = new LightingRig({ sky })

  const layer: EnvironmentLayer = {
    group: sky.group,
    sky,
    rig,
    update(dt: number, _elapsed: number, snapshot: WorldSnapshot): void {
      const weather: Weather = isWeather(snapshot.weather) ? snapshot.weather : 'clear'
      rig.update(
        snapshot.timeMinutes,
        weather,
        ADAPTER_WEATHER_INTENSITY,
        dt,
        {
          x: snapshot.player.px / PX_PER_TILE,
          z: snapshot.player.py / PX_PER_TILE,
        },
      )
    },
    dispose(): void {
      rig.dispose()
      sky.dispose()
    },
  }
  return layer
}
