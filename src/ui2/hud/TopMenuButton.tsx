import { Button, Icon } from './primitives'

export interface TopMenuButtonProps {
  onMenu(): void
  /** Accessible label / tooltip; defaults to the field menu. */
  label?: string
}

/** Top-right hamburger button. The orchestrator decides whether it opens the field menu or saves & exits. */
export function TopMenuButton({ onMenu, label = 'Open menu' }: TopMenuButtonProps) {
  return (
    <Button variant="icon" onClick={onMenu} aria-label={label} title={label} data-hud-menu>
      <Icon name="menu" />
    </Button>
  )
}
