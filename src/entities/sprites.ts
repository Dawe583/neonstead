import type Phaser from 'phaser'

export const DIRECTIONS = ['down', 'left', 'right', 'up'] as const
export type Direction = typeof DIRECTIONS[number]

const outfits = {
  warden: ['#ebae85', '#352b46', '#508981', '#79d6bc'],
  kael: ['#bd795e', '#432e36', '#a9584a', '#f6b973'],
  nova: ['#80c5bc', '#d4e0d8', '#42717e', '#a2ffde'],
  lyra: ['#d7a68d', '#5a3d74', '#764e88', '#f0a7ee'],
  jax: ['#9d6157', '#694353', '#77613f', '#ffe08a'],
}
export type ActorId = keyof typeof outfits

export function makeActors(scene: Phaser.Scene) {
  for (const id of Object.keys(outfits) as ActorId[]) {
    const [skin, hair, jacket, glow] = outfits[id]
    for (const direction of DIRECTIONS) for (let frame = 0; frame < 3; frame++) {
      const key = `${id}-${direction}-${frame}`
      const canvas = scene.textures.createCanvas(key, 16, 22)!
      const ctx = canvas.getContext()
      const px = (color: string, x: number, y: number, w: number, h: number) => {
        ctx.fillStyle = color
        ctx.fillRect(x, y, w, h)
      }
      const bob = frame === 2 ? 1 : 0
      px('#24202e', 2, 20, 12, 1)
      px('#312633', 3, 19, 10, 2)
      px('#282333', 4, 14, 8, 5)
      px('#251f2d', 4, frame === 1 ? 17 : 18, 3, 3)
      px('#251f2d', 9, frame === 2 ? 17 : 18, 3, 3)
      px('#524455', 4, frame === 1 ? 17 : 18, 2, 1)
      px('#524455', 9, frame === 2 ? 17 : 18, 2, 1)
      px('#312333', 2, 9 + bob, 12, 7)
      px(jacket, 3, 9 + bob, 10, 6)
      px(jacket, 4, 15 + bob, 8, 1)
      px(skin, 2, 13 + bob, 2, 2)
      px(skin, 12, 13 + bob, 2, 2)
      px('#332738', 3, 2 + bob, 10, 7)
      px(hair, 4, 1 + bob, 8, 4)
      px(hair, 3, 3 + bob, 10, 4)
      if (direction === 'up') {
        px(hair, 4, 5 + bob, 8, 4)
        px('#302a3a', 5, 10 + bob, 6, 5)
        px(glow, 6, 11 + bob, 4, 2)
      } else {
        const x = direction === 'left' ? 3 : direction === 'right' ? 6 : 4
        const w = direction === 'down' ? 8 : 7
        px(skin, x, 5 + bob, w, 3)
        px(skin, x + 1, 8 + bob, w - 2, 1)
        if (id === 'nova' || id === 'warden') {
          px('#2e3b45', x, 5 + bob, w, 2)
          px(glow, x + 1, 5 + bob, w - 2, 1)
        } else {
          px('#322638', x + 1, 6 + bob, 1, 1)
          if (direction === 'down') px('#322638', x + 6, 6 + bob, 1, 1)
        }
        px(glow, direction === 'left' ? 5 : 9, 10 + bob, 2, 2)
        px('#393042', 6, 14 + bob, 4, 1)
      }
      if (id === 'jax') px(glow, 4, 3 + bob, 8, 1)
      if (id === 'lyra') px(hair, direction === 'right' ? 3 : 11, 6 + bob, 2, 5)
      canvas.refresh()
    }
  }
}
