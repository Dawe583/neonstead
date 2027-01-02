import { useEffect, useState } from 'react'
import { checkPerfBudget, PerfStats, perfQueryEnabled, type PerfSample } from './PerfStats'

export interface PerfOverlayProps {
  stats: PerfStats
  /** Show only when `?perf=1` is present (defaults to reading window.location.search). */
  enabled?: boolean
  /** Poll rate in ms for the DOM readout (does not add render work). */
  intervalMs?: number
}

/** Small, non-interactive telemetry readout gated by `?perf=1`. */
export function PerfOverlay({ stats, enabled, intervalMs = 250 }: PerfOverlayProps) {
  const [sample, setSample] = useState<PerfSample | null>(() => stats.latest)
  const visible = enabled ?? (typeof window !== 'undefined' && perfQueryEnabled(window.location.search))

  useEffect(() => {
    if (!visible) return
    setSample(stats.latest)
    const id = window.setInterval(() => setSample(stats.latest), intervalMs)
    return () => window.clearInterval(id)
  }, [visible, stats, intervalMs])

  if (!visible) return null
  const failures = sample ? checkPerfBudget(sample) : []
  return (
    <div className="n3d-perf" role="status" aria-label="3D renderer performance" data-perf-overlay="true">
      <span className="n3d-perf__line">{stats.format()}</span>
      {failures.length > 0 && (
        <span className="n3d-perf__warn" data-perf-warning="true">
          over budget: {failures.join('; ')}
        </span>
      )}
    </div>
  )
}

/**
 * Framework-free DOM overlay for `Engine3D` consumers that do not mount React.
 * Call `update()` after each render; call `dispose()` on teardown.
 */
export function createPerfOverlay(
  host: HTMLElement,
  stats: PerfStats,
  opts: { enabled?: boolean } = {},
): { update: () => void; dispose: () => void; element: HTMLElement | null } {
  const enabled = opts.enabled ?? perfQueryEnabled(window.location.search)
  if (!enabled) return { update: () => {}, dispose: () => {}, element: null }

  const element = document.createElement('div')
  element.className = 'n3d-perf'
  element.setAttribute('role', 'status')
  element.setAttribute('aria-label', '3D renderer performance')
  element.dataset.perfOverlay = 'true'
  const line = document.createElement('span')
  line.className = 'n3d-perf__line'
  const warn = document.createElement('span')
  warn.className = 'n3d-perf__warn'
  element.append(line, warn)
  host.appendChild(element)

  const update = () => {
    line.textContent = stats.format()
    const failures = stats.latest ? checkPerfBudget(stats.latest) : []
    warn.textContent = failures.length ? `over budget: ${failures.join('; ')}` : ''
    warn.dataset.perfWarning = failures.length ? 'true' : 'false'
  }
  update()

  return {
    element,
    update,
    dispose: () => element.remove(),
  }
}
