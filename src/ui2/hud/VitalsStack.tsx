import type { HudViewModel } from '../hudViewModel'
import { ComfortChip } from './ComfortChip'
import { CrewChip } from './CrewChip'
import { EnergyMeter } from './EnergyMeter'
import { LevelChip } from './LevelChip'

export interface VitalsStackProps {
  hud: HudViewModel
}

/** Bottom-left cluster: energy meter plus crew / comfort / level chips. */
export function VitalsStack({ hud }: VitalsStackProps) {
  return (
    <div className="n3d-bottom-left n3d-h-vitals" data-hud-region="vitals">
      <EnergyMeter hud={hud} />
      <div className="n3d-h-vitals__chips">
        <CrewChip hud={hud} />
        <ComfortChip hud={hud} />
        <LevelChip hud={hud} />
      </div>
    </div>
  )
}
