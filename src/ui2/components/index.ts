/**
 * L16 — Neonstead React design system barrel.
 *
 * Other UI lanes import everything from this barrel:
 *   import { Button, Panel, Icon, Tabs } from '../components';
 *
 * The co-located stylesheet is imported here once, so lanes using the barrel
 * get the full component styling without touching shell.css/tokens.css.
 */
import './components.css';

// Icons
export { Icon } from './Icon';
export type { IconProps } from './Icon';
export { ICONS, ICON_NAMES, isIconName } from './icons';
export type { IconName, IconNode, IconNodeAttrs, IconTag } from './icons';

// Shared helpers / types
export { buttonClass, clamp, cx, meterPercent, nextEnabledIndex, toneClass } from './utils';
export type {
  ButtonClassOptions,
  ButtonVariant,
  ComponentSize,
  MeterTone,
  Tone,
} from './utils';

// Primitives
export { VisuallyHidden } from './VisuallyHidden';
export type { VisuallyHiddenProps } from './VisuallyHidden';
export { Divider } from './Divider';
export type { DividerProps } from './Divider';
export { ScrollArea } from './ScrollArea';
export type { ScrollAreaProps } from './ScrollArea';

// Actions
export { Button } from './Button';
export type { ButtonProps } from './Button';
export { IconButton } from './IconButton';
export type { IconButtonProps } from './IconButton';

// Surfaces
export { Panel, GlassPanel } from './Panel';
export type { PanelProps } from './Panel';
export { Chip } from './Chip';
export type { ChipProps } from './Chip';
export { Badge } from './Badge';
export type { BadgeProps } from './Badge';

// Data display
export { Meter } from './Meter';
export type { MeterProps } from './Meter';

// Forms
export { Toggle } from './Toggle';
export type { ToggleProps } from './Toggle';
export { Slider } from './Slider';
export type { SliderProps } from './Slider';
export { SegmentedControl } from './SegmentedControl';
export type { SegmentedControlProps, SegmentedOption } from './SegmentedControl';

// Navigation / overlays
export { Tabs } from './Tabs';
export type { TabItem, TabsProps } from './Tabs';
export { Modal } from './Modal';
export type { ModalProps } from './Modal';
export { Tooltip } from './Tooltip';
export type { TooltipProps } from './Tooltip';
