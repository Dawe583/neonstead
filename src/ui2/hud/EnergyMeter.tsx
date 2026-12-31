import type { HudViewModel } from '../hudViewModel'
import { energyPct, energyTone } from './hudLogic'
import { Meter, Panel, cx } from './primitives'

export interface EnergyMeterProps {
  hud: HudViewModel
}

/** Energy readout + tone-aware progress bar. */
export function EnergyMeter({ hud }: EnergyMeterProps) {
  const pct = energyPct(hud)
  const tone = energyTone(pct)
  return (
    <Panel
      className={cx('n3d-energy', 'n3d-h-energy', `n3d-h-energy--${tone}`)}
      data-energy-tone={tone}
    >
      <div className="n3d-energy__row">
        <span>Energy</span>
        <span>
          {hud.energy}/{hud.energyMax}
        </span>
      </div>
      <Meter value={hud.energy} max={hud.energyMax} label="Energy" />
    </Panel>
  )
}
