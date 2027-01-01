import { useId, type HTMLAttributes, type ReactNode } from 'react';
import { clamp, cx, meterPercent, type MeterTone } from './utils';

export interface MeterProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  value: number;
  max?: number;
  tone?: MeterTone;
  /** Visible label. When omitted, pass `aria-label` to name the meter. */
  label?: ReactNode;
  /** Show the numeric value at the end of the label row. */
  showValue?: boolean;
  /** Custom value text (e.g. "12 / 40" or "64%"). */
  formatValue?: (value: number, max: number, percent: number) => string;
}

/**
 * Labelled progress/stat meter. The track carries the `meter` role with
 * correct ARIA value attributes; the fill is decorative.
 */
export function Meter({
  value,
  max = 100,
  tone = 'mint',
  label,
  showValue = false,
  formatValue,
  className,
  ...rest
}: MeterProps) {
  const autoId = useId();
  const labelId = `nc-meter-label-${autoId}`;
  const percent = meterPercent(value, max);
  const valueText = formatValue
    ? formatValue(value, max, percent)
    : `${Math.round(value)} / ${Math.round(max)}`;

  return (
    <div className={cx('nc-meter', className)} {...rest}>
      {label || showValue ? (
        <div className="nc-meter__head">
          {label ? (
            <span id={labelId} className="nc-meter__label">
              {label}
            </span>
          ) : (
            <span className="nc-meter__label nc-meter__label--spacer" aria-hidden="true" />
          )}
          {showValue ? (
            <span className="nc-meter__value" data-testid="nc-meter-value">
              {valueText}
            </span>
          ) : null}
        </div>
      ) : null}
      <div
        className="nc-meter__track"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={clamp(value, 0, max)}
        aria-valuetext={valueText}
        aria-labelledby={label ? labelId : rest['aria-labelledby']}
        aria-label={label ? undefined : rest['aria-label']}
      >
        <div
          className={cx('nc-meter__fill', `nc-meter__fill--${tone}`)}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
