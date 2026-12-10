import { describe, expect, it } from 'vitest'
import { DECORATION_VARIANTS, decorationVariantOrder } from './colony'

function luminance(color: number) {
  const channels = [(color >> 16) & 255, (color >> 8) & 255, color & 255].map(value => {
    const channel = value / 255
    return channel <= .04045 ? channel / 12.92 : Math.pow((channel + .055) / 1.055, 2.4)
  })
  return .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2]
}

function contrast(a: number, b: number) {
  const light = Math.max(luminance(a), luminance(b))
  const dark = Math.min(luminance(a), luminance(b))
  return (light + .05) / (dark + .05)
}

describe('decoration color variants', () => {
  it('defines Ember, Tide and Bloom palettes in a deterministic restyle cycle', () => {
    expect(decorationVariantOrder).toEqual(['ember', 'tide', 'bloom'])
    expect(decorationVariantOrder.map(id => DECORATION_VARIANTS[id].name)).toEqual(['Ember', 'Tide', 'Bloom'])
  })

  it('keeps every decorative accent readable against the dark pixel outline', () => {
    for (const id of decorationVariantOrder) {
      const palette = DECORATION_VARIANTS[id]
      for (const color of [palette.lantern, palette.glow, palette.accent, palette.secondary, palette.signal, palette.violet, palette.leaf, palette.highlight]) {
        expect(contrast(color, 0x2a2433), `${id} ${color.toString(16)}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
})
