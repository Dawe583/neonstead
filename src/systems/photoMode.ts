export const playerInputBlocked = (panelOpen: boolean, photoMode: boolean) => panelOpen || photoMode

export const worldSimulationActive = (activePlay: boolean, panelOpen: boolean, transitioning: boolean) =>
  activePlay && !panelOpen && !transitioning

export type PhotoZoomAction = 'in' | 'out' | 'reset'

export function nextPhotoZoom(current: number, action: PhotoZoomAction) {
  const next = action === 'reset' ? 1 : current * (action === 'in' ? 1.2 : .8)
  return Math.max(.75, Math.min(1.5, Number(next.toFixed(3))))
}
