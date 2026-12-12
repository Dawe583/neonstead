// Source-art coordinates. The relay's cap is also the origin of the live beacon.
export const PLATE = { w: 640, h: 360, lampX: 524, lampY: 87 }
export const MENU_WIDTH = 480
const ACTION_Y = 282
const ACTION_GAP = 8
const ACTION_HEIGHT = 60

/** Fit the title independently of the in-game HUD scale. All results are in HUD
 * units, so the existing pointer and keyboard control paths share the same boxes. */
export function titleLayout(w: number, h: number, count: number, cssPixel: number) {
  const stacked = w / h < 1.16
  const fixed = ACTION_Y + ACTION_GAP * (count - 1) + 48
  const natural = fixed + count * ACTION_HEIGHT
  const minTarget = Math.min(44 * cssPixel, h * .14)
  const scale = Math.min(
    stacked ? Math.min(w * .884 / MENU_WIDTH, h * .55 / natural)
      : Math.min(w / 1120, h / (natural + 120), h / 574),
    (h * .93 - minTarget * count) / fixed,
  )
  const actionHeight = Math.max(ACTION_HEIGHT * scale, minTarget)
  const height = fixed * scale + actionHeight * count
  const menu = {
    x: stacked ? (w - MENU_WIDTH * scale) / 2 : Math.max(w * .075, (w - h * 1.78) * .42),
    y: stacked ? h * .945 - height : (h - height) * .48,
    w: MENU_WIDTH * scale,
    h: height,
  }
  // A 44px target can outgrow the logo scale on phones. Give the label the
  // available width and its own 12 CSS px floor, independent of HUD zoom.
  const actionWidth = stacked ? menu.w : Math.min(menu.w, Math.max(418 * scale, 280 * cssPixel))
  const labelSize = Math.max(14 * actionHeight / ACTION_HEIGHT, 12 * cssPixel)
  const actions = Array.from({ length: count }, (_, index) => ({
    x: menu.x, y: menu.y + ACTION_Y * scale + (actionHeight + ACTION_GAP * scale) * index,
    w: actionWidth, h: actionHeight, labelSize,
  }))

  // Wide monitors get extra negative space at the left, not a cropped sky.
  // On phones, centre the inhabited ridge above the logotype.
  const artHeight = stacked ? Math.min(h, Math.max(w * 9 / 16, menu.y / .85))
    : Math.min(Math.max(h, w * 9 / 16), h * 1.115)
  const artWidth = artHeight * 16 / 9
  const art = {
    x: stacked ? Math.min(0, Math.max(w - artWidth, w * .5 - artWidth * .71))
      : w >= artWidth ? w - artWidth : (w - artWidth) * .63,
    y: stacked ? 0 : (h - artHeight) * .37, w: artWidth, h: artHeight,
  }
  const beacon = { x: art.x + art.w * PLATE.lampX / PLATE.w, y: art.y + art.h * PLATE.lampY / PLATE.h }
  return { menu, stacked, scale, art, beacon, actions }
}
