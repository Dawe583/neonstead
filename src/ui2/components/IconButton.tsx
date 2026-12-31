import type { ButtonHTMLAttributes } from 'react';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { buttonClass, type ButtonVariant, type ComponentSize } from './utils';

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'children'> {
  /** Accessible name — required because the button contains only an icon. */
  'aria-label': string;
  icon: IconName;
  variant?: ButtonVariant;
  size?: ComponentSize;
  /** Optional visible tooltip text; when omitted the aria-label still names the control. */
  title?: string;
}

/** Square 44px icon-only button. `aria-label` is mandatory at the type level. */
export function IconButton({
  icon,
  variant,
  size = 'md',
  className,
  title,
  ...rest
}: IconButtonProps) {
  const iconSize = size === 'lg' ? 22 : size === 'sm' ? 17 : 19;
  return (
    <button
      type="button"
      className={buttonClass({ variant, size, iconOnly: true, className: `nc-iconbtn ${className ?? ''}`.trim() })}
      title={title}
      {...rest}
    >
      <Icon name={icon} size={iconSize} aria-hidden="true" />
    </button>
  );
}
