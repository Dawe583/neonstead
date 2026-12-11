import { expect, it } from 'vitest'
import { evaluateBudget } from '../tools/perf-smoke.mjs'

it('names the renderer metric that exceeds the smoke budget', () => {
  const failures = evaluateBudget({ frames: 40, flushes: 440, visibleObjects: 180 })
  expect(failures.some(failure => failure.includes('flushes/frame'))).toBe(true)
})

it('passes the current optimized renderer budget', () => {
  expect(evaluateBudget({ frames: 90, flushes: 360, visibleObjects: 180, effectCommands: 900 })).toEqual([])
})

it('guards native frame pacing and dynamic effect vertex generation', () => {
  const failures = evaluateBudget({ frames: 58, flushes: 240, visibleObjects: 180, effectCommands: 1800 })
  expect(failures.some(failure => failure.includes('frames'))).toBe(true)
  expect(failures.some(failure => failure.includes('effect commands'))).toBe(true)
})
