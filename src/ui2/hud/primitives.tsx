/**
 * HUD primitive seam — lane L17.
 *
 * The shared L16 design system (`../components`: Button / Chip / Meter /
 * Icon / Panel) is the canonical component library. This file is the single
 * adapter between the HUD components and that barrel:
 *
 *  - it keeps the HUD's own minimal prop types (so this lane stays
 *    self-consistent if the barrel surface shifts),
 *  - it maps HUD icon names onto the L16 SVG registry, falling back to the
 *    established unicode game glyphs for marks the registry does not have
 *    (resources, weather, menu/eye/star),
 *  - it keeps the global `n3d-` class hooks the shell styles target.
 *
 * The `n3d-h-` CSS bridge in `./hud.css` neutralizes the L16 Panel body wrapper
 * for cards whose `n3d-*` layout classes expect direct children.
 */
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react'
import {
  Button as DSButton,
  Chip as DSChip,
  Icon as DSIcon,
  Meter as DSMeter,
  Panel as DSPanel,
  type IconName as DSIconName,
  type MeterTone as DSMeterTone,
} from '../components'
import type { ResourceIconName, WeatherIconName } from './hudLogic'

/** Tiny className joiner (no external dependency). */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

/* ---------------------------------- Panel --------------------------------- */

export interface PanelProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode
}

/**
 * HUD card surface backed by the L16 Panel. The `n3d-h-card` hook lets hud.css
 * flatten the Panel's `.nc-panel__body` wrapper for the legacy `n3d-*` cards.
 */
export function Panel({ className, children, ...rest }: PanelProps) {
  return (
    <DSPanel className={cx('n3d-h-card', className)} {...rest}>
      {children}
    </DSPanel>
  )
}

/* ---------------------------------- Chip ---------------------------------- */

export type ChipTone = 'mint' | 'gold' | 'cyan' | 'pink'

export interface ChipProps {
  tone?: ChipTone
  className?: string
  children?: ReactNode
  title?: string
  id?: string
  'aria-label'?: string
  /** HUD integration/test hooks (`data-hud-*`, `data-resource`, …). */
  [key: `data-${string}`]: string | number | boolean | undefined
}

/**
 * Pill chip backed by the L16 Chip; tone maps onto the shared tone scale.
 * The base `nc-chip` class is always appended: L16's `toneClass` currently
 * emits only `nc-chip--<tone>` for toned chips, which would drop the base
 * layout styles (reported to the L16 lane).
 */
export function Chip({ tone, className, children, ...rest }: ChipProps) {
  return (
    <DSChip tone={tone ?? 'neutral'} className={cx('nc-chip', className)} {...rest}>
      {children}
    </DSChip>
  )
}

/* ---------------------------------- Meter --------------------------------- */

export type MeterTone = 'mint' | 'gold' | 'cyan' | 'pink' | 'danger'

export interface MeterProps {
  value: number
  max?: number
  /** Accessible name (the HUD renders its own visible label row). */
  label: string
  className?: string
  tone?: MeterTone
}

/** Track + fill meter backed by the L16 Meter, with meter-role semantics. */
export function Meter({ value, max = 100, label, className, tone = 'gold' }: MeterProps) {
  return (
    <DSMeter
      value={value}
      max={max}
      aria-label={label}
      className={className}
      tone={tone as DSMeterTone}
    />
  )
}

/* ---------------------------------- Icon ---------------------------------- */

export type UiIconName =
  | 'menu'
  | 'close'
  | 'photo'
  | 'hud'
  | 'marker'
  | 'arrow-right'
  | 'crew'
  | 'comfort'
  | 'level'

export type IconName = ResourceIconName | WeatherIconName | UiIconName

/** HUD names that have a matching L16 registry glyph. */
const DS_ICON_MAP: Partial<Record<IconName, DSIconName>> = {
  close: 'x',
  photo: 'camera',
  marker: 'target',
  'arrow-right': 'chevronRight',
  crew: 'users',
  comfort: 'home',
  circuit: 'circuit',
  'weather-rain': 'cloudRain',
  'weather-dust': 'wind',
  'weather-aurora': 'sparkles',
}

/** Unicode fallback glyphs for game-specific marks absent from the registry. */
const GLYPHS: Partial<Record<IconName, string>> = {
  alloy: '◆',
  seed: '▲',
  crop: '●',
  menu: '☰',
  hud: '👁',
  level: '⭐',
  'weather-clear': '☼',
  'weather-storm': '❖',
  'weather-unknown': '•',
}

export interface IconProps {
  name: IconName
  className?: string
  /** When provided the icon is exposed as a labelled image; otherwise decorative. */
  title?: string
}

/**
 * HUD icon: renders the L16 SVG glyph when the name maps to the registry,
 * otherwise the established unicode game glyph. Decorative by default.
 */
export function Icon({ name, className, title }: IconProps) {
  const classes = cx('n3d-h-icon', `n3d-h-icon--${name}`, className)
  const a11y = title
    ? { role: 'img' as const, 'aria-label': title }
    : { 'aria-hidden': true as const }
  const dsName = DS_ICON_MAP[name]
  return (
    <span className={classes} {...a11y}>
      {dsName ? (
        <DSIcon name={dsName} size={14} aria-hidden={title ? undefined : true} />
      ) : (
        GLYPHS[name]
      )}
    </span>
  )
}

/* --------------------------------- Button --------------------------------- */

export type ButtonVariant = 'default' | 'primary' | 'ghost' | 'icon'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
}

/**
 * Button adapter over the L16 Button.
 * - default/primary/ghost map straight onto L16 variants.
 * - icon renders the glass square (`n3d-iconbtn`) chrome around the L16 ghost
 *   button so the existing shell icon-button language is preserved.
 * The bespoke interaction pill is intentionally a native `n3d-prompt` button
 * in `InteractionPrompt` (its key-cap layout is HUD-specific).
 */
export function Button({
  variant = 'default',
  type = 'button',
  className,
  children,
  ...rest
}: ButtonProps) {
  if (variant === 'icon') {
    return (
      <DSButton
        type={type}
        variant="ghost"
        className={cx('n3d-glass', 'n3d-iconbtn', 'n3d-h-iconbtn', className)}
        {...rest}
      >
        {children}
      </DSButton>
    )
  }
  return (
    <DSButton
      type={type}
      variant={variant === 'primary' ? 'primary' : variant === 'ghost' ? 'ghost' : undefined}
      className={className}
      {...rest}
    >
      {children}
    </DSButton>
  )
}
