import type { HudViewModel } from '../hudViewModel'
import { clockAriaLabel } from './hudLogic'
import { Panel } from './primitives'

export interface ClockCardProps {
  hud: HudViewModel
}

/** In-game clock + day number. */
export function ClockCard({ hud }: ClockCardProps) {
  return (
    <Panel
      className="n3d-clock n3d-h-clock"
      role="group"
      aria-label={clockAriaLabel(hud)}
    >
      <div className="n3d-clock__time">{hud.clock}</div>
      <div className="n3d-clock__day">Day {hud.day}</div>
    </Panel>
  )
}
