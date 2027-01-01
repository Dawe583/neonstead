import { useId, type CSSProperties, type ReactNode } from 'react';
import { clamp, cx } from './utils';

export interface SliderProps {
  /** Visible label — the input is linked to it via htmlFor/id. */
  label: ReactNode;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  /** Custom readout shown next to the label. Defaults to the raw value. */
  formatValue?: (value: number) => string;
  className?: string;
  id?: string;
}

/**
 * Labelled range input. Keyboard behaviour (arrows, Home/End, PageUp/Down) is
 * provided natively by `<input type="range">`; the fill follows the value via
 * a `--fill` custom property consumed by components.css.
 */
export function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  disabled = false,
  formatValue,
  className,
  id,
}: SliderProps) {
  const autoId = useId();
  const inputId = id ?? `nc-slider-${autoId}`;
  const percent = clamp(((value - min) / (max - min)) * 100, 0, 100);
  const fillStyle = { '--nc-fill': `${percent}%` } as CSSProperties;

  return (
    <div className={cx('nc-slider', disabled && 'is-disabled', className)}>
      <div className="nc-slider__head">
        <label htmlFor={inputId} className="nc-slider__label">
          {label}
        </label>
        <output htmlFor={inputId} className="nc-slider__value">
          {formatValue ? formatValue(value) : value}
        </output>
      </div>
      <input
        id={inputId}
        type="range"
        className="nc-slider__input"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        style={fillStyle}
        onChange={event => onChange(Number(event.target.value))}
      />
    </div>
  );
}
