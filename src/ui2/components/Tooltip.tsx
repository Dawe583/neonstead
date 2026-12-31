import {
  Children,
  cloneElement,
  useId,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
} from 'react';
import { cx } from './utils';

export interface TooltipProps {
  content: ReactNode;
  /** Exactly one focusable trigger element (button, link, icon button…). */
  children: ReactElement;
  side?: 'top' | 'bottom' | 'left' | 'right';
  className?: string;
}

/**
 * Tooltip shown on hover AND keyboard focus (the bubble is revealed with
 * `:focus-within`, so it never depends on the mouse alone). The trigger is
 * cloned to wire `aria-describedby` to the tooltip text.
 */
export function Tooltip({ content, children, side = 'top', className }: TooltipProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const tooltipId = `nc-tooltip-${uid}`;
  const child = Children.only(children) as ReactElement<HTMLAttributes<HTMLElement>>;
  const describedBy = cx(child.props['aria-describedby'], tooltipId) || undefined;
  const trigger = cloneElement(child, {
    'aria-describedby': describedBy,
  } as Partial<HTMLAttributes<HTMLElement>>);

  return (
    <span className={cx('nc-tooltip', `nc-tooltip--${side}`, className)}>
      {trigger}
      <span id={tooltipId} role="tooltip" className="nc-tooltip__bubble">
        {content}
      </span>
    </span>
  );
}
