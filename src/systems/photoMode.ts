export const playerInputBlocked = (panelOpen: boolean, photoMode: boolean) => panelOpen || photoMode

export const worldSimulationActive = (activePlay: boolean, panelOpen: boolean, transitioning: boolean) =>
  activePlay && !panelOpen && !transitioning

export type PhotoZoomAction = 'in' | 'out' | 'reset'

export function nextPhotoZoom(current: number, action: PhotoZoomAction) {
  const next = action === 'reset' ? 1 : current * (action === 'in' ? 1.2 : .8)
  return Math.max(.75, Math.min(1.5, Number(next.toFixed(3))))
}

export type PhotoPanAction = 'up' | 'down' | 'left' | 'right'

export function nextPhotoPan(current: { x: number; y: number }, action: PhotoPanAction) {
  const step = 24
  const limit = 96
  const x = current.x + (action === 'right' ? step : action === 'left' ? -step : 0)
  const y = current.y + (action === 'down' ? step : action === 'up' ? -step : 0)
  return { x: Math.max(-limit, Math.min(limit, x)), y: Math.max(-limit, Math.min(limit, y)) }
}
