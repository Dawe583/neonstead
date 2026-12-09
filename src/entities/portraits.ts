import type { CrewId } from '../data/colony'

export function drawPortrait(canvas: HTMLCanvasElement, id: CrewId) {
  const ctx = canvas.getContext('2d')!
  const px = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  const palette = {
    kael: ['#694449', '#a9584a', '#bd795e', '#e5a481', '#432e36', '#f6b973'],
    nova: ['#32525c', '#42717e', '#80c5bc', '#d4e0d8', '#30414f', '#a2ffde'],
    lyra: ['#514368', '#764e88', '#b48076', '#e2b69a', '#5a3d74', '#f0a7ee'],
    jax: ['#615342', '#77613f', '#9d6157', '#c88d73', '#483146', '#ffe08a'],
  }
  const [back, jacket, shade, light, hair, accent] = palette[id]
  const ink = '#292433'
  px('#262334', 0, 0, 24, 24)
  px(back, 1, 1, 22, 22)
  px(accent, 3, 4, 1, 1)
  px(accent, 20, 7, 1, 1)
  px(ink, 3, 20, 18, 4)
  px(jacket, 4, 20, 16, 4)
  px(ink, 6, 18, 12, 3)
  px(jacket, 7, 19, 10, 4)
  px(shade, 10, 17, 4, 4)
  px(ink, 11, 21, 2, 3)
  px(accent, 15, 21, 2, 2)

  px(ink, 6, 5, 12, 12)
  px(ink, 8, 4, 8, 15)
  px(shade, 7, 7, 10, 9)
  px(shade, 8, 15, 8, 3)
  px(light, 9, 8, 8, 7)
  px(light, 10, 15, 6, 2)
  px(hair, 7, 6, 10, 3)
  px(hair, 8, 5, 8, 2)
  px(ink, 9, 11, 1, 2)
  px(ink, 14, 11, 1, 2)
  px(shade, 11, 13, 2, 1)
  px(ink, 11, 16, 3, 1)

  if (id === 'kael') {
    px(hair, 7, 14, 2, 3)
    px(hair, 8, 17, 8, 2)
    px(hair, 16, 14, 1, 3)
    px('#87645f', 8, 6, 3, 1)
    px('#87645f', 9, 17, 2, 1)
    px(accent, 5, 21, 4, 1)
  } else if (id === 'nova') {
    px(light, 7, 7, 10, 3)
    px(hair, 7, 10, 10, 4)
    px(accent, 8, 11, 8, 1)
    px(shade, 5, 10, 2, 4)
    px(light, 17, 10, 2, 4)
    px(accent, 12, 5, 2, 1)
    px(accent, 7, 21, 1, 3)
    px(accent, 6, 22, 3, 1)
  } else if (id === 'lyra') {
    px(hair, 6, 7, 3, 10)
    px(hair, 16, 7, 2, 10)
    px(hair, 15, 16, 3, 6)
    px('#8b6ca5', 8, 6, 6, 1)
    px('#8b6ca5', 16, 15, 1, 5)
    px(accent, 16, 20, 2, 1)
    px(accent, 7, 13, 1, 2)
  } else {
    px(accent, 6, 7, 12, 2)
    px('#9e693d', 8, 7, 3, 2)
    px('#9e693d', 13, 7, 3, 2)
    px(accent, 18, 8, 2, 1)
    px(ink, 13, 15, 2, 1)
    px(accent, 8, 21, 2, 1)
  }
}
