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
  /** When provided, a photo-mode toggle is shown in the quick-actions row. */
  onTogglePhoto?(): void
  /** When provided, an interface (HUD) visibility toggle is shown. */
  onToggleHud?(): void
}

/**
 * Top three-column grid, matching the original inline HUD regions:
 * left = brand + location, center = objective, right = clock/actions + resources.
 *
 * The right column is split into two rows so the 4 resource chips and the
 * quick-action buttons never exceed the ~385px column at 1280px or push the
 * stack into the right-edge minimap rail.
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

      <div className="n3d-top__right n3d-h-top__right">
        <div
          className="n3d-resources n3d-h-resources"
          role="group"
          aria-label="Resources and quick actions"
        >
          <div className="n3d-h-quickrow">
            <ClockCard hud={hud} />
            <div className="n3d-h-quickactions" role="group" aria-label="Quick actions">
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
          <div className="n3d-h-resrow">
            <ResourceBar hud={hud} />
          </div>
        </div>
      </div>
    </div>
  )
}
