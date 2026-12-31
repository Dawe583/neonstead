import type { HTMLAttributes, ReactNode } from 'react';
import { cx, toneClass, type Tone } from './utils';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
  /** Render a small dot instead of content (e.g. presence indicator). */
  dot?: boolean;
  children?: ReactNode;
}

/** Count/status badge. With `dot` it renders an empty 8px marker. */
export function Badge({ tone = 'mint', dot = false, className, children, ...rest }: BadgeProps) {
  if (dot) {
    return (
      <span
        {...rest}
        role="img"
        className={cx(toneClass('nc-badge nc-badge--dot', tone), className)}
        aria-label={rest['aria-label'] ?? 'status indicator'}
      />
    );
  }
  return (
    <span className={cx(toneClass('nc-badge', tone), className)} {...rest}>
      {children}
    </span>
  );
}
