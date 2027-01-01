import { describe, expect, it } from 'vitest';
import { ICONS, ICON_NAMES, isIconName, type IconNode } from './icons';

const EXPECTED_ICONS = [
  'play',
  'pause',
  'settings',
  'map',
  'book',
  'users',
  'pack',
  'x',
  'check',
  'chevronRight',
  'chevronDown',
  'bolt',
  'leaf',
  'circuit',
  'diamond',
  'soundOn',
  'soundOff',
  'music',
  'maximize',
  'camera',
  'home',
  'save',
  'upload',
  'download',
  'plus',
  'minus',
  'target',
  'clock',
  'cloudRain',
  'wind',
  'sparkles',
  'help',
] as const;

describe('icon registry', () => {
  it('exposes exactly the 32 required icon names in order', () => {
    expect(ICON_NAMES).toEqual([...EXPECTED_ICONS]);
    expect(ICON_NAMES).toHaveLength(32);
  });

  it('has no duplicate names', () => {
    expect(new Set(ICON_NAMES).size).toBe(ICON_NAMES.length);
  });

  it('has a non-empty, well-formed node list for every icon', () => {
    for (const name of ICON_NAMES) {
      const nodes = ICONS[name];
      expect(Array.isArray(nodes)).toBe(true);
      expect(nodes.length).toBeGreaterThan(0);
      for (const node of nodes as IconNode[]) {
        expect(['path', 'circle', 'rect', 'line', 'polyline']).toContain(node.tag);
        expect(node.attrs).toBeTruthy();
        if (node.tag === 'path') expect(typeof node.attrs.d).toBe('string');
        if (node.tag === 'circle') {
          expect(typeof node.attrs.cx).toBe('number');
          expect(typeof node.attrs.cy).toBe('number');
          expect(typeof node.attrs.r).toBe('number');
        }
        if (node.tag === 'rect') {
          expect(typeof node.attrs.x).toBe('number');
          expect(typeof node.attrs.y).toBe('number');
          expect(typeof node.attrs.width).toBe('number');
          expect(typeof node.attrs.height).toBe('number');
        }
        if (node.tag === 'line') {
          expect(typeof node.attrs.x1).toBe('number');
          expect(typeof node.attrs.y1).toBe('number');
          expect(typeof node.attrs.x2).toBe('number');
          expect(typeof node.attrs.y2).toBe('number');
        }
        if (node.tag === 'polyline') expect(typeof node.attrs.points).toBe('string');
      }
    }
  });

  it('keeps the ICONS record keys exactly aligned with ICON_NAMES', () => {
    expect(Object.keys(ICONS).sort()).toEqual([...ICON_NAMES].sort());
  });

  it('isIconName narrows correctly', () => {
    for (const name of ICON_NAMES) expect(isIconName(name)).toBe(true);
    expect(isIconName('not-an-icon')).toBe(false);
    expect(isIconName('')).toBe(false);
  });
});
