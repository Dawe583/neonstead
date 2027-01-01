/**
 * Shared pure helpers for the Neonstead component library (L16).
 * No React / DOM imports here so these stay trivially unit-testable in node.
 */

export type Tone = 'mint' | 'gold' | 'cyan' | 'pink' | 'neutral';
export type MeterTone = Exclude<Tone, 'neutral'> | 'danger';
export type ButtonVariant = 'primary' | 'ghost' | 'danger' | 'subtle';
export type ComponentSize = 'sm' | 'md' | 'lg';

/** Join conditional class names. Mirrors the tiny `cx` convention used across the UI. */
export function cx(...parts: Array<string | false | null | undefined>): string {
  let out = '';
  for (const part of parts) {
    if (part) out += (out ? ' ' : '') + part;
  }
  return out;
}

export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Normalise a value/max pair to a 0..100 fill percentage.
 * A non-positive max yields 0 (avoids divide-by-zero / negative fills).
 */
export function meterPercent(value: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return 0;
  return clamp((value / max) * 100, 0, 100);
}

export interface ButtonClassOptions {
  variant?: ButtonVariant;
  size?: ComponentSize;
  loading?: boolean;
  block?: boolean;
  iconOnly?: boolean;
  className?: string;
}

/** Single source of truth for Button/IconButton class composition. */
export function buttonClass(options: ButtonClassOptions = {}): string {
  const { variant, size = 'md', loading, block, iconOnly, className } = options;
  return cx(
    'nc-btn',
    variant ? `nc-btn--${variant}` : null,
    `nc-btn--${size}`,
    loading ? 'is-loading' : null,
    block ? 'nc-btn--block' : null,
    iconOnly ? 'nc-btn--icon' : null,
    className,
  );
}

/** Build a `nc-<block>--<tone>` modifier class, returning the base when tone is absent. */
export function toneClass(block: string, tone?: string): string {
  return tone ? `${block}--${tone}` : block;
}

/** Select only enabled option indices, used by roving-tabindex widgets. */
export function nextEnabledIndex(
  current: number,
  count: number,
  isDisabled: (index: number) => boolean,
  direction: 1 | -1,
): number {
  if (count <= 0) return -1;
  let index = current;
  for (let step = 0; step < count; step += 1) {
    index = (index + direction + count) % count;
    if (!isDisabled(index)) return index;
  }
  return current;
}
