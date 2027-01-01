import { describe, expect, it } from 'vitest';
import {
  buttonClass,
  clamp,
  cx,
  meterPercent,
  nextEnabledIndex,
  toneClass,
} from './utils';

describe('cx', () => {
  it('joins truthy class parts and ignores falsy ones', () => {
    expect(cx('a', 'b', false, null, undefined, 'c')).toBe('a b c');
    expect(cx()).toBe('');
  });
});

describe('clamp', () => {
  it('clamps into the range', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-2, 0, 10)).toBe(0);
    expect(clamp(42, 0, 10)).toBe(10);
  });

  it('maps NaN to the minimum', () => {
    expect(clamp(Number.NaN, 3, 9)).toBe(3);
  });
});

describe('meterPercent', () => {
  it('converts value/max to a clamped percentage', () => {
    expect(meterPercent(5, 10)).toBe(50);
    expect(meterPercent(12, 10)).toBe(100);
    expect(meterPercent(-4, 10)).toBe(0);
  });

  it('returns 0 for a non-positive or invalid max', () => {
    expect(meterPercent(5, 0)).toBe(0);
    expect(meterPercent(5, -10)).toBe(0);
    expect(meterPercent(Number.NaN, 10)).toBe(0);
  });
});

describe('buttonClass', () => {
  it('builds the default classes', () => {
    expect(buttonClass()).toBe('nc-btn nc-btn--md');
  });

  it('adds variant, size and state modifiers', () => {
    expect(buttonClass({ variant: 'primary', size: 'lg' })).toBe(
      'nc-btn nc-btn--primary nc-btn--lg',
    );
    expect(buttonClass({ variant: 'ghost' })).toContain('nc-btn--ghost');
    expect(buttonClass({ variant: 'danger' })).toContain('nc-btn--danger');
    expect(buttonClass({ variant: 'subtle' })).toContain('nc-btn--subtle');
    expect(buttonClass({ loading: true })).toContain('is-loading');
    expect(buttonClass({ block: true })).toContain('nc-btn--block');
    expect(buttonClass({ iconOnly: true })).toContain('nc-btn--icon');
  });

  it('appends an external className last', () => {
    expect(buttonClass({ className: 'my-hud-btn' })).toBe('nc-btn nc-btn--md my-hud-btn');
  });
});

describe('toneClass', () => {
  it('appends the tone modifier only when provided', () => {
    expect(toneClass('nc-chip', 'mint')).toBe('nc-chip--mint');
    expect(toneClass('nc-chip')).toBe('nc-chip');
  });
});

describe('nextEnabledIndex', () => {
  const noneDisabled = () => false;

  it('moves forward and wraps around', () => {
    expect(nextEnabledIndex(0, 3, noneDisabled, 1)).toBe(1);
    expect(nextEnabledIndex(2, 3, noneDisabled, 1)).toBe(0);
  });

  it('moves backward and wraps around', () => {
    expect(nextEnabledIndex(0, 3, noneDisabled, -1)).toBe(2);
    expect(nextEnabledIndex(2, 3, noneDisabled, -1)).toBe(1);
  });

  it('skips disabled indices', () => {
    const disabled = (i: number) => i === 1;
    expect(nextEnabledIndex(0, 4, disabled, 1)).toBe(2);
    const disabledEnds = (i: number) => i === 0 || i === 2;
    expect(nextEnabledIndex(1, 3, disabledEnds, 1)).toBe(1);
  });

  it('returns -1 for an empty list', () => {
    expect(nextEnabledIndex(0, 0, noneDisabled, 1)).toBe(-1);
  });
});
