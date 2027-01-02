/**
 * W28 — Reusable focus, contrast, keyboard and reduced-motion utilities.
 * Pure DOM/string helpers; no runtime edits outside this folder.
 */

export const MIN_TOUCH_TARGET = 44
export const FOCUS_RING = '2px solid #e9bc6c'

export const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

function parseColor(color: string): [number, number, number] | null {
  const trimmed = color.trim().toLowerCase()
  const hex = trimmed.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/)
  if (hex) {
    const raw = hex[1]
    const full = raw.length === 3
      ? raw.split('').map(c => c + c).join('')
      : raw
    return [
      parseInt(full.slice(0, 2), 16),
      parseInt(full.slice(2, 4), 16),
      parseInt(full.slice(4, 6), 16),
    ]
  }
  const rgb = trimmed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/)
  if (rgb) {
    const values = [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
    return values.every(v => v >= 0 && v <= 255) ? (values as [number, number, number]) : null
  }
  return null
}

function channel(value: number): number {
  const c = value / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

export function relativeLuminance(color: string): number {
  const rgb = parseColor(color)
  if (!rgb) return 0
  return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2])
}

/** WCAG 2.x contrast ratio (1..21); returns 1 for unparseable colors. */
export function contrastRatio(foreground: string, background: string): number {
  const a = relativeLuminance(foreground)
  const b = relativeLuminance(background)
  const light = Math.max(a, b)
  const dark = Math.min(a, b)
  return (light + 0.05) / (dark + 0.05)
}

export function meetsContrast(
  foreground: string,
  background: string,
  opts: { level?: 'AA' | 'AAA'; largeText?: boolean } = {},
): boolean {
  const level = opts.level ?? 'AA'
  const large = opts.largeText ?? false
  const threshold = level === 'AAA' ? (large ? 4.5 : 7) : (large ? 3 : 4.5)
  return contrastRatio(foreground, background) >= threshold
}

export interface ContrastPair {
  label: string
  foreground: string
  background: string
  largeText?: boolean
  level?: 'AA' | 'AAA'
}

export function auditContrastPairs(pairs: readonly ContrastPair[]) {
  return pairs.map(pair => {
    const ratio = contrastRatio(pair.foreground, pair.background)
    return {
      label: pair.label,
      ratio: Math.round(ratio * 100) / 100,
      pass: meetsContrast(pair.foreground, pair.background, pair),
    }
  })
}

/** Visible, enabled Tab-order elements inside a dialog or panel. */
export function focusableElements(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(el => {
    if (el.getAttribute('aria-hidden') === 'true') return false
    if (el.closest('[hidden]')) return false
    return el.tabIndex >= 0
  })
}

export function isTabKey(event: Pick<KeyboardEvent, 'key'>): boolean {
  return event.key === 'Tab'
}

export function isActivationKey(key: string): boolean {
  return key === 'Enter' || key === ' ' || key === 'Spacebar'
}

/** Wrap Tab focus inside a modal dialog; returns true when focus was moved. */
export function trapTabKey(event: KeyboardEvent, dialog: HTMLElement): boolean {
  if (!isTabKey(event)) return false
  const items = focusableElements(dialog)
  if (items.length === 0) {
    event.preventDefault()
    dialog.focus()
    return true
  }
  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement as HTMLElement | null
  const inside = active ? dialog.contains(active) : false
  if (event.shiftKey && (active === first || !inside)) {
    event.preventDefault()
    last.focus()
    return true
  }
  if (!event.shiftKey && (active === last || !inside)) {
    event.preventDefault()
    first.focus()
    return true
  }
  return false
}

export function meetsTouchTarget(width: number, height: number): boolean {
  return Number.isFinite(width) && Number.isFinite(height)
    && width >= MIN_TOUCH_TARGET && height >= MIN_TOUCH_TARGET
}

export function prefersReducedMotion(
  win: { matchMedia?: (query: string) => { matches: boolean } } | undefined =
    typeof window === 'undefined' ? undefined : window,
): boolean {
  if (!win || typeof win.matchMedia !== 'function') return false
  return win.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Best-effort accessible name for static auditing / test assertions. */
export function accessibleName(el: Element): string | null {
  const label = el.getAttribute('aria-label')
  if (label && label.trim()) return label.trim()
  const labelledBy = el.getAttribute('aria-labelledby')
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map(id => el.ownerDocument.getElementById(id)?.textContent?.trim() ?? '')
      .filter(Boolean)
      .join(' ')
    if (text) return text
  }
  const title = el.getAttribute('title')
  if (title && title.trim()) return title.trim()
  if (el.tagName === 'IMG') {
    const alt = el.getAttribute('alt')
    if (alt && alt.trim()) return alt.trim()
  }
  const text = el.textContent?.trim()
  return text ? text : null
}
