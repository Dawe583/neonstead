import { OUTLINE } from './pixels'
import type { Ink } from './pixels'

/** One shared cadence; never fade the destination away, even between pulses. */
export function objectivePose(time: number, still: boolean) {
  const pulse = still ? 0 : Math.sin(time / 300)
  return {
    lift: Math.round(1 + pulse),
    ringAlpha: .62 - .16 * pulse,
    ringScale: 1 + .1 * pulse,
    focusAlpha: .82 + .1 * pulse,
  }
}

export const badgeKinds = ['crew', 'salvage', 'camp'] as const

/** Draw once per texture. Anchor (9, 11) leaves the point above the target's silhouette. */
export function drawObjectiveBadge(r: Ink, kind: typeof badgeKinds[number]) {
  const gold = 0xffd38a
  const rim = 0xd98051
  const shine = 0xfff4e0
  r(OUTLINE, -7, -11, 14, 12)
  r(OUTLINE, -8, -10, 16, 10)
  r(OUTLINE, -9, -9, 18, 8)
  for (let i = 0; i < 4; i++) r(OUTLINE, i - 4, i + 1, 8 - 2 * i, 1)
  r(rim, -6, -10, 12, 10)
  r(rim, -7, -9, 14, 9)
  r(rim, -8, -8, 16, 7)
  r(gold, -7, -9, 14, 8)
  r(gold, -8, -8, 16, 6)
  r(shine, -6, -10, 12, 1)
  r(shine, -7, -9, 3, 1)
  for (let i = 0; i < 3; i++) r(i === 2 ? rim : gold, i - 3, i, 6 - 2 * i, 1)

  if (kind === 'crew') {
    for (const x of [-5, -1, 3]) r(OUTLINE, x, -6, 2, 2)
  } else if (kind === 'salvage') {
    // A latching salvage case, with a bright notch through the lid.
    r(OUTLINE, -2, -8, 4, 1)
    r(OUTLINE, -5, -7, 10, 5)
    r(gold, -4, -5, 8, 1)
    r(shine, -1, -5, 2, 2)
  } else {
    // Crescent and a single star for an overnight rest.
    r(OUTLINE, -3, -8, 4, 6)
    r(OUTLINE, -4, -7, 6, 4)
    r(gold, -1, -8, 3, 4)
    r(gold, -2, -7, 1, 2)
    r(OUTLINE, 3, -8, 1, 3)
    r(OUTLINE, 2, -7, 3, 1)
  }
}

/** A small brass bezel. Only the two-tone needle has to rotate with the camera. */
export function drawBearingDial(r: Ink) {
  const rim = [4, 5, 6, 7, 7, 8, 8, 8]
  for (let i = 0; i < rim.length; i++) {
    const half = rim[i]
    for (const y of [i - 8, 7 - i]) {
      r(OUTLINE, -half, y, half * 2, 1)
      if (i > 0) r(y < 0 ? 0xb48a69 : 0x705160, 1 - half, y, 2 * half - 2, 1)
      if (i > 1) r(OUTLINE, 2 - half, y, 2 * half - 4, 1)
    }
  }
  r(0xffcf84, -1, -7, 2, 2)
  r(0xf1ba85, -7, -1, 2, 2)
  r(0xf1ba85, 5, -1, 2, 2)
  r(0xb48a69, -1, 5, 2, 2)
}
