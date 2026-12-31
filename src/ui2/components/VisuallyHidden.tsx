import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from './utils';

export interface VisuallyHiddenProps extends HTMLAttributes<HTMLSpanElement> {
  children: ReactNode;
}

/**
 * Hides content visually while keeping it available to assistive technology.
 * Uses the standard clip pattern (not `display: none`).
 */
export function VisuallyHidden({ children, className, ...rest }: VisuallyHiddenProps) {
  return (
    <span className={cx('nc-vh', className)} {...rest}>
      {children}
    </span>
  );
}
