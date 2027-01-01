// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import * as Menus from './index'

describe('menus barrel', () => {
  it('exports every top-level menu surface and primitive', () => {
    for (const name of [
      'TitleScreen',
      'PauseMenu',
      'EndingCard',
      'PhotoModeOverlay',
      'ConfirmDialog',
      'Modal',
      'Button',
      'IconButton',
      'ACTION_LABELS',
      'clampPhotoZoom',
    ] as const) {
      expect(Menus[name], `missing export ${name}`).toBeTruthy()
    }
  })

  it('clamps photo zoom into the supported range', () => {
    expect(Menus.clampPhotoZoom(99)).toBeLessThanOrEqual(Menus.PHOTO_ZOOM_MAX)
    expect(Menus.clampPhotoZoom(0)).toBeGreaterThanOrEqual(Menus.PHOTO_ZOOM_MIN)
    expect(Menus.clampPhotoZoom(1.23456)).toBe(1.23)
  })
})
