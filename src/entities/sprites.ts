import type Phaser from 'phaser'
import { paint, shade } from '../scenes/pixels'
import type { Ink } from '../scenes/pixels'

export const DIRECTIONS = ['down', 'left', 'right', 'up'] as const
export type Direction = typeof DIRECTIONS[number]
export const FRAME = { width: 18, height: 30, footY: 28 }
export const WALK_FRAMES = 4

type Look = {
  skin: number; hair: number; jacket: number; pants: number; glow: number; accent: number
  visor?: boolean; android?: boolean; longHair?: boolean; cap?: boolean; beard?: boolean; phones?: boolean; goggles?: boolean
}

const looks = {
  warden: { skin: 0xe9a983, hair: 0x2f2640, jacket: 0x3f8a80, pants: 0x2f2a44, glow: 0x7fe6d0, accent: 0xe5ad62, visor: true },
  kael: { skin: 0xb8735a, hair: 0x3e2a2e, jacket: 0xa9564a, pants: 0x3a3040, glow: 0xffc074, accent: 0x6f6a88, beard: true, goggles: true },
  nova: { skin: 0xcfe2dc, hair: 0x9fb8b6, jacket: 0x4a7f8c, pants: 0x34485a, glow: 0x9ff6dc, accent: 0xe8f4f0, android: true, visor: true },
  lyra: { skin: 0xd9a48a, hair: 0x5a3a7a, jacket: 0x6e4a8a, pants: 0x2e2a44, glow: 0xf0a7ee, accent: 0xd77fb8, longHair: true, phones: true },
  jax: { skin: 0x9b5f52, hair: 0x5a3a3a, jacket: 0x7a6440, pants: 0x3a3442, glow: 0xffe08a, accent: 0xc08a50, cap: true },
} satisfies Record<string, Look>
export type ActorId = keyof typeof looks

function body(r: Ink, l: Look, d: Direction, frame: number) {
  const walking = frame >= 1 && frame <= 4
  const bob = frame === 2 || frame === 4 || frame === 5 ? 1 : 0
  const stepL = frame === 1 ? -1 : frame === 3 ? 1 : 0
  const side = d === 'left' || d === 'right'
  const flip = d === 'left' ? -1 : 1
  const jacketHi = shade(l.jacket, .22)
  const jacketLo = shade(l.jacket, -.3)
  const boot = 0x241e2c
  // legs
  if (side) {
    const a = walking ? (frame === 1 ? 2 : frame === 3 ? -2 : 0) : 0
    r(l.pants, -2 + a * flip, -7, 3, 5)
    r(shade(l.pants, -.25), -1 - a * flip, -7, 3, 5)
    r(boot, -2 + a * flip, -2, 4, 2)
    r(boot, -1 - a * flip, -2, 3, 2)
  } else {
    r(l.pants, -4, -7, 3, 5 + (stepL < 0 ? -1 : 0))
    r(l.pants, 1, -7, 3, 5 + (stepL > 0 ? -1 : 0))
    r(shade(l.pants, -.3), 0, -7, 1, 4)
    r(boot, -4, stepL < 0 ? -3 : -2, 3, 2)
    r(boot, 1, stepL > 0 ? -3 : -2, 3, 2)
    r(0x4a4058, -4, stepL < 0 ? -3 : -2, 2, 1)
    r(0x4a4058, 1, stepL > 0 ? -3 : -2, 2, 1)
  }
  const y = -15 + bob
  // torso
  if (side) {
    r(l.jacket, -3, y, 7, 8)
    r(jacketHi, flip > 0 ? -3 : 3, y, 1, 7)
    r(jacketLo, -3, y + 7, 7, 1)
    r(l.accent, -3, y + 5, 7, 1)
    if (d === 'right') r(shade(l.jacket, -.15), -4, y + 1, 2, 5)
    else r(shade(l.jacket, -.15), 3, y + 1, 2, 5)
    const swing = walking ? (frame === 1 ? -1 : frame === 3 ? 1 : 0) : 0
    r(jacketLo, (flip > 0 ? 0 : -1) + swing * flip, y + 1, 2, 5)
    r(l.skin, (flip > 0 ? 0 : -1) + swing * flip, y + 6, 2, 2)
  } else {
    r(l.jacket, -5, y, 10, 8)
    r(jacketHi, -5, y, 10, 1)
    r(jacketHi, -5, y, 1, 7)
    r(jacketLo, 4, y + 1, 1, 7)
    r(jacketLo, -5, y + 7, 10, 1)
    r(l.accent, -5, y + 5, 10, 1)
    const swing = walking ? (frame === 1 ? 1 : frame === 3 ? -1 : 0) : 0
    r(jacketLo, -7, y + 1 + swing, 2, 5)
    r(jacketLo, 5, y + 1 - swing, 2, 5)
    r(l.skin, -7, y + 6 + swing, 2, 2)
    r(l.skin, 5, y + 6 - swing, 2, 2)
    if (d === 'down') {
      r(shade(l.jacket, -.15), -1, y + 1, 2, 4)
      r(l.glow, 2, y + 2, 2, 1)
      r(shade(l.glow, .5), 2, y + 2, 1, 1)
    } else {
      r(0x2a2433, -4, y + 1, 8, 5)
      r(0x433b52, -3, y + 1, 6, 1)
      r(l.glow, -2, y + 3, 4, 1)
    }
  }
  // head
  const hy = -24 + bob
  if (l.android) {
    r(l.skin, -4, hy, 8, 8)
    r(shade(l.skin, .3), -4, hy, 8, 1)
    r(shade(l.skin, -.25), -4, hy + 7, 8, 1)
    r(l.accent, -1, hy - 2, 1, 2)
    r(l.glow, -1, hy - 3, 1, 1)
  } else {
    r(l.skin, -4, hy + 1, 8, 7)
    r(shade(l.skin, -.2), -4, hy + 7, 8, 1)
    r(l.hair, -4, hy, 8, 3)
    r(l.hair, -5, hy + 1, 10, 2)
    r(shade(l.hair, .3), -3, hy, 4, 1)
  }
  if (d === 'up') {
    if (!l.android) r(l.hair, -5, hy + 1, 10, 6)
    else r(shade(l.skin, -.12), -4, hy + 2, 8, 5)
    if (l.longHair) r(l.hair, -4, hy + 7, 8, 4)
  } else if (side) {
    const fx = flip > 0 ? 1 : -4
    if (!l.android) {
      r(l.hair, flip > 0 ? -5 : 1, hy + 1, 4, 5)
      r(shade(l.hair, .3), flip > 0 ? -4 : 2, hy + 1, 2, 1)
    }
    if (l.visor) {
      r(0x1d2430, fx, hy + 3, 3, 2)
      r(l.glow, fx + (flip > 0 ? 1 : 0), hy + 3, 2, 1)
    } else {
      r(0x2a1e2a, flip > 0 ? 2 : -3, hy + 4, 1, 1)
    }
    if (l.beard) r(shade(l.hair, .1), flip > 0 ? 0 : -4, hy + 6, 4, 2)
    if (l.longHair) r(l.hair, flip > 0 ? -5 : 2, hy + 5, 3, 6)
  } else {
    if (l.visor) {
      r(0x1d2430, -4, hy + 3, 8, 2)
      r(l.glow, -3, hy + 3, 6, 1)
      r(0xffffff, -3, hy + 3, 1, 1)
    } else {
      r(0x2a1e2a, -2, hy + 4, 1, 2)
      r(0x2a1e2a, 2, hy + 4, 1, 2)
      r(0xfff4ec, -2, hy + 4, 1, 1)
      r(0xfff4ec, 2, hy + 4, 1, 1)
    }
    if (!l.android) r(shade(l.skin, .25), -3, hy + 6, 1, 1)
    if (l.beard) r(shade(l.hair, .1), -3, hy + 6, 6, 2)
    else if (!l.android) r(shade(l.skin, -.35), -1, hy + 6, 2, 1)
    if (l.longHair) {
      r(l.hair, -5, hy + 3, 1, 7)
      r(l.hair, 4, hy + 3, 2, 8)
    }
  }
  if (l.cap) {
    r(l.accent, -5, hy - 1, 10, 3)
    r(shade(l.accent, .3), -4, hy - 1, 6, 1)
    if (d === 'down') r(shade(l.accent, -.3), -5, hy + 2, 10, 1)
    else if (side) r(shade(l.accent, -.3), flip > 0 ? 3 : -6, hy + 2, 3, 1)
    r(l.glow, -1, hy, 2, 1)
  }
  if (l.goggles) {
    r(0x3a3046, -5, hy + 1, 10, 1)
    if (d !== 'up') {
      r(l.glow, d === 'left' ? -4 : -3, hy, 2, 2)
      if (d === 'down') r(l.glow, 1, hy, 2, 2)
    }
  }
  if (l.phones) {
    r(0x2a2433, -6, hy + 3, 2, 3)
    r(0x2a2433, 4, hy + 3, 2, 3)
    r(l.glow, -6, hy + 4, 1, 1)
    r(l.glow, 5, hy + 4, 1, 1)
    r(0x2a2433, -5, hy - 1, 10, 1)
  }
}

export function makeActors(scene: Phaser.Scene) {
  for (const id of Object.keys(looks) as ActorId[]) {
    for (const direction of DIRECTIONS) for (let frame = 0; frame <= WALK_FRAMES + 1; frame++) {
      paint(scene, `${id}-${direction}-${frame}`, FRAME.width, FRAME.height, 9, FRAME.footY, r => body(r, looks[id], direction, frame), { shadow: [0, 0, 6, 1] })
    }
  }
}
