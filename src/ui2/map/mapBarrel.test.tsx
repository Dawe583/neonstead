import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import * as MapBarrel from './index'
import { ZONES, type Zone } from '../../data/world'
import { newState } from '../../systems/state'

const ZONE_KEYS = Object.keys(ZONES) as Zone[]

describe('map barrel', () => {
  it('exports the public component, selector and projection API', () => {
    expect(typeof MapBarrel.createMapViewModel).toBe('function')
    expect(typeof MapBarrel.Minimap).toBe('function')
    expect(typeof MapBarrel.SectorAtlasModal).toBe('function')
    expect(MapBarrel.MapScene).toBeTruthy() // memo exotic component
    expect(typeof MapBarrel.worldToMap).toBe('function')
    expect(typeof MapBarrel.tileToMap).toBe('function')
    expect(typeof MapBarrel.fitMapView).toBe('function')
    expect(typeof MapBarrel.fitBounds).toBe('function')
    expect(MapBarrel.ZONE_ORDER).toHaveLength(6)
  })

  it('server-renders the minimap and open atlas without NaN, and renders nothing when closed', () => {
    const vm = MapBarrel.createMapViewModel(newState())

    const mini = renderToStaticMarkup(<MapBarrel.Minimap vm={vm} onOpen={() => {}} />)
    expect(mini).toContain('n3d-map-minimap')
    expect(mini).not.toContain('NaN')

    const atlas = renderToStaticMarkup(
      <MapBarrel.SectorAtlasModal open onClose={() => {}} vm={vm} />,
    )
    expect(atlas).toContain('role="dialog"')
    expect(atlas).not.toContain('NaN')
    for (const name of Object.values(ZONES).map(z => z.name)) {
      expect(atlas).toContain(name)
    }

    const closed = renderToStaticMarkup(
      <MapBarrel.SectorAtlasModal open={false} onClose={() => {}} vm={vm} />,
    )
    expect(closed).toBe('')
  })

  it('server-renders seeded travel routes without NaN', () => {
    const state = newState()
    state.structures.push('relay')
    state.discovered = [...ZONE_KEYS]
    const vm = MapBarrel.createMapViewModel(state)
    expect(vm.routes).toHaveLength(5)
    const atlas = renderToStaticMarkup(
      <MapBarrel.SectorAtlasModal open onClose={() => {}} vm={vm} onTravel={() => {}} />,
    )
    expect(atlas).not.toContain('NaN')
    expect(atlas).toContain('n3d-map-routelist')
  })
})
