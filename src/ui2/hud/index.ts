/**
 * L17 gameplay HUD barrel.
 *
 * The orchestrator replaces the inline HUD in `src/ui2/App.tsx` with:
 *   import { HudRoot } from './ui2/hud'
 * and wires controller.interact / controller.dismissMessage / menu actions.
 */
export { HudRoot } from './HudRoot'
export type { HudRootProps } from './HudRoot'

export { TopBar } from './TopBar'
export type { TopBarProps } from './TopBar'

export { LocationCard } from './LocationCard'
export type { LocationCardProps } from './LocationCard'

export { ClockCard } from './ClockCard'
export type { ClockCardProps } from './ClockCard'

export { ResourceBar } from './ResourceBar'
export type { ResourceBarProps } from './ResourceBar'

export { TopMenuButton } from './TopMenuButton'
export type { TopMenuButtonProps } from './TopMenuButton'

export { ObjectiveCard } from './ObjectiveCard'
export type { ObjectiveCardProps } from './ObjectiveCard'

export { VitalsStack } from './VitalsStack'
export type { VitalsStackProps } from './VitalsStack'

export { EnergyMeter } from './EnergyMeter'
export type { EnergyMeterProps } from './EnergyMeter'

export { CrewChip } from './CrewChip'
export type { CrewChipProps } from './CrewChip'

export { ComfortChip } from './ComfortChip'
export type { ComfortChipProps } from './ComfortChip'

export { LevelChip } from './LevelChip'
export type { LevelChipProps } from './LevelChip'

export { InteractionPrompt } from './InteractionPrompt'
export type { InteractionPromptProps } from './InteractionPrompt'

export { MessageCard } from './MessageCard'
export type { MessageCardProps } from './MessageCard'

export { Toast } from './Toast'
export type { ToastProps } from './Toast'

export { ControlsHint } from './ControlsHint'

export { Button, Chip, Meter, Icon, Panel, cx } from './primitives'
export type {
  ButtonProps,
  ButtonVariant,
  ChipProps,
  ChipTone,
  IconName,
  IconProps,
  MeterProps,
  PanelProps,
} from './primitives'

export {
  clampPct,
  clockAriaLabel,
  controlsHintList,
  energyPct,
  energyTone,
  promptVisible,
  resourceList,
  weatherIcon,
} from './hudLogic'
export type {
  ControlsHintDatum,
  EnergyTone,
  ResourceDatum,
  ResourceIconName,
  ResourceKey,
  WeatherIconName,
} from './hudLogic'

export {
  HUD_ICON_BUTTON_PX,
  HUD_MIN_TARGET_PX,
  HUD_OBJECTIVE_MAX_PX,
  HUD_QUICK_ACTION_GAP_PX,
  HUD_RAIL_TOP_OFFSET_PX,
  HUD_TOP_GRID_GAP_PX,
  clearsMinimapRail,
  hudA11yAudit,
  hudLayoutBudget,
  hudMarginFor,
} from './hudLayout'
export type {
  HudA11yIssue,
  HudBudgetOptions,
  HudControlA11y,
  HudLayoutBudget,
} from './hudLayout'

// Re-export the frozen view-model contract so App can import the whole HUD
// surface (component + selector + types) from one barrel.
export { formatClock, selectHud } from '../hudViewModel'
export type {
  HudMessageVM,
  HudPromptVM,
  HudTransient,
  HudViewModel,
} from '../hudViewModel'
