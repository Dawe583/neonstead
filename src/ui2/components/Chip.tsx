import type { MouseEventHandler, ReactElement, ReactNode } from 'react';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { cx, toneClass, type Tone } from './utils';

export interface ChipProps {
  tone?: Tone;
  /** Optional leading icon (bundled name or custom element). */
  icon?: IconName | ReactElement;
  children?: ReactNode;
  className?: string;
  id?: string;
  title?: string;
  /** Accessible name override (chips with only an icon need this). */
  'aria-label'?: string;
  /** When provided the chip renders as a native button (keyboard operable). */
  onClick?: MouseEventHandler<HTMLButtonElement>;
  /** Pressed/selected state for toggle/filter chips. */
  selected?: boolean;
  disabled?: boolean;
}

function ChipContent({ icon, children }: { icon?: ChipProps['icon']; children?: ReactNode }) {
  return (
    <>
      {icon ? (
        typeof icon === 'string' ? (
          <Icon className="nc-chip__icon" name={icon as IconName} size={13} aria-hidden="true" />
        ) : (
          icon
        )
      ) : null}
      {children !== undefined && children !== null ? (
        <span className="nc-chip__label">{children}</span>
      ) : null}
    </>
  );
}

/**
 * Compact status/label pill. Presentational `<span>` by default; pass
 * `onClick` to render a native, keyboard-operable toggle/filter button.
 */
export function Chip({
  tone = 'neutral',
  icon,
  className,
  children,
  onClick,
  selected,
  disabled,
  ...rest
}: ChipProps) {
  const classes = cx(
    toneClass('nc-chip', tone === 'neutral' ? undefined : tone),
    onClick ? 'nc-chip--interactive' : null,
    selected ? 'is-selected' : null,
    className,
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={classes}
        onClick={onClick}
        disabled={disabled}
        aria-pressed={selected === undefined ? undefined : selected}
        {...rest}
      >
        <ChipContent icon={icon}>{children}</ChipContent>
      </button>
    );
  }

  return (
    <span className={classes} aria-disabled={disabled || undefined} {...rest}>
      <ChipContent icon={icon}>{children}</ChipContent>
    </span>
  );
}
