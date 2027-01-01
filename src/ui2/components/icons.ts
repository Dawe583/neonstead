/**
 * Inline SVG icon registry for the Neonstead component library.
 *
 * Icons are stored as framework-agnostic node descriptors (not JSX) so the
 * registry stays pure and unit-testable in node. `Icon.tsx` renders them.
 * All marks are 24x24, stroke-based and inherit `currentColor`.
 */

export const ICON_NAMES = [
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

export type IconName = (typeof ICON_NAMES)[number];

export type IconTag = 'path' | 'circle' | 'rect' | 'line' | 'polyline';

export interface IconNodeAttrs {
  d?: string;
  points?: string;
  cx?: number;
  cy?: number;
  r?: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  rx?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
}

export interface IconNode {
  tag: IconTag;
  attrs: IconNodeAttrs;
}

const p = (d: string, attrs: IconNodeAttrs = {}): IconNode => ({ tag: 'path', attrs: { d, ...attrs } });
const circle = (cx: number, cy: number, r: number): IconNode => ({ tag: 'circle', attrs: { cx, cy, r } });
const rect = (x: number, y: number, width: number, height: number, rx = 0): IconNode => ({
  tag: 'rect',
  attrs: { x, y, width, height, rx },
});
const line = (x1: number, y1: number, x2: number, y2: number): IconNode => ({
  tag: 'line',
  attrs: { x1, y1, x2, y2 },
});
const polyline = (points: string): IconNode => ({ tag: 'polyline', attrs: { points } });

/** Filled mark (play/pause) — solid currentColor instead of an outline. */
const solid = (node: IconNode): IconNode => ({
  ...node,
  attrs: { ...node.attrs, fill: 'currentColor', stroke: 'none' },
});

export const ICONS: Record<IconName, IconNode[]> = {
  play: [solid(p('M8 5.2v13.6c0 .8.87 1.3 1.56.88l10.2-6.8a1.04 1.04 0 0 0 0-1.76L9.56 4.32A1.04 1.04 0 0 0 8 5.2z'))],
  pause: [
    solid(rect(6, 4.5, 4.2, 15, 1.4)),
    solid(rect(13.8, 4.5, 4.2, 15, 1.4)),
  ],
  settings: [
    circle(12, 12, 3),
    p('M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'),
  ],
  map: [
    p('M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z'),
    line(9, 4, 9, 18),
    line(15, 6, 15, 20),
  ],
  book: [
    p('M4 19.5A2.5 2.5 0 0 1 6.5 17H20'),
    p('M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z'),
  ],
  users: [
    p('M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2'),
    circle(9, 7, 4),
    p('M22 21v-2a4 4 0 0 0-3-3.87'),
    p('M16 3.13a4 4 0 0 1 0 7.75'),
  ],
  pack: [
    p('M5.5 9.5A3.5 3.5 0 0 1 9 6h6a3.5 3.5 0 0 1 3.5 3.5V19a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2z'),
    p('M9 6V4.5A2.5 2.5 0 0 1 11.5 2h1A2.5 2.5 0 0 1 15 4.5V6'),
    p('M8.5 10.5h7'),
    p('M8.5 14.5h7'),
    p('M9.5 21v-4.5a2 2 0 0 1 2-2h1a2 2 0 0 1 2 2V21'),
  ],
  x: [line(18, 6, 6, 18), line(6, 6, 18, 18)],
  check: [p('M20 6 9 17l-5-5')],
  chevronRight: [p('m9 6 6 6-6 6')],
  chevronDown: [p('m6 9 6 6 6-6')],
  bolt: [p('M13 2 3 14h7l-1 8 10-12h-7l1-8z')],
  leaf: [
    p('M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z'),
    p('M2 21c0-3 1.85-5.36 5.08-6'),
  ],
  circuit: [
    rect(4, 4, 16, 16, 2),
    rect(9, 9, 6, 6, 1),
    line(9, 1, 9, 4),
    line(15, 1, 15, 4),
    line(9, 20, 9, 23),
    line(15, 20, 15, 23),
    line(20, 9, 23, 9),
    line(20, 14, 23, 14),
    line(1, 9, 4, 9),
    line(1, 14, 4, 14),
  ],
  diamond: [p('M2.7 10.3a2.41 2.41 0 0 0 0 3.41l7.59 7.59a2.41 2.41 0 0 0 3.41 0l7.59-7.59a2.41 2.41 0 0 0 0-3.41l-7.59-7.59a2.41 2.41 0 0 0-3.41 0z')],
  soundOn: [
    p('M11 5 6 9H2v6h4l5 4V5z'),
    p('M15.54 8.46a5 5 0 0 1 0 7.07'),
    p('M19.07 4.93a10 10 0 0 1 0 14.14'),
  ],
  soundOff: [
    p('M11 5 6 9H2v6h4l5 4V5z'),
    line(22, 9, 16, 15),
    line(16, 9, 22, 15),
  ],
  music: [
    p('M9 18V5l12-2v13'),
    circle(6, 18, 3),
    circle(18, 16, 3),
  ],
  maximize: [
    p('M8 3H5a2 2 0 0 0-2 2v3'),
    p('M21 8V5a2 2 0 0 0-2-2h-3'),
    p('M3 16v3a2 2 0 0 0 2 2h3'),
    p('M16 21h3a2 2 0 0 0 2-2v-3'),
  ],
  camera: [
    p('M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z'),
    circle(12, 13, 3),
  ],
  home: [
    p('m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'),
    polyline('9 22 9 12 15 12 15 22'),
  ],
  save: [
    p('M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z'),
    p('M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7'),
    p('M7 3v4a1 1 0 0 0 1 1h7'),
  ],
  upload: [
    p('M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4'),
    polyline('17 8 12 3 7 8'),
    line(12, 3, 12, 15),
  ],
  download: [
    p('M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4'),
    polyline('7 10 12 15 17 10'),
    line(12, 15, 12, 3),
  ],
  plus: [line(12, 5, 12, 19), line(5, 12, 19, 12)],
  minus: [line(5, 12, 19, 12)],
  target: [circle(12, 12, 10), circle(12, 12, 6), circle(12, 12, 2)],
  clock: [circle(12, 12, 10), polyline('12 6 12 12 16 14')],
  cloudRain: [
    p('M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2'),
    line(8, 14, 8, 20),
    line(12, 16, 12, 22),
    line(16, 14, 16, 20),
  ],
  wind: [
    p('M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2'),
    p('M9.6 4.6A2 2 0 1 1 11 8H2'),
    p('M12.6 19.4A2 2 0 1 0 14 16H2'),
  ],
  sparkles: [
    p('M9.94 14.06 2 12l7.94-2.06L12 2l2.06 7.94L22 12l-7.94 2.06L12 22z'),
    line(19, 3, 19, 7),
    line(21, 5, 17, 5),
    line(5, 17, 5, 21),
    line(7, 19, 3, 19),
  ],
  help: [
    circle(12, 12, 10),
    p('M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3'),
    line(12, 17, 12.01, 17),
  ],
};

export function isIconName(value: string): value is IconName {
  return Object.prototype.hasOwnProperty.call(ICONS, value);
}
