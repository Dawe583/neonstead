import { describe, expect, it } from 'vitest'
import {
  checkPerfBudget,
  PERF_3D_BUDGET,
  perfQueryEnabled,
  PerfStats,
  type RendererInfoLike,
} from './PerfStats'

const info = (calls: number, triangles: number, geometries: number, textures: number): RendererInfoLike => ({
  render: { calls, triangles },
  memory: { geometries, textures },
})

describe('perfQueryEnabled', () => {
  it('recognizes ?perf=1 and equivalent truthy forms', () => {
    for (const query of ['?perf=1', '?perf', '?foo=bar&perf=true', 'perf=on', '?perf=1&x=2']) {
      expect(perfQueryEnabled(query), query).toBe(true)
    }
  })

  it('rejects absent or explicitly disabled flags', () => {
    for (const query of ['', '?', '?perf=0', '?perf=false', '?perf=off', '?performance=1']) {
      expect(perfQueryEnabled(query), query).toBe(false)
    }
  })
})

describe('PerfStats', () => {
  it('computes rolling FPS, p95 and renderer counters from the latest info', () => {
    const stats = new PerfStats(4)
    const first = stats.sample(1 / 60, info(120, 42_000, 90, 32))!
    expect(first.frames).toBe(1)
    expect(first.fps).toBeCloseTo(60, 1)
    expect(first.calls).toBe(120)
    expect(first.triangles).toBe(42_000)
    expect(first.geometries).toBe(90)
    expect(first.textures).toBe(32)

    for (let i = 0; i < 10; i++) stats.sample(1 / 30, info(150, 50_000, 90, 32))
    const s = stats.latest!
    expect(s.frames).toBe(11)
    expect(s.fps).toBeCloseTo(30, 1)
    expect(s.frameMs).toBeCloseTo(1000 / 30, 1)
    expect(s.p95FrameMs).toBeCloseTo(1000 / 30, 1)
    expect(s.calls).toBe(150)
    expect(stats.format()).toContain('150 calls')
    expect(stats.format()).toContain('50.0k tris')
  })

  it('bounds the rolling window and ignores invalid dt', () => {
    const stats = new PerfStats(3)
    stats.sample(0, info(1, 1, 1, 1))
    stats.sample(-1, info(1, 1, 1, 1))
    stats.sample(Number.NaN, info(1, 1, 1, 1))
    expect(stats.frames).toBe(0)
    expect(stats.latest).toBeNull()
    expect(stats.format()).toBe('3D perf: waiting for frames')

    stats.sample(0.02, info(10, 100, 2, 3))
    stats.sample(0.04, info(10, 100, 2, 3))
    stats.sample(0.06, info(10, 100, 2, 3))
    stats.sample(0.01, info(10, 100, 2, 3))
    expect(stats.frames).toBe(4)
    expect(stats.latest!.frameMs).toBeCloseTo((40 + 60 + 10) / 3, 5)
    stats.reset()
    expect(stats.frames).toBe(0)
    expect(stats.latest).toBeNull()
  })

  it('reads missing info safely', () => {
    const stats = new PerfStats()
    const s = stats.sample(1 / 60)!
    expect(s.calls).toBe(0)
    expect(s.triangles).toBe(0)
    expect(s.geometries).toBe(0)
    expect(s.textures).toBe(0)
  })
})

describe('checkPerfBudget', () => {
  it('accepts a healthy sample', () => {
    const stats = new PerfStats()
    const s = stats.sample(1 / 60, info(180, 120_000, 120, 40))!
    expect(checkPerfBudget(s)).toEqual([])
  })

  it('reports every exceeded budget field', () => {
    const stats = new PerfStats()
    const s = stats.sample(1 / 10, info(PERF_3D_BUDGET.maxCalls + 1, PERF_3D_BUDGET.maxTriangles + 1, PERF_3D_BUDGET.maxGeometries + 1, PERF_3D_BUDGET.maxTextures + 1))!
    const failures = checkPerfBudget(s)
    expect(failures.some(f => f.startsWith('fps'))).toBe(true)
    expect(failures.some(f => f.startsWith('frameMs'))).toBe(true)
    expect(failures.some(f => f.startsWith('calls'))).toBe(true)
    expect(failures.some(f => f.startsWith('triangles'))).toBe(true)
    expect(failures.some(f => f.startsWith('geometries'))).toBe(true)
    expect(failures.some(f => f.startsWith('textures'))).toBe(true)
  })
})
