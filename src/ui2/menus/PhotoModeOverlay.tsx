import { useEffect, useRef } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Button, IconButton } from './controls'

export const PHOTO_ZOOM_MIN = 0.6
export const PHOTO_ZOOM_MAX = 2.4
export const PHOTO_ZOOM_STEP = 0.15

export function clampPhotoZoom(value: number): number {
  if (!Number.isFinite(value)) return 1
  return Math.round(Math.max(PHOTO_ZOOM_MIN, Math.min(PHOTO_ZOOM_MAX, value)) * 100) / 100
}

export interface PhotoModeOverlayProps {
  /** Current zoom multiplier (1 = default framing). */
  zoom: number
  /** Absolute zoom target; the overlay clamps before calling. */
  onZoom: (zoom: number) => void
  /**
   * Discrete pan intent per button/key press. Components pass a unit vector:
   * (-1,0) left, (1,0) right, (0,-1) up, (0,1) down.
   */
  onPan: (dx: number, dy: number) => void
  onExit: () => void
  /** Optional reset; defaults to onZoom(1). */
  onReset?: () => void
  minZoom?: number
  maxZoom?: number
}

export function PhotoModeOverlay({
  zoom,
  onZoom,
  onPan,
  onExit,
  onReset,
  minZoom = PHOTO_ZOOM_MIN,
  maxZoom = PHOTO_ZOOM_MAX,
}: PhotoModeOverlayProps) {
  const toolbarRef = useRef<HTMLDivElement | null>(null)
  // Keep the global key handler stable while always calling the latest props.
  const latest = useRef({ zoom, onZoom, onPan, onExit, onReset, minZoom, maxZoom })
  latest.current = { zoom, onZoom, onPan, onExit, onReset, minZoom, maxZoom }

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null
    toolbarRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing =
        !!target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)

      // Exit works even when a control (e.g. the zoom slider) has focus.
      if (event.key === 'Escape' || event.key === 'F8') {
        event.preventDefault()
        event.stopPropagation()
        latest.current.onExit()
        return
      }
      // Let form controls (the zoom slider) own their arrow/+/- keys.
      if (typing) return

      const p = latest.current
      let handled = true
      switch (event.key) {
        case 'ArrowLeft':
          p.onPan(-1, 0)
          break
        case 'ArrowRight':
          p.onPan(1, 0)
          break
        case 'ArrowUp':
          p.onPan(0, -1)
          break
        case 'ArrowDown':
          p.onPan(0, 1)
          break
        case '+':
        case '=':
          p.onZoom(clampPhotoZoom(Math.min(p.maxZoom, p.zoom + PHOTO_ZOOM_STEP)))
          break
        case '-':
        case '_':
          p.onZoom(clampPhotoZoom(Math.max(p.minZoom, p.zoom - PHOTO_ZOOM_STEP)))
          break
        case '0':
          if (p.onReset) p.onReset()
          else p.onZoom(1)
          break
        default:
          handled = false
      }
      if (handled) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    // Capture phase on window so photo keys beat the game controller's
    // bubble-phase window listener.
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      if (previouslyFocused?.isConnected) previouslyFocused.focus()
    }
  }, [])

  // Keys that bubble through the toolbar are owned by photo mode; stop them
  // reaching the game controller without preventing their default action.
  const handleRootKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    event.stopPropagation()
  }

  const zoomOut = () => onZoom(clampPhotoZoom(Math.max(minZoom, zoom - PHOTO_ZOOM_STEP)))
  const zoomIn = () => onZoom(clampPhotoZoom(Math.min(maxZoom, zoom + PHOTO_ZOOM_STEP)))
  const reset = () => (onReset ? onReset() : onZoom(1))
  const zoomPct = Math.round(zoom * 100)

  return (
    <div className="n3d-m-photo" role="region" aria-label="Photo mode" onKeyDown={handleRootKeyDown}>
      <div className="n3d-m-photo__frame" aria-hidden="true">
        <span className="n3d-m-photo__corner n3d-m-photo__corner--tl" />
        <span className="n3d-m-photo__corner n3d-m-photo__corner--tr" />
        <span className="n3d-m-photo__corner n3d-m-photo__corner--bl" />
        <span className="n3d-m-photo__corner n3d-m-photo__corner--br" />
        <span className="n3d-m-photo__third n3d-m-photo__third--v1" />
        <span className="n3d-m-photo__third n3d-m-photo__third--v2" />
        <span className="n3d-m-photo__third n3d-m-photo__third--h1" />
        <span className="n3d-m-photo__third n3d-m-photo__third--h2" />
      </div>

      <div
        ref={toolbarRef}
        className="n3d-m-photo__bar n3d-m-glass"
        role="toolbar"
        aria-label="Photo mode controls"
        tabIndex={-1}
      >
        <span className="n3d-m-photo__badge">PHOTO</span>

        <div className="n3d-m-photo__zoom" role="group" aria-label="Zoom">
          <IconButton label="Zoom out" onClick={zoomOut} disabled={zoom <= minZoom + 0.001}>
            −
          </IconButton>
          <input
            className="n3d-m-photo__slider"
            type="range"
            min={minZoom}
            max={maxZoom}
            step={0.01}
            value={zoom}
            onChange={event => onZoom(clampPhotoZoom(Number(event.target.value)))}
            aria-label="Photo zoom"
            aria-valuetext={`${zoomPct} percent`}
          />
          <IconButton label="Zoom in" onClick={zoomIn} disabled={zoom >= maxZoom - 0.001}>
            +
          </IconButton>
          <span className="n3d-m-photo__zoom-value" aria-hidden="true">
            {zoomPct}%
          </span>
          <Button size="sm" variant="ghost" onClick={reset} aria-label="Reset framing">
            Reset
          </Button>
        </div>

        <div className="n3d-m-photo__pad" role="group" aria-label="Pan frame">
          <IconButton label="Pan up" className="n3d-m-photo__pad-up" onClick={() => onPan(0, -1)}>
            ↑
          </IconButton>
          <IconButton label="Pan left" className="n3d-m-photo__pad-left" onClick={() => onPan(-1, 0)}>
            ←
          </IconButton>
          <IconButton label="Pan down" className="n3d-m-photo__pad-down" onClick={() => onPan(0, 1)}>
            ↓
          </IconButton>
          <IconButton label="Pan right" className="n3d-m-photo__pad-right" onClick={() => onPan(1, 0)}>
            →
          </IconButton>
        </div>

        <Button variant="danger" size="sm" onClick={onExit} aria-keyshortcuts="Escape F8">
          Exit <span aria-hidden="true">F8 / Esc</span>
        </Button>
      </div>
    </div>
  )
}
