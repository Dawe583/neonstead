// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import {
  accessibleName,
  auditContrastPairs,
  contrastRatio,
  focusableElements,
  isActivationKey,
  isTabKey,
  meetsContrast,
  meetsTouchTarget,
  MIN_TOUCH_TARGET,
  prefersReducedMotion,
  relativeLuminance,
  trapTabKey,
} from './a11yUtilities'

describe('contrast utilities', () => {
  it('computes WCAG luminance and contrast ratio', () => {
    expect(relativeLuminance('#000000')).toBe(0)
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 5)
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5)
    expect(contrastRatio('#000000', '#000000')).toBeCloseTo(1, 5)
    expect(contrastRatio('rgb(255, 255, 255)', '#000')).toBeCloseTo(21, 5)
    expect(contrastRatio('not-a-color', '#000')).toBe(1)
  })

  it('applies AA/AAA and large-text thresholds', () => {
    expect(meetsContrast('#e9bc6c', '#0e1220')).toBe(true)
    expect(meetsContrast('#777777', '#888888')).toBe(false)
    expect(meetsContrast('#767676', '#ffffff', { level: 'AA' })).toBe(true)
    expect(meetsContrast('#767676', '#ffffff', { level: 'AAA' })).toBe(false)
    expect(meetsContrast('#949494', '#ffffff', { level: 'AA', largeText: true })).toBe(true)
    const results = auditContrastPairs([
      { label: 'title', foreground: '#e9bc6c', background: '#0e1220' },
      { label: 'dim', foreground: '#777777', background: '#888888' },
    ])
    expect(results[0].pass).toBe(true)
    expect(results[1].pass).toBe(false)
    expect(results[1].ratio).toBeLessThan(2)
  })
})

describe('focus and keyboard utilities', () => {
  it('finds enabled, non-hidden focusable elements in Tab order', () => {
    const root = document.createElement('div')
    root.innerHTML = `
      <button id="a">A</button>
      <button id="b" disabled>B</button>
      <div id="c" tabindex="0">C</div>
      <span id="d" aria-hidden="true" tabindex="0">D</span>
      <input id="e" type="hidden" />
      <a id="f" href="#f">F</a>
    `
    document.body.appendChild(root)
    expect(focusableElements(root).map(el => el.id)).toEqual(['a', 'c', 'f'])
    root.remove()
  })

  it('wraps Tab and Shift+Tab inside a dialog', () => {
    const dialog = document.createElement('div')
    dialog.innerHTML = '<button id="first">First</button><button id="last">Last</button>'
    document.body.appendChild(dialog)
    const first = dialog.querySelector<HTMLElement>('#first')!
    const last = dialog.querySelector<HTMLElement>('#last')!
    last.focus()
    const forward = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true })
    expect(trapTabKey(forward, dialog)).toBe(true)
    expect(document.activeElement).toBe(first)
    expect(forward.defaultPrevented).toBe(true)

    const backward = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, cancelable: true })
    expect(trapTabKey(backward, dialog)).toBe(true)
    expect(document.activeElement).toBe(last)

    const other = new KeyboardEvent('keydown', { key: 'A', cancelable: true })
    expect(trapTabKey(other, dialog)).toBe(false)
    expect(isTabKey(forward)).toBe(true)
    expect(isActivationKey('Enter')).toBe(true)
    expect(isActivationKey(' ')).toBe(true)
    expect(isActivationKey('Escape')).toBe(false)
    dialog.remove()
  })

  it('reads accessible names from aria-label, aria-labelledby, title and text', () => {
    const root = document.createElement('div')
    root.innerHTML = `
      <button id="one" aria-label="Close menu">x</button>
      <span id="lbl">Objective</span><button id="two" aria-labelledby="lbl">…</button>
      <button id="three" title="Help">?</button>
      <button id="four">Continue</button>
    `
    document.body.appendChild(root)
    expect(accessibleName(root.querySelector('#one')!)).toBe('Close menu')
    expect(accessibleName(root.querySelector('#two')!)).toBe('Objective')
    expect(accessibleName(root.querySelector('#three')!)).toBe('Help')
    expect(accessibleName(root.querySelector('#four')!)).toBe('Continue')
    root.remove()
  })
})

describe('touch target and reduced motion', () => {
  it('enforces 44px minimum targets', () => {
    expect(MIN_TOUCH_TARGET).toBe(44)
    expect(meetsTouchTarget(44, 44)).toBe(true)
    expect(meetsTouchTarget(32, 48)).toBe(false)
    expect(meetsTouchTarget(Number.NaN, 44)).toBe(false)
  })

  it('reads prefers-reduced-motion safely', () => {
    expect(prefersReducedMotion(undefined)).toBe(false)
    expect(prefersReducedMotion({ matchMedia: () => ({ matches: true }) })).toBe(true)
    expect(prefersReducedMotion({ matchMedia: () => ({ matches: false }) })).toBe(false)
  })
})
