import { MENU_WIDTH, PLATE } from './titleLayout'
import type { titleLayout } from './titleLayout'
import { raisedDepthRects } from './fieldReadout'
import { bindingLabel } from '../systems/input'

type Layout = ReturnType<typeof titleLayout>
type Ink = CanvasRenderingContext2D
const midnight = '#111125'
const peach = '#ffc890'

// Bespoke seven-pixel expedition lettering. Row masks keep the chamfers and
// highlights on a common grid even before the game's webfont is ready.
const letters = {
  N: [99, 115, 123, 123, 111, 111, 103, 99, 99],
  E: [127, 127, 96, 96, 126, 96, 96, 127, 127],
  O: [62, 127, 99, 99, 99, 99, 99, 127, 62],
  S: [63, 127, 96, 96, 62, 3, 3, 127, 126],
  T: [127, 127, 28, 28, 28, 28, 28, 28, 28],
  A: [28, 62, 119, 99, 99, 127, 127, 99, 99],
  D: [124, 126, 103, 99, 99, 99, 103, 126, 124],
}
const word = [...'NEONSTEAD'] as (keyof typeof letters)[]

function logotype(ctx: Ink) {
  const unit = (MENU_WIDTH - 18) / (word.length * 8 - 1)
  const rows = ['#fff8df', '#ffedca', '#ffedca', '#ffedca', '#ffdab0', '#ffc489', '#ffc489', '#ffb274', '#ff995e']
  for (const shadow of [true, false]) word.forEach((key, index) => {
    letters[key].forEach((mask, row) => {
      ctx.fillStyle = shadow ? '#9a424b' : rows[row]
      for (let bit = 0; bit < 7; bit++) {
        if (!(mask & (64 >> bit))) continue
        ctx.fillRect((index * 8 + bit) * unit, 32 + (row + Number(shadow)) * unit, unit + .35, unit + .35)
      }
    })
  })
  // Crisp top rim on the lettering caps, matching the HUD's sunlit upper lip.
  ctx.fillStyle = 'rgba(255, 244, 224, .16)'
  word.forEach((key, index) => {
    const mask = letters[key][0]
    for (let bit = 0; bit < 7; bit++) {
      if (!(mask & (64 >> bit))) continue
      ctx.fillRect((index * 8 + bit) * unit, 32, unit + .35, 1)
    }
  })
}

export function paintVista(ctx: Ink, w: number, h: number, layout: Layout,
  plate: HTMLImageElement, warden?: CanvasImageSource) {
  const { art, menu, stacked } = layout
  ctx.save()
  ctx.fillStyle = midnight
  ctx.fillRect(0, 0, w, h)
  if (plate.naturalWidth) {
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(plate, art.x, art.y, art.w, art.h)
    const pixel = art.w / PLATE.w
    if (warden) ctx.drawImage(warden, art.x + 374 * pixel, art.y + 248 * pixel, 32 * pixel, 48 * pixel)
    const veil = stacked
      ? ctx.createLinearGradient(0, menu.y * .83, 0, menu.y * 1.16)
      : ctx.createLinearGradient(Math.max(0, art.x), 0, Math.max(art.x + art.w * .4, menu.x + menu.w * 1.3), 0)
    if (stacked) {
      veil.addColorStop(0, '#11112500')
      veil.addColorStop(.58, '#111125e8')
      veil.addColorStop(1, midnight)
    } else {
      veil.addColorStop(0, art.x > 0 ? midnight : '#111125f5')
      veil.addColorStop(.47, '#111125ed')
      veil.addColorStop(.75, '#111125c7')
      veil.addColorStop(1, '#11112500')
    }
    ctx.fillStyle = veil
    ctx.fillRect(0, 0, w, h)
  }
  ctx.restore()
}

export function paintMasthead(ctx: Ink, layout: Layout, kicker: string, pixelFont: string) {
  const { menu, scale } = layout
  ctx.save()
  ctx.translate(menu.x, menu.y)
  ctx.scale(scale, scale)
  ctx.fillStyle = '#9bedd4'
  const waveform = [4, 9, 15, 7, 11, 5]
  waveform.forEach((height, i) => ctx.fillRect(i * 5, 6 - height / 2, 3, height))
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.font = '400 11px ' + pixelFont
  ctx.fillText(kicker, 41, 7, MENU_WIDTH - 41)
  if (layout.actions.length > 1) {
    ctx.textAlign = 'right'
    ctx.font = `650 ${layout.actions[0].labelSize / scale}px system-ui, sans-serif`
    ctx.fillText(`${bindingLabel('TAB')} ↕`, MENU_WIDTH - 18, 7)
  }
  logotype(ctx)
  ctx.restore()
}

function clippedRect(ctx: Ink, w: number, h: number, inset: number, color: string) {
  const c = 7
  ctx.fillStyle = color
  ctx.fillRect(inset + c, inset, w - 2 * (inset + c), h - 2 * inset)
  ctx.fillRect(inset, inset + c, w - 2 * inset, h - 2 * (inset + c))
  ctx.fillRect(inset + 3, inset + 3, w - 2 * (inset + 3), h - 2 * (inset + 3))
}

export function paintTitleAction(ctx: Ink, box: Layout['actions'][number], label: string, primary: boolean,
  focused: boolean, danger: boolean, pixelFont: string, menuKey: string) {
  const scale = box.h / 60
  const w = box.w / scale
  ctx.save()
  ctx.translate(box.x, box.y)
  ctx.scale(scale, scale)
  if (focused) clippedRect(ctx, w, 60, -3, '#fff5cb')
  clippedRect(ctx, w, 60, 0, focused ? midnight : primary ? '#76b4a1' : danger ? '#e48573' : '#746483')
  clippedRect(ctx, w, 60, 2, primary ? '#a4f3d9' : danger ? '#432438' : '#2b273e')
  // Baked 2.75D card bevel: sunlit top/west lip, shaded south/east edge, contact AO.
  for (const band of raisedDepthRects({ x: 0, y: 0, w, h: 60 }, 7, focused ? .9 : .7)) {
    ctx.fillStyle = band.color
    ctx.fillRect(band.x, band.y, band.w, band.h)
  }
  if (primary) {
    // Bounded emissive bounce from the primary call to action.
    ctx.fillStyle = 'rgba(174, 238, 212, .10)'
    ctx.fillRect(10, 4, w - 20, 3)
    ctx.fillStyle = 'rgba(174, 238, 212, .05)'
    ctx.fillRect(14, 7, w - 28, 2)
  }
  ctx.fillStyle = primary ? '#68bea7' : '#18172b'
  ctx.fillRect(9, 53, w - 18, 5)
  ctx.fillStyle = primary ? '#e1ffea' : '#5c4d67'
  ctx.fillRect(9, 2, w - 18, 2)
  ctx.fillStyle = primary ? '#152b32' : danger ? '#ffae92' : '#efe4de'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  // Reserve the keycap even before focus so Tab never makes the text jump.
  const size = box.labelSize / scale
  const labelWidth = w - 106
  ctx.font = `400 ${size}px ${pixelFont}`
  if (ctx.measureText(label).width > labelWidth && label.includes(' ')) {
    const middle = label.length / 2
    const split = [...label.matchAll(/ /g)].map(match => match.index!)
      .reduce((a, b) => Math.abs(a - middle) < Math.abs(b - middle) ? a : b)
    ctx.fillText(label.slice(0, split), 18, 19, labelWidth)
    ctx.fillText(label.slice(split + 1), 18, 40, labelWidth)
  } else ctx.fillText(label, 18, 30, labelWidth)
  if (focused) {
    // A remapped Menu consumes Enter before the title handles activation.
    const key = bindingLabel(menuKey === 'ENTER' ? 'SPACE' : 'ENTER')
    ctx.fillStyle = primary ? '#152b32' : peach
    ctx.fillRect(w - 78, 16, 64, 28)
    ctx.fillStyle = primary ? '#e1ffea' : midnight
    ctx.textAlign = 'center'
    ctx.font = `650 ${size}px system-ui, sans-serif`
    ctx.fillText(key, w - 46, 30, 60)
  } else {
    for (let i = 0; i < 7; i++) ctx.fillRect(w - 40 + (3 - Math.abs(3 - i)) * 3, 19 + i * 3, 6, 3)
  }
  ctx.restore()
}
