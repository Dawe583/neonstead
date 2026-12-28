import { SITES } from '../data/expedition'
import { cacheLockOpen, frontierNetworkActive, frontierNetworkResonance, frontierTriadSiteIds, outerTriadSiteIds, world } from '../systems/state'
import type { State } from '../systems/state'
import { weatherAt } from '../systems/weather'
import type { Light } from './art'
import { sunRimDirection, sunShadowOffset } from './depth'
import { MAX_BOUNCE_ALPHA, MAX_HALO_RX, MAX_HALO_RY } from './d275/rim'

/** Canonical bake-time sun for expedition bounce pools (matches expeditionArt). */
export const EXPEDITION_LIGHT_SUN_MINUTES = 900
export const MAX_EXPEDITION_INTENSITY = .96
export const MAX_EXPEDITION_RADIUS = 64

export type ExpeditionLight = Light & {
  /** Sun-directional ground contact shadow offset (px). */
  groundDx: number
  groundDy: number
  /** Shared sun-facing rim strength (0..1). */
  rimStrength: number
  /** Bounded emissive bounce alpha (0..MAX_BOUNCE_ALPHA). */
  bounceAlpha: number
  /** Bounded elliptical bounce radii. */
  bounceRx: number
  bounceRy: number
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const round = (v: number, places: number) => {
  const k = 10 ** places
  return Math.round(v * k) / k
}
const SUN = sunShadowOffset(EXPEDITION_LIGHT_SUN_MINUTES)
const RIM = sunRimDirection(EXPEDITION_LIGHT_SUN_MINUTES)

/** Clamps intensity/radius and stamps sun-coherent, bounded bounce/shadow cues. */
export function withExpeditionLightDepth<T extends Light>(light: T): T & ExpeditionLight {
  const intensity = clamp(Number.isFinite(light.intensity) ? light.intensity : 0, 0, MAX_EXPEDITION_INTENSITY)
  const radius = clamp(Number.isFinite(light.radius) ? light.radius : 0, 0, MAX_EXPEDITION_RADIUS)
  light.intensity = intensity
  light.radius = radius
  return Object.assign(light, {
    groundDx: round(SUN.dx, 2),
    groundDy: round(SUN.dy, 2),
    rimStrength: RIM.strength,
    bounceAlpha: round(clamp(intensity * MAX_BOUNCE_ALPHA, 0, MAX_BOUNCE_ALPHA), 3),
    bounceRx: round(clamp(radius * .42, 1, MAX_HALO_RX), 2),
    bounceRy: round(clamp(radius * .12, 1, MAX_HALO_RY), 2),
  })
}

/** Bounded ground bounce + contact-shadow pose for an expedition signal light. */
export function expeditionLightBounce(light: ExpeditionLight) {
  return {
    x: round(light.x + light.groundDx * .25, 2),
    y: round(light.y + light.groundDy * .25, 2),
    rx: Math.min(MAX_HALO_RX, light.bounceRx),
    ry: Math.min(MAX_HALO_RY, light.bounceRy),
    color: light.color & 0xffffff,
    alpha: clamp(light.bounceAlpha, 0, MAX_BOUNCE_ALPHA),
    shadowDx: light.groundDx,
    shadowDy: light.groundDy,
    rimStrength: light.rimStrength,
  }
}

function siteLight(id: keyof typeof SITES, dx: number, dy: number, radius: number, color: number, intensity: number, pulse?: number): ExpeditionLight {
  const point = world(SITES[id])
  return withExpeditionLightDepth({ x: point.x + dx, y: point.y + dy, radius, color, intensity, pulse, daytime: intensity >= .45 })
}

export function expeditionSignalKey(s: State) {
  const hours = s.time / 60
  return [
    Number(hours >= 5.5 && hours < 12),
    Number(hours < 5.5 || hours >= 19.5),
    Number(s.calibratedDay === s.day),
    weatherAt('canopy', s.day, s.time).kind,
    weatherAt('coast', s.day, s.time).kind,
    weatherAt('dunes', s.day, s.time).kind,
    Number(frontierNetworkActive(s, 'signalhive')),
    Number(frontierNetworkActive(s, 'sporeloom')),
    Number(frontierNetworkActive(s, 'tidewell')),
    Number(frontierNetworkActive(s, 'solarspur')),
    Number(s.sites.rootvault === 'recovered'),
    Number(frontierNetworkActive(s, 'rootvault')),
    Number(frontierNetworkActive(s, 'reefpost')),
    Number(s.nurseryPaired),
    Number(s.plotPaired),
    Number(s.structures.includes('maglev')),
    Number(cacheLockOpen(s, 'terminus')),
    Number(cacheLockOpen(s, 'viaduct')),
    Number(cacheLockOpen(s, 'eastreach')),
    Number(cacheLockOpen(s, 'tidepools')),
    Number(cacheLockOpen(s, 'mirrorcrag')),
    Number(cacheLockOpen(s, 'tithehouse')),
    Number(cacheLockOpen(s, 'switchtower')),
    Number(cacheLockOpen(s, 'keepermark')),
    Number(cacheLockOpen(s, 'milepost')),
    Number(cacheLockOpen(s, 'wainwright')),
    Number(cacheLockOpen(s, 'tollgate')),
    Number(cacheLockOpen(s, 'shrine')),
    Number(cacheLockOpen(s, 'bargereserve')),
    Number(cacheLockOpen(s, 'sumplight')),
    Number(cacheLockOpen(s, 'tidesap')),
    Number(cacheLockOpen(s, 'sunkendome')),
    Number(cacheLockOpen(s, 'auroralmirror')),
    Number(cacheLockOpen(s, 'overlook')),
    Number(cacheLockOpen(s, 'sunkengalley')),
    Number(cacheLockOpen(s, 'duewaterbell')),
    Number(cacheLockOpen(s, 'canopylattice')),
    Number(cacheLockOpen(s, 'riggersroost')),
    Number(cacheLockOpen(s, 'stormglassspine')),
    Number(cacheLockOpen(s, 'gloamlamp')),
    Number(s.sites.tunersrest === 'recovered'),
    Number(s.sites.lamptender === 'recovered'),
    Number(s.sites.smithslean === 'recovered'),
    Number(s.sites.countersrest === 'recovered'),
    Number(s.sites.wardkeepershollow === 'recovered'),
    Number(s.sites.pilgrimrest === 'recovered'),
    Number(s.sites.gristkeeper === 'recovered'),
    Number(s.sites.fleetanchorage === 'recovered'),
  ].join('|')
}

export function expeditionSignalLights(s: State) {
  const hours = s.time / 60
  const sunActive = hours >= 5.5 && hours < 12
  const reefActive = hours < 5.5 || hours >= 19.5
  const signalActive = s.calibratedDay === s.day
  const sporeActive = weatherAt('canopy', s.day, s.time).kind === 'neon-rain'
  const tideActive = ['aurora', 'stormglass'].includes(weatherAt('coast', s.day, s.time).kind)
  const signalNetwork = !signalActive && frontierNetworkActive(s, 'signalhive')
  const sporeNetwork = !sporeActive && frontierNetworkActive(s, 'sporeloom')
  const tideNetwork = !tideActive && frontierNetworkActive(s, 'tidewell')
  const sunNetwork = !sunActive && frontierNetworkActive(s, 'solarspur')
  const rootActive = s.sites.rootvault === 'recovered'
  const rootNetwork = !rootActive && frontierNetworkActive(s, 'rootvault')
  const reefNetwork = !reefActive && frontierNetworkActive(s, 'reefpost')
  const heliographActive = cacheLockOpen(s, 'heliograph')
  const bloomvaultActive = cacheLockOpen(s, 'bloomvault')
  const terminusActive = cacheLockOpen(s, 'terminus')
  const terminusPowered = !terminusActive && s.structures.includes('maglev')
  const viaductActive = cacheLockOpen(s, 'viaduct')
  const eastreachActive = cacheLockOpen(s, 'eastreach')
  const tidepoolsActive = cacheLockOpen(s, 'tidepools')
  const mirrorcragActive = cacheLockOpen(s, 'mirrorcrag')
  const tithehouseActive = cacheLockOpen(s, 'tithehouse')
  const switchtowerActive = cacheLockOpen(s, 'switchtower')
  const keepermarkActive = cacheLockOpen(s, 'keepermark')
  const milepostActive = cacheLockOpen(s, 'milepost')
  const wainwrightActive = cacheLockOpen(s, 'wainwright')
  const tollgateActive = cacheLockOpen(s, 'tollgate')
  const shrineActive = cacheLockOpen(s, 'shrine')
  const bargereserveActive = cacheLockOpen(s, 'bargereserve')
  const sumplightActive = cacheLockOpen(s, 'sumplight')
  const sunkengalleyActive = cacheLockOpen(s, 'sunkengalley')
  const duewaterbellActive = cacheLockOpen(s, 'duewaterbell')
  const canopylatticeActive = cacheLockOpen(s, 'canopylattice')
  const riggersroostActive = cacheLockOpen(s, 'riggersroost')
  const stormglassspineActive = cacheLockOpen(s, 'stormglassspine')
  const gloamlampActive = cacheLockOpen(s, 'gloamlamp')
  const tidesapActive = cacheLockOpen(s, 'tidesap')
  const overlookActive = cacheLockOpen(s, 'overlook')
  const lights = {
    solarspur: siteLight('solarspur', 0, -34, sunActive ? 52 : sunNetwork ? 37 : 28, 0xf2cf7a, sunActive ? .88 : sunNetwork ? .5 : .24, sunActive ? 4 : undefined),
    rootvault: siteLight('rootvault', 0, -30, rootActive ? 51 : rootNetwork ? 38 : 30, 0x8ed0a2, rootActive ? .86 : rootNetwork ? .49 : .22, rootActive ? 5 : undefined),
    reefpost: siteLight('reefpost', 0, -32, reefActive ? 54 : reefNetwork ? 38 : 30, 0x7fd6dc, reefActive ? .9 : reefNetwork ? .5 : .22, reefActive ? 6 : undefined),
    signalhive: siteLight('signalhive', 0, -42, signalActive ? 54 : signalNetwork ? 38 : 30, 0xa9a8ef, signalActive ? .92 : signalNetwork ? .52 : .24, signalActive ? 1 : undefined),
    sporeloom: siteLight('sporeloom', 0, -28, sporeActive ? 56 : sporeNetwork ? 40 : 32, 0xa9dfa5, sporeActive ? .9 : sporeNetwork ? .5 : .22, sporeActive ? 2 : undefined),
    tidewell: siteLight('tidewell', 0, -35, tideActive ? 58 : tideNetwork ? 41 : 32, 0x91c8ef, tideActive ? .94 : tideNetwork ? .52 : .22, tideActive ? 3 : undefined),
    heliograph: siteLight('heliograph', 0, -38, heliographActive ? 52 : 30, 0xe9a66f, heliographActive ? .9 : .22, heliographActive ? 8 : undefined),
    bloomvault: siteLight('bloomvault', 0, -34, bloomvaultActive ? 51 : 30, 0xa9dfa5, bloomvaultActive ? .88 : .22, bloomvaultActive ? 9 : undefined),
    terminus: siteLight('terminus', 0, -30, terminusActive ? 50 : terminusPowered ? 36 : 28, 0xb9a6ff, terminusActive ? .88 : terminusPowered ? .48 : .22, terminusActive ? 10 : undefined),
    viaduct: siteLight('viaduct', 0, -14, viaductActive ? 44 : 24, 0xc9a06a, viaductActive ? .82 : .18, viaductActive ? 11 : undefined),
    eastreach: siteLight('eastreach', -4, -46, eastreachActive ? 48 : 24, 0xffd88a, eastreachActive ? .85 : .18, eastreachActive ? 12 : undefined),
    tidepools: siteLight('tidepools', 0, -18, tidepoolsActive ? 44 : 24, 0x8ad8c8, tidepoolsActive ? .8 : .18, tidepoolsActive ? 13 : undefined),
    mirrorcrag: siteLight('mirrorcrag', 0, -26, mirrorcragActive ? 48 : 24, 0xf2e4b8, mirrorcragActive ? .85 : .18, mirrorcragActive ? 14 : undefined),
    wainwright: siteLight('wainwright', 8, -24, wainwrightActive ? 46 : 24, 0xa8c8d8, wainwrightActive ? .84 : .18, wainwrightActive ? 20 : undefined),
    milepost: siteLight('milepost', 8, -20, milepostActive ? 46 : 24, 0xd8a88a, milepostActive ? .84 : .18, milepostActive ? 19 : undefined),
    keepermark: siteLight('keepermark', 2, -20, keepermarkActive ? 46 : 24, 0xf2d8b8, keepermarkActive ? .84 : .18, keepermarkActive ? 18 : undefined),
    switchtower: siteLight('switchtower', 0, -38, switchtowerActive ? 46 : 24, 0xb8d8a8, switchtowerActive ? .84 : .18, switchtowerActive ? 17 : undefined),
    tithehouse: siteLight('tithehouse', -5, -28, tithehouseActive ? 46 : 24, 0xd8c29a, tithehouseActive ? .84 : .18, tithehouseActive ? 16 : undefined),
    ...(s.sites.tithehouse === 'recovered' ? { tithehousePlatform: siteLight('tithehouse', 10, 34, 30, 0xd8c29a, .5) } : {}),
    tollgate: siteLight('tollgate', -12, -32, tollgateActive ? 46 : 24, 0x7ab893, tollgateActive ? .84 : .18, tollgateActive ? 21 : undefined),
    shrine: siteLight('shrine', 0, -30, shrineActive ? 46 : 24, 0xf2b88a, shrineActive ? .84 : .18, shrineActive ? 22 : undefined),
    bargereserve: siteLight('bargereserve', -10, -24, bargereserveActive ? 46 : 24, 0x6ab8a8, bargereserveActive ? .84 : .18, bargereserveActive ? 23 : undefined),
    dredgerfloat: siteLight('dredgerfloat', 10, -22, 30, 0xd8b87a, .3),
    lanternshoal: siteLight('lanternshoal', 0, -28, 30, 0xf2d87a, .35),
    beachedbuoy: siteLight('beachedbuoy', 0, -30, 30, 0xe86a5a, .35),
    caravanrest: siteLight('caravanrest', 0, -31, 26, 0xe8b87a, .4),
    countinghouse: siteLight('countinghouse', 0, -28, 26, 0xd8c89a, .38),
    pumphouse: siteLight('pumphouse', 22, -8, 24, 0x9ac8d8, .4),
    verdantwall: siteLight('verdantwall', 0, -14, 34, 0x7ae8a8, .4),
    seedstock: siteLight('seedstock', -28, -12, 24, 0xd8a86a, .35),
    strandwarden: siteLight('strandwarden', 26, -26, 26, 0xffe8a8, .4),
    lightstair: siteLight('lightstair', 37, -52, 40, 0xffe8a8, .5),
    duneanchor: siteLight('duneanchor', 0, -10, 24, 0xe8a86a, .4),
    scalehouse: siteLight('scalehouse', 0, -12, 24, 0xd8c898, .4),
    bondhouse: siteLight('bondhouse', 0, -12, 24, 0x9ab8d8, .4),
    stormwatch: siteLight('stormwatch', 0, -16, 26, 0xe8c898, .45),
    wrecklight: siteLight('wrecklight', 0, -24, 28, 0xe88a6a, .5),
    mourninglight: siteLight('mourninglight', 0, -16, 24, 0x9ad8e8, .45),
    prismshelf: siteLight('prismshelf', 0, -12, 26, 0xa8e8f2, .5),
     dawnlighter: siteLight('dawnlighter', 0, -22, 28, 0xffd898, .5),
     lamptender: (s.sites.lamptender === 'recovered' ? siteLight('lamptender', 0, -8, 28, 0xffc888, .55, 2) : siteLight('lamptender', 0, -8, 20, 0xffc888, .35)),
     glasswright: siteLight('glasswright', 0, -6, 24, 0xff9a58, .5),
     wardsmith: siteLight('wardsmith', 0, -8, 24, 0xff8a4a, .45),
     smithslean: (s.sites.smithslean === 'recovered' ? siteLight('smithslean', 0, -6, 26, 0xffc888, .55, 2) : siteLight('smithslean', 0, -6, 18, 0xffc888, .3)),
     stormcount: siteLight('stormcount', 0, -14, 24, 0xe8a86a, .4),
     countersrest: (s.sites.countersrest === 'recovered' ? siteLight('countersrest', 0, -6, 26, 0xffc888, .55, 2) : siteLight('countersrest', 0, -6, 18, 0xffc888, .3)),
     emberward: siteLight('emberward', 0, -12, 24, 0xff8a4a, .45),
     wardkeepershollow: (s.sites.wardkeepershollow === 'recovered' ? siteLight('wardkeepershollow', 0, -6, 26, 0xffc888, .55, 2) : siteLight('wardkeepershollow', 0, -6, 18, 0xffc888, .3)),
     pilgrimcache: siteLight('pilgrimcache', 0, -8, 22, 0xd8c8a8, .35),
     pilgrimrest: (s.sites.pilgrimrest === 'recovered' ? siteLight('pilgrimrest', 0, -5, 24, 0xffc888, .55, 2) : siteLight('pilgrimrest', 0, -5, 16, 0xffc888, .3)),
     glassmirage: siteLight('glassmirage', 0, -2, 24, 0x8ac8c8, .4),
     brinebarge: siteLight('brinebarge', 0, -8, 22, 0xd8e8e8, .35),
     burnedwaystation: siteLight('burnedwaystation', 0, -8, 18, 0x8a5a3a, .3),
     longboat: siteLight('longboat', 0, -8, 20, 0x8a6a4a, .3),
     fleetanchorage: (s.sites.fleetanchorage === 'recovered' ? siteLight('fleetanchorage', 0, -11, 32, 0xf4c87a, .55, 2) : siteLight('fleetanchorage', 0, -11, 24, 0xf4c87a, .3)),
     fogwhistle: siteLight('fogwhistle', 0, -12, 24, 0xb88a4a, .35),
     saltwrightbarge: siteLight('saltwrightbarge', 0, -14, 24, 0xe8f4f4, .35),
     commodorebarge: siteLight('commodorebarge', 0, -12, 24, 0xd8e8e8, .35),
     mirrorbell: siteLight('mirrorbell', 0, -12, 24, 0x6a9a7a, .4),
     mirrormere: siteLight('mirrormere', 0, -3, 26, 0xaee8e8, .45),
     waystationnine: siteLight('waystationnine', 0, -8, 22, 0xc8a868, .35),
    tunersrest: (s.sites.tunersrest === 'recovered' ? siteLight('tunersrest', 0, -8, 28, 0xffc888, .55, 2) : siteLight('tunersrest', 0, -8, 20, 0xffc888, .35)),
    raincatch: siteLight('raincatch', 0, -14, 26, 0x6ac8e8, .4),
    wardenswharf: siteLight('wardenswharf', -18, -28, 24, 0x8ab8c8, .35),
    eelgrasslamp: siteLight('eelgrasslamp', 0, -26, 30, 0x6ae8c8, .45),
    tidemill: siteLight('tidemill', 16, -18, 24, 0xffe8a8, .4),
    gristkeeper: (s.sites.gristkeeper === 'recovered' ? siteLight('gristkeeper', 0, -24, 30, 0xc8b088, .55, 2) : siteLight('gristkeeper', 0, -24, 22, 0xc8b088, .35)),
    drainagepans: siteLight('drainagepans', 22, -12, 30, 0xe8d8a8, .35),
    auroralmirror: siteLight('auroralmirror', 0, -14, Number(cacheLockOpen(s, 'auroralmirror')) ? 46 : 26, 0xa8e8f2, Number(cacheLockOpen(s, 'auroralmirror')) ? .85 : .16, Number(cacheLockOpen(s, 'auroralmirror')) ? 17 : undefined),
    sunkendome: siteLight('sunkendome', 0, -8, Number(cacheLockOpen(s, 'sunkendome')) ? 44 : 26, 0x8ae8c8, Number(cacheLockOpen(s, 'sunkendome')) ? .8 : .18, Number(cacheLockOpen(s, 'sunkendome')) ? 16 : undefined),
    sunkengalley: siteLight('sunkengalley', 2, -33, sunkengalleyActive ? 44 : 22, 0x8aa8b8, sunkengalleyActive ? .82 : .16, sunkengalleyActive ? 25 : undefined),
    duewaterbell: siteLight('duewaterbell', -1, -26, duewaterbellActive ? 42 : 22, 0xd8b8e8, duewaterbellActive ? .84 : .16, duewaterbellActive ? 26 : undefined),
    canopylattice: siteLight('canopylattice', 0, -20, canopylatticeActive ? 46 : 24, 0xa8e8c8, canopylatticeActive ? .85 : .18, canopylatticeActive ? 27 : undefined),
    riggersroost: siteLight('riggersroost', 4, -22, riggersroostActive ? 42 : 22, 0xd8a878, riggersroostActive ? .84 : .16, riggersroostActive ? 28 : undefined),
    stormglassspine: siteLight('stormglassspine', 0, -34, stormglassspineActive ? 50 : 22, 0x9ae8b8, stormglassspineActive ? .88 : .16, stormglassspineActive ? 29 : undefined),
    gloamlamp: siteLight('gloamlamp', 0, -34, gloamlampActive ? 48 : 22, 0xf2c87a, gloamlampActive ? .86 : .16, gloamlampActive ? 30 : undefined),
    sumplight: siteLight('sumplight', 0, -38, sumplightActive ? 48 : 24, 0x7ad8e8, sumplightActive ? .86 : .18, sumplightActive ? 24 : undefined),
    tidesap: siteLight('tidesap', 4, -26, tidesapActive ? 46 : 24, 0xe8a858, tidesapActive ? .84 : .18, tidesapActive ? 25 : undefined),
    overlook: siteLight('overlook', 0, -48, overlookActive ? 50 : 24, 0xd8b8f2, overlookActive ? .85 : .18, overlookActive ? 15 : undefined),
  }
  for (const [group, ids] of [['frontier', frontierTriadSiteIds], ['outer', outerTriadSiteIds]] as const) {
    if (!frontierNetworkResonance(s, group)) continue
    for (const id of ids) {
      const light = lights[id]
      if (light.intensity < .45) continue
      light.radius += 3
      light.intensity = Math.min(MAX_EXPEDITION_INTENSITY, light.intensity + .04)
      light.pulse = 7
      withExpeditionLightDepth(light)
    }
  }
  return lights
}
