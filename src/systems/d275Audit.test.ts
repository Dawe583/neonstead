import { describe, expect, it } from 'vitest'
import { sunShadowOffset } from '../scenes/depth'
import {
  auditDepthSuite, auditSourceDepth, D275_CUE_LIMITATION, DEPTH_LAYERS, depthLayerFor, sunConsistency,
} from './d275Audit'

const RICH = `
  // ambient occlusion + contact shadow, beveled parapet, rim light, bounce halo
  // applyRelief(sunShadowOffset(m)); directionalShadow()
`

describe('d275 static cue audit', () => {
  it('detects every recognized cue and exposes its limitation', () => {
    const audit = auditSourceDepth(RICH, 'src/scenes/buildings.ts')
    expect(audit.score).toBe(1)
    expect(audit.cues).toHaveLength(8)
    expect(audit.gaps).toHaveLength(0)
    expect(D275_CUE_LIMITATION).toMatch(/visual correctness/i)
  })

  it('flags flat-surface risks on ungrounded draw calls and explicit flat markers', () => {
    const plain = auditSourceDepth('ctx.fillRect(0, 0, 10, 10)', 'src/scenes/ground.ts')
    expect(plain.score).toBe(0)
    expect(plain.cues).toEqual([])
    expect(plain.gaps.some(g => g.includes('drawing calls without grounding'))).toBe(true)

    const flat = auditSourceDepth('// flat shading\nconst ao = 1', 'src/scenes/art.ts')
    expect(flat.gaps.some(g => g.includes('explicit flat or unshaded'))).toBe(true)

    const nonString = auditSourceDepth(undefined as unknown as string, 'x.ts')
    expect(nonString.score).toBe(0)
    expect(nonString.gaps.length).toBeGreaterThanOrEqual(8)
  })

  it('maps files onto the eight render layers', () => {
    expect(depthLayerFor('src/scenes/HudScene.ts')).toBe('hud')
    expect(depthLayerFor('src/scenes/titleArt.ts')).toBe('hud')
    expect(depthLayerFor('src/scenes/interiorArt.ts')).toBe('interiors')
    expect(depthLayerFor('src/scenes/ground.ts')).toBe('ground')
    expect(depthLayerFor('src/scenes/buildings.ts')).toBe('buildings')
    expect(depthLayerFor('src/scenes/sprites.ts')).toBe('actors')
    expect(depthLayerFor('src/scenes/expeditionLights.ts')).toBe('lighting')
    expect(depthLayerFor('src/scenes/expeditionArt.ts')).toBe('sites')
    expect(depthLayerFor('src/scenes/art.ts')).toBe('props')
    expect(DEPTH_LAYERS).toHaveLength(8)
  })

  it('aggregates suite coverage, mean score and per-layer gaps', () => {
    const suite = auditDepthSuite({
      'src/scenes/ground.ts': '// ambient occlusion applyRelief',
      'src/scenes/buildings.ts': RICH,
      'src/scenes/art.ts': '// flat fill',
      'src/scenes/HudScene.ts': '',
    })
    expect(suite.total).toBe(4)
    expect(suite.covered).toBe(2)
    expect(suite.score).toBeGreaterThan(0)
    expect(suite.score).toBeLessThanOrEqual(1)
    expect(suite.byLayer.ground.covered).toBe(1)
    expect(suite.byLayer.buildings.score).toBe(1)
    expect(suite.byLayer.actors.total).toBe(0)
    expect(suite.byLayer.props.gaps.some(g => g.startsWith('src/scenes/art.ts:'))).toBe(true)
    expect(suite.gaps.some(g => g.startsWith('src/scenes/HudScene.ts:'))).toBe(true)
    expect(Object.keys(suite.byLayer).sort()).toEqual([...DEPTH_LAYERS].sort())
    const empty = auditDepthSuite({})
    expect(empty.score).toBe(0)
    expect(empty.total).toBe(0)
  })

  it('checks sun consistency against real sunShadowOffset output', () => {
    const west = sunConsistency([330, 420])
    expect(west.consistent).toBe(true)
    expect(west.directions).toEqual(['west', 'west'])
    expect(west.offsets[0]).toEqual(sunShadowOffset(330))
    expect(west.offsets[0].dx).toBeLessThan(0)

    const noon = sunConsistency([748, 750, 752])
    expect(noon.consistent).toBe(true)
    expect(noon.directions.every(d => d === 'neutral')).toBe(true)

    const east = sunConsistency([1080, 1170 - 1])
    expect(east.consistent).toBe(true)
    expect(east.offsets.at(-1)!.dx).toBeGreaterThan(0)

    const mixed = sunConsistency([330, 1170])
    expect(mixed.consistent).toBe(false)
    expect(mixed.issues.join(' ')).toMatch(/disagrees/i)

    const bad = sunConsistency([Number.NaN])
    expect(bad.consistent).toBe(false)
    expect(bad.directions).toEqual(['neutral'])
    expect(Number.isNaN(bad.offsets[0].dx)).toBe(true)
  })
})
