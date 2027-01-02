import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import type * as THREE from 'three'
import type { WorldMarker } from '../../render3d/contracts'
import { layoutWorldLabels, type ViewportSize } from './projection'
import './worldLabels.css'

export interface WorldLabelsProps {
  /** Markers in simulation-pixel coordinates (see `deriveMarkers`). */
  markers: readonly WorldMarker[]
  /** Live orthographic camera; may also be resolved lazily via `getCamera`. */
  camera?: THREE.Camera | null
  getCamera?: () => THREE.Camera | null
  /** CSS pixel viewport; defaults to 1280x720 for deterministic SSR/tests. */
  viewport?: ViewportSize
  /** Called when the interactive prompt tag is activated. */
  onInteract?: () => void
  /** Camera-refresh interval in ms (default 50 ≈ 20 Hz; 0 disables polling). */
  refreshMs?: number
}

/**
 * Crisp DOM labels anchored to 3D world positions.
 *
 * Every label is positioned with a GPU-composited `translate3d`, no bitmap
 * scaling or blur. Only interactive markers accept pointer events; the root
 * layer and decorative name tags stay click-through so the canvas and HUD work
 * normally.
 */
export function WorldLabels({
  markers,
  camera,
  getCamera,
  viewport,
  onInteract,
  refreshMs = 50,
}: WorldLabelsProps) {
  const [tick, setTick] = useState(0)
  const hasCamera = Boolean(camera || getCamera)

  useEffect(() => {
    if (!hasCamera || !refreshMs || markers.length === 0) return
    const id = window.setInterval(() => setTick(t => (t + 1) % 1000000), refreshMs)
    return () => window.clearInterval(id)
  }, [hasCamera, refreshMs, markers.length])

  const resolvedCamera = camera ?? (getCamera ? getCamera() : null)
  const view = viewport ?? { width: 1280, height: 720 }
  const projected = useMemo(
    () => layoutWorldLabels(markers, resolvedCamera, view),
    // `tick` intentionally refreshes projection as the camera moves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [markers, resolvedCamera, view.width, view.height, tick],
  )

  return (
    <div className="n3d-wl-layer" data-world-labels>
      {projected.map(({ marker, screen }) => {
        if (!screen.visible) return null
        const style: CSSProperties = {
          transform: `translate3d(${screen.x.toFixed(1)}px, ${screen.y.toFixed(1)}px, 0)`,
        }
        const classes = `n3d-wl-item n3d-wl-item--${marker.kind} n3d-wl-item--${marker.tone ?? 'neutral'}`
        if (marker.kind === 'interact' && onInteract) {
          return (
            <div key={marker.id} className={classes} data-world-label={marker.id} style={style}>
              <button
                type="button"
                className="n3d-wl-btn"
                aria-label={`Interact: ${marker.text ?? 'Act'}`}
                aria-keyshortcuts="E"
                onClick={onInteract}
              >
                <span className="n3d-wl-btn__key" aria-hidden="true">E</span>
                <span className="n3d-wl-btn__text">{marker.text}</span>
              </button>
            </div>
          )
        }
        return (
          <div
            key={marker.id}
            className={classes}
            data-world-label={marker.id}
            style={style}
            aria-hidden="true"
          >
            <span className="n3d-wl-tag">{marker.text ?? ''}</span>
          </div>
        )
      })}
    </div>
  )
}
