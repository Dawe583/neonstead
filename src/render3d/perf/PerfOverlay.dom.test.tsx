// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { createPerfOverlay, PerfOverlay } from './PerfOverlay'
import { PerfStats } from './PerfStats'

afterEach(cleanup)

function sampleStats(dt = 1 / 60, calls = 100, triangles = 20_000): PerfStats {
  const stats = new PerfStats()
  stats.sample(dt, { render: { calls, triangles }, memory: { geometries: 40, textures: 16 } })
  return stats
}

describe('PerfOverlay', () => {
  it('stays hidden unless ?perf=1 or enabled is true', () => {
    const stats = sampleStats()
    const { rerender } = render(<PerfOverlay stats={stats} enabled={false} />)
    expect(screen.queryByRole('status', { name: /3D renderer performance/i })).toBeNull()
    rerender(<PerfOverlay stats={stats} enabled />)
    expect(screen.getByRole('status', { name: /3D renderer performance/i }).textContent).toContain('100 calls')
  })

  it('shows over-budget warnings for slow frames', () => {
    render(<PerfOverlay stats={sampleStats(1 / 10, 500, 900_000)} enabled />)
    expect(screen.getByText(/over budget:/i).textContent).toContain('calls 500')
  })
})

describe('createPerfOverlay', () => {
  it('mounts, updates and disposes a DOM readout', () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const stats = sampleStats()
    const overlay = createPerfOverlay(host, stats, { enabled: true })
    expect(overlay.element?.textContent).toContain('100 calls')
    expect(overlay.element?.getAttribute('role')).toBe('status')

    stats.sample(1 / 60, { render: { calls: 222, triangles: 30_000 }, memory: { geometries: 40, textures: 16 } })
    overlay.update()
    expect(overlay.element?.textContent).toContain('222 calls')

    overlay.dispose()
    expect(host.childElementCount).toBe(0)
    host.remove()
  })

  it('is a no-op when disabled', () => {
    const host = document.createElement('div')
    const overlay = createPerfOverlay(host, sampleStats(), { enabled: false })
    expect(overlay.element).toBeNull()
    expect(host.childElementCount).toBe(0)
    overlay.update()
    overlay.dispose()
  })
})
