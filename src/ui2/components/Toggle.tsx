import { useId, type ReactNode } from 'react';
import { cx } from './utils';

interface ToggleCommonProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  className?: string;
  id?: string;
}

export type ToggleProps = ToggleCommonProps &
  (
    | { label: ReactNode; 'aria-label'?: string }
    | { label?: undefined; 'aria-label': string }
  );

/**
 * Switch control (`role="switch"` + `aria-checked`). The visible label and the
 * switch are linked with htmlFor/id; without a visible label an `aria-label`
 * is required by the prop types.
 */
export function Toggle({
  checked,
  onChange,
  disabled = false,
  label,
  className,
  id,
  ...rest
}: ToggleProps) {
  const autoId = useId();
  const switchId = id ?? `nc-toggle-${autoId}`;
  const ariaLabel = rest['aria-label'];

  return (
    <span className={cx('nc-toggle', disabled && 'is-disabled', className)}>
      <button
        type="button"
        id={switchId}
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel}
        disabled={disabled}
        className="nc-toggle__switch"
        onClick={() => onChange(!checked)}
      >
        <span className="nc-toggle__thumb" aria-hidden="true" />
      </button>
      {label ? (
        <label htmlFor={switchId} className="nc-toggle__label">
          {label}
        </label>
      ) : null}
    </span>
  );
}
