import { createElement, type SVGProps } from 'react';
import { ICONS, type IconName } from './icons';

export interface IconProps extends SVGProps<SVGSVGElement> {
  /** Name of the glyph from the bundled registry. */
  name: IconName;
  /** Pixel size for both width and height. Defaults to 20. */
  size?: number | string;
  /** When provided the icon is exposed as a labelled image; otherwise it is decorative. */
  title?: string;
}

/**
 * Stroke icon rendered from the local registry. Decorative by default
 * (`aria-hidden`); pass `title` (or `aria-label`) when the icon alone conveys meaning.
 */
export function Icon({ name, size = 20, title, ...rest }: IconProps) {
  const nodes = ICONS[name];
  const {
    'aria-label': ariaLabel,
    'aria-hidden': ariaHidden,
    role,
    ...svgRest
  } = rest;
  const labelled = Boolean(title ?? ariaLabel);

  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      {...svgRest}
      role={role ?? (labelled ? 'img' : undefined)}
      aria-hidden={ariaHidden ?? !labelled}
      aria-label={title ?? ariaLabel}
    >
      {title ? <title>{title}</title> : null}
      {nodes.map((node, index) =>
        createElement(node.tag, { key: index, ...node.attrs }),
      )}
    </svg>
  );
}
