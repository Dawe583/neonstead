import type { HudViewModel } from '../hudViewModel'
import { weatherIcon } from './hudLogic'
import { Icon, Panel } from './primitives'

export interface LocationCardProps {
  hud: HudViewModel
}

/** Current zone + weather, with a semantic weather glyph. */
export function LocationCard({ hud }: LocationCardProps) {
  return (
    <Panel className="n3d-location n3d-h-location">
      <div className="n3d-location__row">
        <span className="n3d-h-location__pin" aria-hidden="true" />
        <span className="n3d-location__name">{hud.zoneName}</span>
      </div>
      <div className="n3d-location__weather">
        <Icon name={weatherIcon(hud.weatherKind)} className="n3d-h-weather-ico" />
        <span>{hud.weatherLabel}</span>
      </div>
    </Panel>
  )
}
