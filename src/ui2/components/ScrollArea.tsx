import type { CSSProperties, HTMLAttributes } from 'react';
import { cx } from './utils';

export interface ScrollAreaProps extends HTMLAttributes<HTMLDivElement> {
  /** Fixed height (number => px). */
  height?: number | string;
  /** Maximum height before scrolling starts (number => px). */
  maxHeight?: number | string;
}

function toCssSize(value: number | string | undefined): string | undefined {
  if (value === undefined) return undefined;
  return typeof value === 'number' ? `${value}px` : value;
}

/**
 * Styled overflow container with a slim themed scrollbar. Keyboard-focusable
 * by default so scroll-only content can be reached; pass `tabIndex={-1}` to opt out.
 */
export function ScrollArea({
  height,
  maxHeight,
  className,
  style,
  tabIndex,
  ...rest
}: ScrollAreaProps) {
  const sizing: CSSProperties = {
    height: toCssSize(height),
    maxHeight: toCssSize(maxHeight),
  };
  return (
    <div
      {...rest}
      tabIndex={tabIndex ?? 0}
      className={cx('nc-scroll', className)}
      style={{ ...sizing, ...style }}
    />
  );
}
