import { expect, it } from 'vitest'
import { evaluateBudget } from '../tools/perf-smoke.mjs'

it('names the renderer metric that exceeds the smoke budget', () => {
  const failures = evaluateBudget({ frames: 40, flushes: 440, visibleObjects: 180 })
  expect(failures.some(failure => failure.includes('flushes/frame'))).toBe(true)
})

it('passes the current optimized renderer budget', () => {
  expect(evaluateBudget({ frames: 90, flushes: 360, visibleObjects: 180, effectCommands: 240 })).toEqual([])
})

it('guards native frame pacing and dynamic effect vertex generation', () => {
  const failures = evaluateBudget({ frames: 58, flushes: 240, visibleObjects: 180, effectCommands: 310 })
  expect(failures.some(failure => failure.includes('frames'))).toBe(true)
  expect(failures.some(failure => failure.includes('effect commands'))).toBe(true)
})

it('guards additive bloom fill area', () => {
  const failures = evaluateBudget({ frames: 90, flushes: 360, visibleObjects: 180, effectCommands: 240, bloomArea: 190000 })
  expect(failures.some(failure => failure.includes('bloom area'))).toBe(true)
})

it('guards typewriter-driven full HUD repaints', () => {
  const failures = evaluateBudget({ frames: 90, flushes: 360, visibleObjects: 180, typewriterRepaints: 24 })
  expect(failures.some(failure => failure.includes('typewriter repaints'))).toBe(true)
})

it('guards walking and typewriter-driven HUD repaints together', () => {
  const failures = evaluateBudget({ frames: 90, flushes: 360, visibleObjects: 180, typewriterRepaints: 1, walkingRepaints: 3 })
  expect(failures.some(failure => failure.includes('walking repaints'))).toBe(true)
})
