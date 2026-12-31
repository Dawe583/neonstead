import { describe, expect, it } from 'vitest';
import * as DS from './index';

/**
 * Runs in the default node environment on purpose: importing the barrel also
 * loads components.css, so this guards that the CSS import never breaks
 * pure/node test runs in lanes that import `../components`.
 */
describe('components barrel', () => {
  it('exports every component', () => {
    const components = [
      'Icon',
      'Button',
      'IconButton',
      'Panel',
      'GlassPanel',
      'Chip',
      'Badge',
      'Meter',
      'Toggle',
      'Slider',
      'Tabs',
      'Modal',
      'Tooltip',
      'ScrollArea',
      'SegmentedControl',
      'Divider',
      'VisuallyHidden',
    ] as const;
    for (const name of components) {
      expect(typeof (DS as Record<string, unknown>)[name]).toBe('function');
    }
  });

  it('exports icon registry + pure helpers', () => {
    expect(DS.ICON_NAMES).toHaveLength(32);
    expect(Object.keys(DS.ICONS)).toHaveLength(32);
    expect(typeof DS.isIconName).toBe('function');
    expect(typeof DS.cx).toBe('function');
    expect(typeof DS.clamp).toBe('function');
    expect(typeof DS.meterPercent).toBe('function');
    expect(typeof DS.buttonClass).toBe('function');
    expect(typeof DS.nextEnabledIndex).toBe('function');
    expect(typeof DS.toneClass).toBe('function');
  });

  it('buttonClass helper composes variant classes', () => {
    expect(DS.buttonClass({ variant: 'primary', size: 'sm' })).toContain('nc-btn--primary');
    expect(DS.buttonClass({ variant: 'danger' })).toContain('nc-btn--danger');
  });
});
