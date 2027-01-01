import type { HudViewModel } from '../hudViewModel'
import { Chip, Icon } from './primitives'

export interface ComfortChipProps {
  hud: HudViewModel
}

/** Colony comfort label from colonyVitals(). */
export function ComfortChip({ hud }: ComfortChipProps) {
  return (
    <Chip tone="gold" className="n3d-h-comfort" title="Colony comfort" data-hud-comfort>
      <Icon name="comfort" className="n3d-h-chip-ico" />
      {hud.comfortLabel}
    </Chip>
  )
}
