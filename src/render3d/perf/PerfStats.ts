/**
 * W23 — Lightweight 3D renderer telemetry.
 *
 * Reads `THREE.WebGLRenderer.info` (draw calls, triangles, geometries,
 * textures) and keeps a rolling frame-time window for FPS / p95 frame cost.
 * No Three.js import: tests and the React overlay use plain structural types.
 */

export interface RendererInfoLike {
  render: {
    calls: number
    triangles: number
    points?: number
    lines?: number
  }
  memory: {
    geometries: number
    textures: number
  }
  programs?: readonly unknown[]
}

export interface PerfSample {
  /** Rolling FPS derived from the frame-time window. */
  fps: number
  /** Mean frame time in milliseconds over the window. */
  frameMs: number
  /** 95th-percentile frame time in milliseconds over the window. */
  p95FrameMs: number
  /** WebGLRenderer.info.render.calls on the latest sample. */
  calls: number
  /** WebGLRenderer.info.render.triangles on the latest sample. */
  triangles: number
  /** WebGLRenderer.info.memory.geometries on the latest sample. */
  geometries: number
  /** WebGLRenderer.info.memory.textures on the latest sample. */
  textures: number
  /** Number of frames in the rolling window. */
  frames: number
}

export interface PerfBudget {
  minFps: number
  maxFrameMs: number
  maxCalls: number
  maxTriangles: number
  maxGeometries: number
  maxTextures: number
}

/**
 * Guardrails for the 2.5D client, not an FPS promise. Values are machine- and
 * GPU-dependent; the smoke procedure in tools/perf-3d.md explains how to read
 * them. `?perf=1` exposes a live readout for manual investigation.
 */
export const PERF_3D_BUDGET: PerfBudget = {
  minFps: 30,
  maxFrameMs: 33.34,
  maxCalls: 400,
  maxTriangles: 400_000,
  maxGeometries: 300,
  maxTextures: 128,
}

export const PERF_QUERY_KEY = 'perf'

/** Parse `?perf=1`, `?perf`, `?perf=true` (and reject `?perf=0`). */
export function perfQueryEnabled(search: string): boolean {
  const query = search.startsWith('?') ? search.slice(1) : search
  for (const part of query.split('&')) {
    if (!part) continue
    const eq = part.indexOf('=')
    const key = decodeURIComponent((eq < 0 ? part : part.slice(0, eq)).replace(/\+/g, ' '))
    if (key !== PERF_QUERY_KEY) continue
    if (eq < 0) return true
    const value = decodeURIComponent(part.slice(eq + 1).replace(/\+/g, ' ')).trim().toLowerCase()
    return value !== '' && value !== '0' && value !== 'false' && value !== 'off'
  }
  return false
}

/** Returns human-readable budget violations for a sample (empty = within budget). */
export function checkPerfBudget(sample: PerfSample, budget: PerfBudget = PERF_3D_BUDGET): string[] {
  const failures: string[] = []
  if (sample.fps < budget.minFps) failures.push(`fps ${sample.fps.toFixed(1)} < ${budget.minFps}`)
  if (sample.frameMs > budget.maxFrameMs) {
    failures.push(`frameMs ${sample.frameMs.toFixed(2)} > ${budget.maxFrameMs}`)
  }
  if (sample.calls > budget.maxCalls) failures.push(`calls ${sample.calls} > ${budget.maxCalls}`)
  if (sample.triangles > budget.maxTriangles) {
    failures.push(`triangles ${sample.triangles} > ${budget.maxTriangles}`)
  }
  if (sample.geometries > budget.maxGeometries) {
    failures.push(`geometries ${sample.geometries} > ${budget.maxGeometries}`)
  }
  if (sample.textures > budget.maxTextures) {
    failures.push(`textures ${sample.textures} > ${budget.maxTextures}`)
  }
  return failures
}

function percentile(sorted: readonly number[], q: number): number {
  if (sorted.length === 0) return 0
  const index = Math.min(sorted.length - 1, Math.ceil(sorted.length * q) - 1)
  return sorted[Math.max(0, index)]
}

/** Rolling-frame-performance meter driven once per Engine3D frame. */
export class PerfStats {
  private readonly windowSize: number
  private readonly frameMs: number[] = []
  private cursor = 0
  private count = 0
  private last: PerfSample | null = null

  constructor(windowSize = 60) {
    this.windowSize = Math.max(1, Math.floor(windowSize))
  }

  get latest(): PerfSample | null {
    return this.last
  }

  get frames(): number {
    return this.count
  }

  reset(): void {
    this.frameMs.length = 0
    this.cursor = 0
    this.count = 0
    this.last = null
  }

  /**
   * Record one rendered frame. `dtSeconds` comes from Engine3D's frame callback;
   * `info` comes from `engine.renderer.info` after `renderer.render(...)`.
   */
  sample(dtSeconds: number, info?: RendererInfoLike | null): PerfSample | null {
    if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return this.last
    const ms = Math.min(1000, dtSeconds * 1000)
    if (this.frameMs.length < this.windowSize) this.frameMs.push(ms)
    else {
      this.frameMs[this.cursor] = ms
      this.cursor = (this.cursor + 1) % this.windowSize
    }
    this.count++
    const mean = this.frameMs.length
      ? this.frameMs.reduce((sum, value) => sum + value, 0) / this.frameMs.length
      : 0
    const sorted = this.frameMs.slice().sort((a, b) => a - b)
    this.last = {
      fps: mean > 0 ? 1000 / mean : 0,
      frameMs: mean,
      p95FrameMs: percentile(sorted, 0.95),
      calls: info?.render?.calls ?? 0,
      triangles: info?.render?.triangles ?? 0,
      geometries: info?.memory?.geometries ?? 0,
      textures: info?.memory?.textures ?? 0,
      frames: this.count,
    }
    return this.last
  }

  /** Compact single-line readout for the `?perf=1` overlay. */
  format(): string {
    const s = this.last
    if (!s) return '3D perf: waiting for frames'
    return [
      `3D ${s.fps.toFixed(0)} FPS`,
      `${s.frameMs.toFixed(1)} ms (p95 ${s.p95FrameMs.toFixed(1)})`,
      `${s.calls} calls`,
      `${(s.triangles / 1000).toFixed(1)}k tris`,
      `${s.geometries} geo`,
      `${s.textures} tex`,
    ].join(' · ')
  }
}
