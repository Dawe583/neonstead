import type { HudViewModel } from '../hudViewModel'
import { Chip, Icon } from './primitives'

export interface LevelChipProps {
  hud: HudViewModel
}

/** Player level; the tooltip carries the XP progress that has no dedicated bar. */
export function LevelChip({ hud }: LevelChipProps) {
  return (
    <Chip
      className="n3d-h-level"
      title={`Level ${hud.level} · XP ${hud.xpInto}/${hud.xpNeed}`}
      data-hud-level={hud.level}
    >
      <Icon name="level" className="n3d-h-chip-ico" />
      Lv {hud.level}
    </Chip>
  )
}
