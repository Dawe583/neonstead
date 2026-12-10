import { expect, it } from 'vitest'
import { evaluateBudget } from '../tools/perf-smoke.mjs'

it('names the renderer metric that exceeds the smoke budget', () => {
  const failures = evaluateBudget({ frames: 40, flushes: 440, visibleObjects: 180 })
  expect(failures.some(failure => failure.includes('flushes/frame'))).toBe(true)
})

it('passes the current optimized renderer budget', () => {
  expect(evaluateBudget({ frames: 40, flushes: 240, visibleObjects: 180 })).toEqual([])
})
