import type { HudViewModel } from '../hudViewModel'
import { ClockCard } from './ClockCard'
import { LocationCard } from './LocationCard'
import { ObjectiveCard } from './ObjectiveCard'
import { ResourceBar } from './ResourceBar'
import { TopMenuButton } from './TopMenuButton'
import { Button, Icon } from './primitives'

export interface TopBarProps {
  hud: HudViewModel
  onMenu(): void
  /** When provided, a photo-mode toggle is shown in the resource row. */
  onTogglePhoto?(): void
  /** When provided, an interface (HUD) visibility toggle is shown. */
  onToggleHud?(): void
}

/**
 * Top three-column grid, matching the original inline HUD regions:
 * left = brand + location, center = objective, right = clock + resources/menu.
 */
export function TopBar({ hud, onMenu, onTogglePhoto, onToggleHud }: TopBarProps) {
  return (
    <div className="n3d-top n3d-h-top" data-hud-region="top">
      <div className="n3d-top__left">
        <div className="n3d-eyebrow n3d-h-brand">Neonstead · 2.5D</div>
        <LocationCard hud={hud} />
      </div>

      <div className="n3d-top__center">
        <ObjectiveCard hud={hud} />
      </div>

      <div className="n3d-top__right">
        <ClockCard hud={hud} />
        <div
          className="n3d-resources n3d-h-resources"
          role="group"
          aria-label="Resources and quick actions"
        >
          <ResourceBar hud={hud} />
          <TopMenuButton onMenu={onMenu} />
          {onTogglePhoto && (
            <Button
              variant="icon"
              onClick={onTogglePhoto}
              aria-label="Toggle photo mode"
              title="Photo mode"
              data-hud-photo
            >
              <Icon name="photo" />
            </Button>
          )}
          {onToggleHud && (
            <Button
              variant="icon"
              onClick={onToggleHud}
              aria-label="Toggle interface panels"
              title="Hide interface (H)"
              data-hud-toggle
            >
              <Icon name="hud" />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
