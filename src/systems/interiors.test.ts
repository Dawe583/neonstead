import { describe, expect, it } from 'vitest'
import { INTERIORS, ROOM_EXIT, ROOM_SPAWN, interiorIds } from '../data/interiors'
import { canOccupyInterior, enteringInterior, exteriorDoor, interiorTarget, leavingInterior, nearbyInterior } from './interiors'
import { canOccupy, interact, newState } from './state'

describe('building interiors', () => {
  it.each(interiorIds)('enters %s through a walkable, south-facing doorway', id => {
    const s = newState()
    const door = exteriorDoor(id)
    const before = { x: door.x, y: door.y + 4 }
    Object.assign(s, door)
    expect(canOccupy(s, before.x, before.y)).toBe(true)
    expect(canOccupy(s, door.x, door.y)).toBe(true)
    if (id === 'watchroom') {
      expect(nearbyInterior(s)).toBeUndefined()
      s.story = 'epilogue'
      s.sites = { waystationnine: 'charted', burnedwaystation: 'charted' }
      s.logDays = { waystationnine: 1, burnedwaystation: 1 }
      expect(nearbyInterior(s)).toBe(id)
      expect(enteringInterior(s, before)).toBeUndefined()
      return
    }
    if (id !== 'lantern') {
      expect(enteringInterior(s, before)).toBeUndefined()
      if (id === 'galley') s.story = 'arkManifest'
      else s.structures.push(id)
    }
    expect(canOccupy(s, door.x, door.y)).toBe(true)
    expect(enteringInterior(s, before)).toBe(id)
    expect(enteringInterior(s, { ...before, y: door.y - 1 })).toBeUndefined()
    expect(enteringInterior({ ...s, x: door.x + 7 }, before)).toBeUndefined()
  })

  it.each(interiorIds)('keeps the %s room navigable between exit and stations', id => {
    const queue = [ROOM_SPAWN]
    const seen = new Set<string>()
    const reached = new Set()
    let exit = false
    for (let i = 0; i < queue.length; i++) {
      const point = queue[i]
      const key = `${point.x},${point.y}`
      if (seen.has(key) || !canOccupyInterior(id, point.x, point.y)) continue
      seen.add(key)
      exit ||= leavingInterior(point)
      const station = interiorTarget(id, point)
      if (station) reached.add(station)
      for (const [x, y] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) queue.push({ x: point.x + x, y: point.y + y })
    }
    expect(exit).toBe(true)
    expect(leavingInterior(ROOM_SPAWN)).toBe(false)
    expect(leavingInterior({ x: ROOM_EXIT.x + 12, y: ROOM_EXIT.y })).toBe(false)
    expect(reached.size).toBe(INTERIORS[id].stations.length)
  })


  it('places a real canteen station inside the Water Condenser', () => {
    expect(INTERIORS.condenser).toBeDefined()
    expect(INTERIORS.condenser.name).toBe('Water Condenser')
    expect(INTERIORS.condenser.stations).toContainEqual(expect.objectContaining({
      action: { type: 'condense' },
    }))
  })


  it('places a real tuning station inside the Signal Relay', () => {
    expect(INTERIORS.relay).toBeDefined()
    expect(INTERIORS.relay.name).toBe('Signal Relay')
    expect(INTERIORS.relay.stations).toContainEqual(expect.objectContaining({
      action: { type: 'tune' },
    }))
  })





  it('places three reachable phase calibration stations inside the Signal Relay', () => {
    const calibration = INTERIORS.relay.stations.filter(station => station.action.type === 'calibrate')
    expect(calibration).toHaveLength(3)
    expect(new Set(calibration.map(station => station.action.id))).toEqual(new Set(['amber', 'cyan', 'violet']))
  })

  it('places a shelter preparation station inside the Field Habitat', () => {
    expect(INTERIORS.habitat.stations).toContainEqual(expect.objectContaining({
      action: { type: 'secure' },
    }))
  })

  it('places the active conversion station inside the Scrap Foundry', () => {
    expect(INTERIORS.refinery.stations).toContainEqual(expect.objectContaining({
      action: { type: 'smelt' },
    }))
  })

  it('uses the Glowhouse nursery station for Emberroot', () => {
    expect(INTERIORS.greenhouse.stations).toContainEqual(expect.objectContaining({
      action: { type: 'nursery' },
    }))
  })

  it('places real scanning and weather planning stations inside the Sky Scanner', () => {
    expect(INTERIORS.observatory).toBeDefined()
    expect(INTERIORS.observatory.name).toBe('Sky Scanner')
    expect(INTERIORS.observatory.stations).toContainEqual(expect.objectContaining({
      action: { type: 'scan' },
    }))
    expect(INTERIORS.observatory.stations).toContainEqual(expect.objectContaining({
      action: { type: 'forecast' },
      label: 'Read weather planning board',
    }))
  })

  it('uses the existing rest, upgrade, hydroponics and depot discovery state', () => {
    const s = newState()
    s.story = 'triangulate'
    s.structures.push('habitat', 'condenser', 'relay', 'refinery', 'observatory', 'greenhouse')
    s.energy = 0
    interact(s, INTERIORS.habitat.stations[0].action)
    expect(s.energy).toBeGreaterThan(0)
    expect(s.day).toBe(2)
    s.inventory.alloy = s.inventory.circuit = 10
    s.inventory.alloy = 2
    s.inventory.circuit = 0
    interact(s, INTERIORS.refinery.stations[0].action)
    expect(s.inventory).toMatchObject({ alloy: 0, circuit: 1 })
    expect(s.smeltedDay).toBe(s.day)
    interact(s, INTERIORS.greenhouse.stations[0].action)
    expect(s.nursery).toBe('tilled')
    expect(s.plot).toBe('bare')
    s.day = 8
    s.energy = 4
    interact(s, INTERIORS.condenser.stations[0].action)
    expect(s.energy).toBe(6)
    s.inventory.circuit = 0
    interact(s, INTERIORS.relay.stations[0].action)
    expect(s.inventory.circuit).toBe(1)
    s.day++
    interact(s, INTERIORS.observatory.stations[0].action)
    expect(s.inventory.circuit).toBeGreaterThan(1)
    interact(s, INTERIORS.lantern.stations[0].action)
    expect(s.sites.lantern).toBe('charted')
    interact(s, { type: 'site-cache', id: 'lantern' })
    expect(s.sites.lantern).toBe('recovered')
  })
})
