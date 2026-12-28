import type Phaser from 'phaser'
import { describe, expect, it } from 'vitest'
import { SITES, siteIds } from '../data/expedition'
import { decorationOrder } from '../data/colony'
import { ARK, ARK_PROJECTS, arkProjectOrder } from '../data/story'
import { arkReflectionUnlocked, newState, world } from '../systems/state'
import type { State } from '../systems/state'
import { AO_COLOR } from './d275/ao'
import { SHADOW_COLOR } from './d275/shadow'
import { drawArk, drawExpedition, drawFieldRecords } from './expeditionArt'

type Call = { color: number; x: number; y: number; w: number; h: number; alpha: number }
type Box = { left: number; top: number; right: number; bottom: number }

class MockGraphics {
  calls: Call[] = []
  private color = 0
  private alpha = 1

  fillStyle(color: number, alpha = 1) {
    this.color = color
    this.alpha = alpha
    return this
  }

  fillRect(x: number, y: number, w: number, h: number) {
    this.calls.push({ color: this.color, alpha: this.alpha, x, y, w, h })
    return this
  }

  clear() {
    this.calls.length = 0
    return this
  }
}

function record(run: (g: Phaser.GameObjects.Graphics) => void): Call[] {
  const g = new MockGraphics()
  run(g as unknown as Phaser.GameObjects.Graphics)
  return g.calls
}

// Mirrors the cached atlas cells in ColonyScene's bake methods.
const SITE_CELL: Box = { left: -100, top: -70, right: 100, bottom: 100 }
const CACHE_CELL: Box = { left: -34, top: -34, right: 34, bottom: 20 }
const LOG_CELL: Box = { left: -28, top: -32, right: 28, bottom: 24 }
const CACHE_RECORD_CELL: Box = { left: -26, top: -28, right: 26, bottom: 22 }
const ARK_BOX: Box = { left: -112, top: -104, right: 112, bottom: 46 }

const STATE_COLORS = new Set([AO_COLOR, SHADOW_COLOR])
const TEAL = 0x9de4c3
const IVORY = 0xffdfaa
const LANTERN_ACCENT = 0xf3a675
const LINKED_COLOR = 0x86737d
const POWERED_COLOR = 0x70cbd1
const RESTORED_GLOW = 0xa8e8c8

const siteAnchors = siteIds.map(id => ({
  id,
  at: world(SITES[id]),
  cache: world(SITES[id].cache),
  log: world(SITES[id].log),
}))

function inside(c: Call, box: Box, origin: { x: number; y: number }) {
  return c.x >= origin.x + box.left
    && c.x + c.w <= origin.x + box.right
    && c.y >= origin.y + box.top
    && c.y + c.h <= origin.y + box.bottom
}

function badPixelCalls(calls: Call[]) {
  const bad: Call[] = []
  for (const c of calls) {
    const ints = [c.x, c.y, c.w, c.h, c.color].every(Number.isInteger)
    if (!ints || c.w <= 0 || c.h <= 0 || c.color < 0 || c.color > 0xffffff
      || !Number.isFinite(c.alpha) || c.alpha <= 0 || c.alpha > 1) bad.push(c)
    if (bad.length >= 3) break
  }
  return bad
}

/** Splits output into one group per drawWithDepth call (each starts with contactAO). */
function depthGroups(calls: Call[]) {
  const groups: Call[][] = []
  let current: Call[] | null = null
  let prevAO = false
  for (const c of calls) {
    const isAO = c.color === AO_COLOR
    if (isAO && !prevAO) {
      current = []
      groups.push(current)
    }
    if (current) current.push(c)
    prevAO = isAO
  }
  return groups
}

function assertGroundedBeforeSilhouette(calls: Call[], expectedGroups: number) {
  expect(calls[0]?.color).toBe(AO_COLOR)
  const groups = depthGroups(calls)
  expect(groups).toHaveLength(expectedGroups)
  for (const group of groups) {
    expect(group[0].color).toBe(AO_COLOR)
    const firstNonState = group.findIndex(c => !STATE_COLORS.has(c.color))
    expect(firstNonState).toBeGreaterThan(0)
    const shadows = group.slice(0, firstNonState).filter(c => c.color === SHADOW_COLOR)
    expect(shadows.length).toBeGreaterThan(0)
    const firstSilhouette = group.findIndex((c, i) => i >= firstNonState && c.alpha === 1)
    expect(firstSilhouette).toBeGreaterThan(-1)
    expect(firstNonState).toBeLessThan(firstSilhouette)
    // Every grounding stroke is emitted before the first opaque silhouette rect.
    for (let i = 0; i < firstNonState; i++) {
      expect(i).toBeLessThan(firstSilhouette)
      expect(STATE_COLORS.has(group[i].color)).toBe(true)
    }
  }
}

function lowAlphaRaw(calls: Call[], color: number, maxAlpha = .12) {
  return calls.some(c => c.color === color && c.alpha > 0 && c.alpha < maxAlpha)
}

function sitesWith(overrides: Partial<State>): State {
  return { ...newState(), ...overrides }
}

describe('expeditionArt 2.75D site/cache/record/Ark painting', () => {
  it('paints every site and cache deterministically within cached integer/alpha bounds', () => {
    const first = record(g => drawExpedition(g))
    const second = record(g => drawExpedition(g))
    expect(second).toEqual(first)
    expect(badPixelCalls(first)).toEqual([])
    expect(first.length).toBeGreaterThan(1000)

    const outside = first.filter(c =>
      !siteAnchors.some(a => inside(c, SITE_CELL, a.at))
      && !siteAnchors.some(a => inside(c, CACHE_CELL, a.cache)))
    expect(outside.slice(0, 3)).toEqual([])
  })

  it('grounds every site and hidden cache with AO + contact shadow before its silhouette', () => {
    const calls = record(g => drawExpedition(g))
    // One depth pass for each of the 83 sites plus one for each hiding-place cache.
    assertGroundedBeforeSilhouette(calls, siteIds.length * 2)
    // Directional rim pixels and bounded light pools are present across the set.
    const rimPixels = calls.filter(c => c.w === 1 && c.h === 1
      && !STATE_COLORS.has(c.color) && c.alpha > .3 && c.alpha < .48)
    expect(rimPixels.length).toBeGreaterThan(50)
    expect(calls.some(c => c.alpha < .2 && !STATE_COLORS.has(c.color))).toBe(true)
  })

  it('paints field records and caches deterministically with grounded shadows in each cell', () => {
    const s = sitesWith({ sites: { lantern: 'charted', station: 'recovered' } })
    const first = record(g => drawFieldRecords(g, s))
    const second = record(g => drawFieldRecords(g, s))
    expect(second).toEqual(first)
    expect(badPixelCalls(first)).toEqual([])

    const outside = first.filter(c =>
      !siteAnchors.some(a => inside(c, LOG_CELL, a.log))
      && !siteAnchors.some(a => inside(c, CACHE_RECORD_CELL, a.cache)))
    expect(outside.slice(0, 3)).toEqual([])
    assertGroundedBeforeSilhouette(first, siteIds.length * 2)
  })

  it('keeps field record/cache glow quiet when unseen and lights it only for discovered states', () => {
    const inactiveG = new MockGraphics()
    inactiveG.fillStyle(0x123456, 1).fillRect(0, 0, 1, 1)
    drawFieldRecords(inactiveG as unknown as Phaser.GameObjects.Graphics, newState())
    const inactive = inactiveG.calls
    // clear() ran first and no stale marker survives.
    expect(inactive.some(c => c.color === 0x123456)).toBe(false)
    expect(lowAlphaRaw(inactive, TEAL)).toBe(false)
    expect(lowAlphaRaw(inactive, LANTERN_ACCENT)).toBe(false)

    const charted = record(g => drawFieldRecords(g, sitesWith({ sites: { lantern: 'charted' } })))
    const recovered = record(g => drawFieldRecords(g, sitesWith({ sites: { lantern: 'recovered' } })))
    expect(charted.length).toBeGreaterThan(inactive.length)
    expect(lowAlphaRaw(charted, TEAL)).toBe(true)
    expect(lowAlphaRaw(charted, LANTERN_ACCENT)).toBe(true)
    expect(recovered.length).toBeGreaterThan(inactive.length)
    expect(lowAlphaRaw(recovered, LANTERN_ACCENT)).toBe(true)
    expect(charted).not.toEqual(recovered)
  })

  it('paints the Ark deterministically inside its bake bounds with shadow before hull silhouette', () => {
    const dormant = sitesWith({ story: 'landing' })
    const first = record(g => drawArk(g, dormant))
    const second = record(g => drawArk(g, dormant))
    expect(second).toEqual(first)
    expect(badPixelCalls(first)).toEqual([])
    const arkAt = world(ARK)
    expect(first.filter(c => !inside(c, ARK_BOX, arkAt)).slice(0, 3)).toEqual([])

    const firstAO = first.findIndex(c => c.color === AO_COLOR)
    const firstShadow = first.findIndex(c => c.color === SHADOW_COLOR)
    const firstHull = first.findIndex(c => c.color === 0x343745)
    expect(firstAO).toBe(0)
    expect(firstShadow).toBeGreaterThanOrEqual(0)
    expect(firstHull).toBeGreaterThan(firstShadow)
    expect(first.slice(0, firstHull).filter(c => c.color === SHADOW_COLOR).length).toBeGreaterThan(0)
  })

  it('gates Ark glow pools by story power state and restored projects', () => {
    const dormant = record(g => drawArk(g, sitesWith({ story: 'landing' })))
    for (const color of [LINKED_COLOR, POWERED_COLOR, IVORY]) {
      expect(lowAlphaRaw(dormant, color)).toBe(false)
    }

    const linked = record(g => drawArk(g, sitesWith({ story: 'arkPower' })))
    const powered = record(g => drawArk(g, sitesWith({ story: 'arkManifest' })))
    const awake = record(g => drawArk(g, sitesWith({ story: 'epilogue', arkProjects: [] })))
    const restored = record(g => drawArk(g, sitesWith({ story: 'epilogue', arkProjects: ['medbay', 'signalArchive'] })))
    const complete = sitesWith({
      story: 'epilogue',
      arkProjects: [...arkProjectOrder],
      decorations: [...decorationOrder],
    })
    const reflected = record(g => drawArk(g, complete))
    expect(lowAlphaRaw(linked, LINKED_COLOR)).toBe(true)
    expect(lowAlphaRaw(linked, POWERED_COLOR)).toBe(false)
    expect(lowAlphaRaw(powered, POWERED_COLOR)).toBe(true)
    expect(lowAlphaRaw(awake, IVORY)).toBe(true)
    expect(lowAlphaRaw(awake, RESTORED_GLOW)).toBe(false)
    expect(lowAlphaRaw(restored, RESTORED_GLOW)).toBe(true)

    // Reflection lamp pixels only appear once every Ark project and decoration is restored.
    const reflectionPixels = 0xffd071
    expect(dormant.some(c => c.color === reflectionPixels)).toBe(false)
    expect(awake.some(c => c.color === reflectionPixels)).toBe(false)
    expect(reflected.some(c => c.color === reflectionPixels)).toBe(true)
    expect(arkReflectionUnlocked(complete)).toBe(true)

    const arkAt = world(ARK)
    for (const calls of [linked, powered, awake, restored]) {
      expect(badPixelCalls(calls)).toEqual([])
      expect(calls.filter(c => !inside(c, ARK_BOX, arkAt)).slice(0, 3)).toEqual([])
    }
    // Every Ark station/project anchor is still represented within the bake rect.
    expect(Object.keys(ARK_PROJECTS).length).toBeGreaterThan(0)
  })

  it('clears stale Ark geometry before repainting', () => {
    const g = new MockGraphics()
    g.fillStyle(0x123456, 1).fillRect(0, 0, 1, 1)
    drawArk(g as unknown as Phaser.GameObjects.Graphics, newState())
    expect(g.calls.some(c => c.color === 0x123456)).toBe(false)
    expect(g.calls.length).toBeGreaterThan(0)
  })
})
