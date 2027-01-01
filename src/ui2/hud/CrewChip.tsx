import type { HudViewModel } from '../hudViewModel'
import { Chip, Icon } from './primitives'

export interface CrewChipProps {
  hud: HudViewModel
}

/** Crew roster count, e.g. 0/4. */
export function CrewChip({ hud }: CrewChipProps) {
  return (
    <Chip tone="mint" className="n3d-h-crew" title="Crew aboard" data-hud-crew>
      <Icon name="crew" className="n3d-h-chip-ico" />
      Crew {hud.crewCount}/{hud.crewMax}
    </Chip>
  )
}
