/**
 * AppDock — the single right-edge rail giving access to every main panel.
 *
 * Presentational only: the active overlay and open callback are owned by App.
 * Glyphs come from the L16 component registry; each control is a real button
 * with an accessible name, a visible label on wide viewports and a tooltip.
 */
import { Button, Icon } from '../components'
import type { IconName } from '../components'
import type { DockOverlayId, OverlayId } from './overlays'

interface DockItem {
  id: DockOverlayId
  icon: IconName
  label: string
}

const DOCK_ITEMS: readonly DockItem[] = [
  { id: 'atlas', icon: 'map', label: 'Sector atlas' },
  { id: 'journal', icon: 'book', label: 'Journal' },
  { id: 'casebook', icon: 'sparkles', label: 'Scanner casebook' },
  { id: 'colony', icon: 'home', label: 'Colony plans' },
  { id: 'crew', icon: 'users', label: 'Crew & skills' },
  { id: 'pack', icon: 'pack', label: 'Field pack' },
  { id: 'settings', icon: 'settings', label: 'Settings' },
  { id: 'pause', icon: 'pause', label: 'Pause menu' },
]

export interface AppDockProps {
  /** Currently open overlay (highlights its dock entry), or null in free play. */
  active: OverlayId | null
  onOpen: (id: DockOverlayId) => void
}

export function AppDock({ active, onOpen }: AppDockProps) {
  return (
    <nav className="n3d-dock" aria-label="Colony panels and menu">
      {DOCK_ITEMS.map(item => {
        const isActive = active === item.id
        const className = ['n3d-dock__btn', isActive ? 'is-active' : ''].filter(Boolean).join(' ')
        return (
          <Button
            key={item.id}
            variant="ghost"
            size="sm"
            className={className}
            leftIcon={<Icon name={item.icon} size={19} />}
            aria-label={item.label}
            aria-haspopup="dialog"
            aria-current={isActive ? 'true' : undefined}
            title={item.label}
            onClick={() => onOpen(item.id)}
          >
            <span className="n3d-dock__label">{item.label}</span>
          </Button>
        )
      })}
    </nav>
  )
}
