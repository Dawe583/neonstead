import type { ButtonHTMLAttributes, ReactElement, ReactNode } from 'react';
import { Icon } from './Icon';
import { isIconName, type IconName } from './icons';
import { buttonClass, type ButtonVariant, type ComponentSize } from './utils';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ComponentSize;
  /** Shows a spinner, disables interaction and marks the button busy. */
  loading?: boolean;
  /** Stretches the button to the width of its container. */
  block?: boolean;
  /** Bundled icon name or a custom element rendered before the label. */
  leftIcon?: IconName | ReactElement;
  /** Bundled icon name or a custom element rendered after the label. */
  rightIcon?: IconName | ReactElement;
}

function renderIcon(icon: IconName | ReactElement | undefined): ReactNode {
  if (icon === undefined || icon === null) return null;
  if (typeof icon === 'string') {
    if (isIconName(icon)) return <Icon name={icon} size={18} aria-hidden="true" />;
    return (
      <span className="nc-btn__glyph" aria-hidden="true">
        {icon}
      </span>
    );
  }
  return icon;
}

/**
 * Primary action control. Native `<button>` so Enter/Space, disabled state and
 * form participation come for free. Visible focus ring is provided by components.css.
 */
export function Button({
  variant,
  size,
  loading = false,
  block = false,
  leftIcon,
  rightIcon,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  const isDisabled = disabled || loading;
  return (
    <button
      type={type}
      className={buttonClass({ variant, size, loading, block, className })}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? (
        <span className="nc-btn__spinner" aria-hidden="true" data-testid="nc-spinner" />
      ) : (
        renderIcon(leftIcon)
      )}
      {children !== undefined && children !== null ? (
        <span className="nc-btn__label">{children}</span>
      ) : null}
      {!loading ? renderIcon(rightIcon) : null}
    </button>
  );
}
