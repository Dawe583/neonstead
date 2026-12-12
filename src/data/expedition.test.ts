import { describe, expect, it } from 'vitest'
import { SITES, siteIds } from './expedition'
import { HEIGHT, WIDTH, terrain, walkable, zoneAt } from './world'

describe('frontier expedition sites', () => {
  it('adds reachable expedition sites across the expanded frontier', () => {
    expect(siteIds).toEqual(['lantern', 'station', 'signalhive', 'yard', 'nursery', 'tide', 'solarspur', 'rootvault', 'sporeloom', 'reefpost', 'tidewell', 'heliograph', 'terminus', 'bloomvault', 'viaduct', 'eastreach', 'tidepools',
    'wainwright',
    'milepost',
    'keepermark',
    'switchtower',
    'tithehouse',
    'shrine', 'bargereserve', 'tollgate', 'dredgerfloat', 'sumplight', 'tidesap', 'mirrorcrag', 'lanternshoal', 'sunkengalley', 'duewaterbell', 'canopylattice', 'riggersroost', 'stormglassspine', 'gloamlamp', 'beachedbuoy', 'drainagepans', 'sunkendome', 'auroralmirror', 'caravanrest', 'countinghouse', 'pumphouse', 'lightstair', 'strandwarden', 'eelgrasslamp', 'gristkeeper', 'tidemill', 'wardenswharf', 'raincatch', 'duneanchor', 'seedstock', 'scalehouse', 'bondhouse', 'stormwatch', 'verdantwall', 'wrecklight', 'mourninglight', 'prismshelf', 'tunersrest', 'dawnlighter', 'lamptender', 'glasswright', 'wardsmith', 'smithslean', 'stormcount', 'countersrest', 'emberward', 'wardkeepershollow', 'pilgrimcache', 'pilgrimrest', 'glassmirage', 'waystationnine', 'brinebarge', 'mirrormere', 'burnedwaystation', 'longboat', 'fleetanchorage', 'fogwhistle', 'saltwrightbarge', 'commodorebarge', 'mirrorbell', 'overlook'])
    expect(SITES.solarspur).toMatchObject({ zone: 'dunes', x: 196, y: 13, name: 'Sunspire Array' })
    expect(SITES.rootvault).toMatchObject({ zone: 'canopy', x: 30, y: 140, name: 'Rootvault Greenhouse' })
    expect(SITES.reefpost).toMatchObject({ zone: 'coast', x: 210, y: 144, name: 'Reeflight Mooring' })
    expect(SITES.heliograph).toMatchObject({ zone: 'dunes', x: 226, y: 24, name: 'Dustglass Heliograph' })
    expect(SITES.bloomvault).toMatchObject({ zone: 'canopy', x: 42, y: 156, name: 'Bloomvault Seed Cipher' })
    expect(SITES.terminus).toMatchObject({ zone: 'ruins', x: 4, y: 25, name: 'Maglev Terminus' })
    expect(SITES.viaduct).toMatchObject({ zone: 'ruins', x: 21, y: 30, name: 'Hollow Viaduct' })
    expect(SITES.eastreach).toMatchObject({ zone: 'dunes', x: 98, y: 30, name: 'Eastreach Halt' })
    expect(SITES.tidepools).toMatchObject({ zone: 'coast', x: 233, y: 160, name: 'Fossil Tidepools' })
    expect(SITES.mirrorcrag).toMatchObject({ zone: 'coast', x: 231, y: 167, name: 'Mirrorlight Crag' })
    expect(SITES.overlook).toMatchObject({ zone: 'coast', x: 240, y: 110, name: 'Cartographer’s Overlook' })
    for (const id of ['signalhive', 'solarspur', 'rootvault', 'sporeloom', 'reefpost', 'tidewell', 'heliograph', 'terminus', 'bloomvault', 'viaduct', 'eastreach', 'tidepools', 'mirrorcrag', 'overlook'] as const) {
      const site = SITES[id]
      expect(site.x).toBeGreaterThanOrEqual(0)
      expect(site.y).toBeGreaterThanOrEqual(0)
      expect(site.x).toBeLessThan(WIDTH)
      expect(site.y).toBeLessThan(HEIGHT)
      expect(zoneAt(site.x, site.y)).toBe(site.zone)
      expect(zoneAt(site.log.x, site.log.y)).toBe(site.zone)
      expect(zoneAt(site.cache.x, site.cache.y)).toBe(site.zone)
      expect(terrain(site.log.x, site.log.y)).not.toBe('water')
      expect(terrain(site.cache.x, site.cache.y)).not.toBe('water')
      expect(walkable(site.log.x, site.log.y), `${id} log`).toBe(true)
      expect(walkable(site.cache.x, site.cache.y), `${id} cache`).toBe(true)
      expect(site.log.text.length).toBeGreaterThan(80)
      expect(site.cache.text.length).toBeGreaterThan(40)
    }
  })
})
