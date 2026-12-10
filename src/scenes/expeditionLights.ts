import { SITES } from '../data/expedition'
import { frontierNetworkActive, world } from '../systems/state'
import type { State } from '../systems/state'
import { weatherAt } from '../systems/weather'
import type { Light } from './art'

function siteLight(id: keyof typeof SITES, dx: number, dy: number, radius: number, color: number, intensity: number, pulse?: number): Light {
  const point = world(SITES[id])
  return { x: point.x + dx, y: point.y + dy, radius, color, intensity, pulse }
}

export function expeditionSignalKey(s: State) {
  return [
    Number(s.calibratedDay === s.day),
    weatherAt('canopy', s.day, s.time).kind,
    weatherAt('coast', s.day, s.time).kind,
    Number(frontierNetworkActive(s, 'signalhive')),
    Number(frontierNetworkActive(s, 'sporeloom')),
    Number(frontierNetworkActive(s, 'tidewell')),
  ].join('|')
}

export function expeditionSignalLights(s: State) {
  const signalActive = s.calibratedDay === s.day
  const sporeActive = weatherAt('canopy', s.day, s.time).kind === 'neon-rain'
  const tideActive = ['aurora', 'stormglass'].includes(weatherAt('coast', s.day, s.time).kind)
  const signalNetwork = !signalActive && frontierNetworkActive(s, 'signalhive')
  const sporeNetwork = !sporeActive && frontierNetworkActive(s, 'sporeloom')
  const tideNetwork = !tideActive && frontierNetworkActive(s, 'tidewell')
  return {
    signalhive: siteLight('signalhive', 0, -42, signalActive ? 54 : signalNetwork ? 38 : 30, 0xa9a8ef, signalActive ? .92 : signalNetwork ? .52 : .24, signalActive ? 1 : undefined),
    sporeloom: siteLight('sporeloom', 0, -28, sporeActive ? 56 : sporeNetwork ? 40 : 32, 0xa9dfa5, sporeActive ? .9 : sporeNetwork ? .5 : .22, sporeActive ? 2 : undefined),
    tidewell: siteLight('tidewell', 0, -35, tideActive ? 58 : tideNetwork ? 41 : 32, 0x91c8ef, tideActive ? .94 : tideNetwork ? .52 : .22, tideActive ? 3 : undefined),
  }
}
