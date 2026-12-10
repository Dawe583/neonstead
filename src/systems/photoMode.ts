export const playerInputBlocked = (panelOpen: boolean, photoMode: boolean) => panelOpen || photoMode

export const worldSimulationActive = (activePlay: boolean, panelOpen: boolean, transitioning: boolean) =>
  activePlay && !panelOpen && !transitioning
