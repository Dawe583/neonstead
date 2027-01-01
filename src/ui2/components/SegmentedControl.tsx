import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { cx, nextEnabledIndex, type ComponentSize } from './utils';

export interface SegmentedOption {
  value: string;
  label: ReactNode;
  icon?: IconName;
  disabled?: boolean;
}

export interface SegmentedControlProps {
  options: SegmentedOption[];
  value: string;
  onChange: (value: string) => void;
  /** Required accessible name for the radiogroup. */
  ariaLabel: string;
  size?: ComponentSize;
  className?: string;
}

/**
 * Single-choice segmented control with radio semantics and arrow-key support.
 * Selection follows focus (automatic activation), matching the tabs pattern.
 */
export function SegmentedControl({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'md',
  className,
}: SegmentedControlProps) {
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedIndex = Math.max(0, options.findIndex(option => option.value === value));
  const rovingIndex = options[selectedIndex]?.disabled
    ? Math.max(0, options.findIndex(option => !option.disabled))
    : selectedIndex;

  const selectAt = (event: KeyboardEvent<HTMLDivElement>, index: number) => {
    event.preventDefault();
    const option = options[index];
    itemRefs.current[index]?.focus();
    if (option && !option.disabled && option.value !== value) onChange(option.value);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const disabledAt = (index: number) => Boolean(options[index]?.disabled);
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      const target = nextEnabledIndex(rovingIndex, options.length, disabledAt, 1);
      if (target >= 0) selectAt(event, target);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      const target = nextEnabledIndex(rovingIndex, options.length, disabledAt, -1);
      if (target >= 0) selectAt(event, target);
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cx('nc-seg', `nc-seg--${size}`, className)}
      onKeyDown={onKeyDown}
    >
      {options.map((option, index) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            ref={element => {
              itemRefs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            disabled={option.disabled}
            tabIndex={index === rovingIndex ? 0 : -1}
            className={cx('nc-seg__item', checked && 'is-active')}
            onClick={() => {
              if (!option.disabled) onChange(option.value);
            }}
          >
            {option.icon ? <Icon name={option.icon} size={16} aria-hidden="true" /> : null}
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
