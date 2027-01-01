import type { ReactNode } from 'react';
import { cx } from './utils';

export interface DividerProps {
  orientation?: 'horizontal' | 'vertical';
  /** Optional centred label; when set the divider becomes a labelled separator. */
  label?: ReactNode;
  className?: string;
}

/** Horizontal rule, vertical separator, or a labelled section divider. */
export function Divider({ orientation = 'horizontal', label, className }: DividerProps) {
  if (label !== undefined && label !== null && label !== '') {
    return (
      <div
        role="separator"
        aria-orientation={orientation}
        className={cx('nc-divider', 'nc-divider--label', `nc-divider--${orientation}`, className)}
      >
        <span className="nc-divider__line" aria-hidden="true" />
        <span className="nc-divider__label">{label}</span>
        <span className="nc-divider__line" aria-hidden="true" />
      </div>
    );
  }

  if (orientation === 'vertical') {
    return (
      <div
        role="separator"
        aria-orientation="vertical"
        className={cx('nc-divider', 'nc-divider--vertical', className)}
      />
    );
  }

  return <hr className={cx('nc-divider', className)} />;
}
