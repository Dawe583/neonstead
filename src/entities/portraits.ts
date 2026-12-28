import type { CrewId } from '../data/colony'
import { BAKED_SHADOW_OFFSET, CHARACTER_PALETTES, PixelCanvas, hexToRgba, mixRgba } from './pixelArt'
import type { CharacterPalette } from './pixelArt'

export const PORTRAIT_SIZE = 48

function drawBackground(buf: PixelCanvas, pal: CharacterPalette) {
  const top = hexToRgba(pal.bgDark)
  const mid = hexToRgba(pal.bgMid)
  const low = hexToRgba(pal.bgLight)
  for (let y = 1; y < PORTRAIT_SIZE - 1; y++) {
    const t = y / (PORTRAIT_SIZE - 1)
    const row = t < 0.55 ? mixRgba(top, mid, t / 0.55) : mixRgba(mid, low, (t - 0.55) / 0.45)
    for (let x = 1; x < PORTRAIT_SIZE - 1; x++) {
      // Subtle radial vignette darkening toward corners
      const dx = (x - 24) / 24
      const dy = (y - 22) / 24
      const v = Math.min(1, (dx * dx + dy * dy) * 0.42)
      buf.px(x, y, mixRgba(row, top, v))
    }
  }
  // Bounded emissive bounce halo behind the bust, offset opposite the sun vector
  // so the lit side of the face reads as volumetric rather than flat.
  const halo = hexToRgba(pal.accent.light)
  const hx = 24 + BAKED_SHADOW_OFFSET.dx * 3
  const hy = 30 + BAKED_SHADOW_OFFSET.dy * 3
  for (let y = 3; y < PORTRAIT_SIZE - 4; y++) {
    for (let x = 3; x < PORTRAIT_SIZE - 3; x++) {
      const d = Math.hypot((x - hx) / 22, (y - hy) / 24)
      const weight = Math.max(0, 1 - d)
      if (weight <= 0) continue
      buf.px(x, y, halo, Math.round(weight * weight * 36))
    }
  }
  // Subtle frontier dust/glow motes in background
  buf.px(7, 9, pal.accent.light, 150)
  buf.px(8, 9, pal.accent.mid, 85)
  buf.px(39, 13, pal.accent.light, 175)
  buf.px(38, 13, pal.accent.mid, 90)
  buf.px(11, 21, pal.accent.mid, 100)
  buf.px(41, 26, pal.accent.light, 120)
}

function drawEye(buf: PixelCanvas, x: number, y: number, iris: string, lash: string, sclera = '#f0e7e0') {
  // Upper lash curve
  buf.rect(x, y, 5, 1, lash)
  buf.px(x - 1, y + 1, lash)
  // Sclera & iris
  buf.rect(x, y + 1, 5, 2, sclera)
  buf.rect(x + 1, y + 1, 3, 2, iris)
  buf.px(x + 2, y + 2, '#1a1424') // pupil
  // Specular catchlight
  buf.px(x + 1, y + 1, '#ffffff')
  // Subtle lower lid shadow
  buf.rect(x + 1, y + 3, 3, 1, lash, 95)
}

function drawBust(buf: PixelCanvas, id: CrewId, pal: CharacterPalette) {
  // Shoulders & outer coat silhouette
  buf.shadedEllipse(24, 46, 18, 11, pal.coat)
  buf.shadedRect(8, 38, 32, 10, pal.coat)
  // Shoulder top rim light (warm top-left key light)
  buf.rect(10, 36, 8, 1, pal.coat.light)
  buf.rect(30, 36, 7, 1, pal.coat.shadow)

  // Neck & collarbone
  buf.shadedRect(19, 31, 10, 9, pal.skin)
  // Cast shadow from chin onto neck, shifted along the canonical sun vector
  const chinDx = Math.round(BAKED_SHADOW_OFFSET.dx)
  buf.rect(19 + chinDx, 31, 10, 3, pal.skin.dark)
  buf.rect(20 + chinDx, 34, 8, 1, pal.skin.shadow)

  if (id === 'kael') {
    // Open rust work jacket over charcoal thermal shirt
    buf.shadedRect(17, 36, 14, 12, pal.under)
    // Standing jacket lapels
    buf.rect(15, 35, 3, 12, pal.coat.light)
    buf.rect(14, 36, 1, 11, pal.coat.mid)
    buf.rect(30, 35, 3, 12, pal.coat.shadow)
    buf.rect(33, 36, 1, 11, pal.coat.dark)
    // Heavy leather welding strap with brass buckle & amber weld-cell
    buf.line(11, 37, 18, 46, pal.boots.mid)
    buf.line(12, 37, 19, 46, pal.boots.light)
    buf.line(10, 37, 17, 46, pal.boots.dark)
    buf.rect(13, 40, 4, 3, pal.accent.shadow)
    buf.rect(14, 41, 2, 1, pal.accent.spec)
    // Chest pocket & glowing amber indicator
    buf.rect(31, 41, 5, 4, pal.coat.dark)
    buf.rect(32, 42, 3, 2, pal.accent.mid)
    buf.px(32, 42, pal.accent.spec)
  } else if (id === 'nova') {
    // Dark graphite articulated synthetic neck rings
    buf.rect(19, 32, 10, 7, pal.under.dark)
    buf.rect(20, 33, 8, 1, pal.under.light)
    buf.rect(20, 35, 8, 1, pal.under.mid)
    buf.rect(20, 37, 8, 1, pal.under.light)
    // Crisp white ceramic shoulder/chest plating
    buf.shadedRect(11, 36, 26, 11, pal.hair)
    buf.rect(13, 36, 22, 2, pal.hair.spec)
    // Slate-teal inner medical vest panel
    buf.shadedRect(17, 39, 14, 9, pal.coat)
    // Glowing bio-mint diagnostic bar
    buf.rect(19, 40, 10, 2, pal.under.dark)
    buf.rect(20, 40, 8, 1, pal.accent.mid)
    buf.px(21, 40, pal.accent.spec)
    // Medical cross emblem on left ceramic plate
    buf.rect(13, 42, 3, 1, pal.accent.mid)
    buf.rect(14, 41, 1, 3, pal.accent.mid)
    buf.px(14, 42, pal.accent.spec)
    // Ceramic seam lines
    buf.rect(16, 37, 1, 10, pal.hair.shadow)
    buf.rect(31, 37, 1, 10, pal.hair.shadow)
  } else if (id === 'lyra') {
    // Layered violet-plum surveyor collar & draped amethyst scarf
    buf.shadedRect(14, 35, 20, 7, pal.coat)
    buf.rect(16, 36, 16, 1, pal.coat.spec)
    // Draped scarf folds across collarbone
    buf.shadedEllipse(24, 39, 11, 3.8, pal.coat)
    buf.rect(15, 38, 18, 1, pal.coat.light)
    buf.rect(16, 40, 16, 1, pal.coat.dark)
    // Scarf tail hanging down front left
    buf.shadedRect(15, 40, 5, 7, pal.coat)
    buf.rect(16, 44, 3, 1, pal.accent.mid)
    // Rose-glow signal brooch / comms clip
    buf.rect(31, 40, 4, 4, pal.under.dark)
    buf.rect(32, 41, 2, 2, pal.accent.mid)
    buf.px(32, 41, pal.accent.spec)
  } else {
    // Jax: ochre flight bomber jacket + plush cream shearling collar
    buf.shadedRect(14, 34, 20, 7, pal.under)
    // Textured shearling tufts along collar
    for (let sx = 14; sx <= 32; sx += 3) {
      buf.px(sx, 34, pal.under.spec)
      buf.px(sx + 1, 35, pal.under.light)
      buf.px(sx, 39, pal.under.shadow)
    }
    // Dark zipper + diagonal flight harness
    buf.rect(23, 40, 2, 7, pal.coat.dark)
    buf.line(12, 38, 22, 46, pal.boots.mid)
    buf.line(13, 38, 23, 46, pal.boots.light)
    // Glowing amber flight clasp
    buf.rect(16, 41, 4, 3, pal.accent.shadow)
    buf.rect(17, 42, 2, 1, pal.accent.spec)
    buf.rect(31, 42, 4, 2, pal.accent.mid)
  }
}

function drawHeadAndFace(buf: PixelCanvas, id: CrewId, pal: CharacterPalette) {
  // Back hair layer for Lyra (behind neck/ears)
  if (id === 'lyra') {
    buf.shadedEllipse(24, 24, 13.5, 13, pal.hair)
    buf.shadedRect(11, 23, 7, 22, pal.hair)
    buf.shadedRect(30, 23, 7, 23, pal.hair)
    buf.rect(12, 25, 2, 18, pal.hair.light)
    buf.rect(33, 27, 2, 16, pal.hair.light)
  }

  // Ears
  const earColor = id === 'nova' ? pal.hair : pal.skin
  buf.shadedRect(12, 20, 3, 6, earColor)
  buf.shadedRect(33, 20, 3, 6, earColor)
  buf.rect(13, 22, 1, 3, earColor.dark)
  buf.rect(34, 22, 1, 3, earColor.dark)
  if (id === 'nova') {
    buf.rect(11, 21, 1, 4, pal.accent.mid)
    buf.rect(36, 21, 1, 4, pal.accent.mid)
    buf.px(11, 21, pal.accent.spec)
    buf.px(36, 21, pal.accent.spec)
  } else if (id === 'lyra') {
    // Delicate comms earpiece with rose indicator
    buf.rect(12, 22, 2, 3, pal.under.dark)
    buf.px(12, 23, pal.accent.light)
  }

  // Head cranium & sculpted jaw/chin
  buf.shadedEllipse(24, 20.5, 9.8, 11.2, pal.skin)
  buf.shadedEllipse(24, 26.5, 7.6, 6.2, pal.skin)
  // Cheekbone warm highlight (top-left light)
  buf.rect(17, 22, 3, 2, pal.skin.light)
  buf.px(18, 22, pal.skin.spec)
  // Subtle jawline shadow on right
  buf.rect(31, 23, 2, 5, pal.skin.shadow)
  buf.rect(28, 29, 4, 2, pal.skin.shadow)
  buf.rect(21, 31, 6, 1, pal.skin.dark)

  // Hair crown & volume
  buf.shadedEllipse(24, 13, 11, 6.8, pal.hair)
  buf.rect(13, 13, 3, 8, pal.hair.shadow)
  buf.rect(32, 13, 3, 8, pal.hair.dark)
  // Hair sheen band
  buf.rect(17, 8, 9, 2, pal.hair.light)
  buf.rect(19, 8, 4, 1, pal.hair.spec)

  if (id === 'kael') {
    // Rugged short hair + silver-grey temples (clean forehead clearance)
    buf.rect(14, 11, 20, 4, pal.hair.mid)
    buf.rect(15, 10, 14, 2, pal.hair.light)
    buf.rect(14, 15, 2, 4, '#a6989b') // silver temple left
    buf.rect(32, 15, 2, 4, '#87797d') // silver temple right
    // Thick furrowed brows
    buf.rect(16, 18, 6, 1, pal.hair.dark)
    buf.rect(26, 18, 6, 1, pal.hair.dark)
    buf.px(21, 19, pal.skin.shadow)
    // Warm hazel-brown eyes
    drawEye(buf, 17, 20, '#6e4e42', pal.hair.dark)
    drawEye(buf, 26, 20, '#6e4e42', pal.hair.dark)
    // Nose bridge & weathered cheek crease
    buf.rect(23, 20, 2, 5, pal.skin.light)
    buf.rect(24, 24, 2, 1, pal.skin.shadow)
    buf.px(22, 24, pal.skin.shadow)
    buf.px(29, 24, pal.skin.shadow)
    // Full sculpted beard & mustache
    buf.shadedEllipse(24, 29.5, 8.6, 4.4, pal.hair)
    buf.rect(15, 25, 3, 4, pal.hair.mid)
    buf.rect(30, 25, 3, 4, pal.hair.shadow)
    buf.rect(19, 26, 10, 2, pal.hair.light) // mustache
    buf.px(18, 28, '#a6989b') // grey beard fleck
    buf.px(28, 30, '#8d7f83')
    // Warm stoic mouth tucked under mustache
    buf.rect(21, 28, 6, 1, '#854e43')
    buf.rect(22, 29, 4, 1, pal.hair.dark)
  } else if (id === 'nova') {
    // Polished white-silver ceramic cranial plating + glowing center telemetry LED
    buf.shadedEllipse(24, 12.5, 10.6, 6.2, pal.hair)
    buf.rect(17, 8, 14, 2, pal.hair.spec)
    buf.rect(23, 8, 2, 7, pal.hair.shadow) // center cranial seam
    buf.rect(23, 12, 2, 2, pal.accent.mid)
    buf.px(23, 12, pal.accent.spec)
    // Sleek obsidian optical visor housing
    buf.rect(15, 18, 18, 6, '#1a2533')
    buf.rect(16, 17, 16, 1, '#2d3f52')
    buf.rect(16, 24, 16, 1, '#121924')
    // Twin luminous bio-mint optical lenses with glass reflection
    buf.rect(17, 19, 5, 3, pal.accent.shadow)
    buf.rect(18, 20, 3, 2, pal.accent.mid)
    buf.px(18, 19, pal.accent.spec)
    buf.rect(26, 19, 5, 3, pal.accent.shadow)
    buf.rect(27, 20, 3, 2, pal.accent.mid)
    buf.px(27, 19, pal.accent.spec)
    // Subtle synthetic cheek panel lines + nose contour + serene mouth
    buf.line(16, 25, 18, 30, pal.skin.dark)
    buf.line(32, 25, 30, 30, pal.skin.dark)
    buf.rect(23, 24, 2, 2, pal.skin.light)
    buf.rect(21, 28, 6, 1, pal.skin.dark)
    buf.rect(22, 29, 4, 1, pal.skin.shadow)
  } else if (id === 'lyra') {
    // Side-swept amethyst bangs with natural parting
    buf.rect(14, 11, 12, 4, pal.hair.mid)
    buf.rect(16, 10, 9, 2, pal.hair.light)
    buf.rect(27, 12, 7, 4, pal.hair.shadow)
    buf.line(15, 14, 23, 16, pal.hair.light)
    buf.px(26, 14, pal.skin.light) // soft brow-part peek
    // Front shoulder braid on right side
    buf.shadedRect(30, 30, 5, 15, pal.hair)
    buf.rect(31, 32, 2, 11, pal.hair.light)
    buf.rect(30, 41, 5, 2, pal.accent.mid) // rose braid tie
    buf.px(31, 41, pal.accent.spec)
    // Gentle arched eyebrows
    buf.rect(16, 18, 5, 1, pal.hair.dark)
    buf.rect(27, 18, 5, 1, pal.hair.dark)
    // Expressive violet-tinted eyes
    drawEye(buf, 17, 20, '#5d3e78', pal.hair.dark, '#f8eff8')
    drawEye(buf, 26, 20, '#5d3e78', pal.hair.dark, '#f8eff8')
    // Delicate nose & soft cheek warmth
    buf.rect(23, 21, 2, 4, pal.skin.light)
    buf.px(24, 25, pal.skin.shadow)
    buf.rect(16, 24, 2, 1, '#d9968c', 120)
    buf.rect(30, 24, 2, 1, '#d9968c', 120)
    // Calm half-smile
    buf.rect(21, 28, 6, 1, '#a66263')
    buf.rect(22, 29, 4, 1, '#c98882')
    buf.px(27, 27, '#a66263')
  } else {
    // Jax: tousled hair + brass aviator goggles pushed onto forehead
    buf.rect(13, 12, 22, 4, pal.boots.dark) // leather goggle strap
    // Left & right brass goggle housings
    buf.shadedRect(15, 11, 8, 6, pal.accent)
    buf.shadedRect(25, 11, 8, 6, pal.accent)
    buf.rect(23, 13, 2, 2, pal.boots.mid) // bridge
    // Amber-tinted glass lenses with diagonal glint
    buf.rect(16, 12, 6, 4, '#5e4324')
    buf.rect(17, 13, 4, 2, pal.accent.mid)
    buf.px(17, 12, pal.accent.spec)
    buf.px(18, 13, pal.accent.spec)
    buf.rect(26, 12, 6, 4, '#5e4324')
    buf.rect(27, 13, 4, 2, pal.accent.mid)
    buf.px(27, 12, pal.accent.spec)
    buf.px(28, 13, pal.accent.spec)
    // Tousled hair tufts above goggles
    buf.rect(17, 7, 4, 4, pal.hair.mid)
    buf.rect(22, 6, 5, 5, pal.hair.light)
    buf.rect(27, 8, 5, 3, pal.hair.shadow)
    // Confident asymmetrical eyebrows (one slightly raised)
    buf.rect(16, 18, 5, 1, pal.hair.dark)
    buf.rect(27, 17, 5, 1, pal.hair.dark)
    // Expressive dark eyes
    drawEye(buf, 17, 20, '#422c33', pal.hair.dark)
    drawEye(buf, 26, 20, '#422c33', pal.hair.dark)
    // Nose & strong jawline
    buf.rect(23, 20, 2, 5, pal.skin.light)
    buf.rect(23, 25, 3, 1, pal.skin.shadow)
    // Crooked pilot grin
    buf.rect(21, 28, 5, 1, '#5e3130')
    buf.px(26, 27, '#5e3130')
    buf.px(27, 27, '#5e3130')
    buf.rect(22, 28, 3, 1, '#f2e4d8') // flash of smile
    buf.rect(22, 29, 4, 1, pal.skin.shadow)
  }
}

function drawFrame(buf: PixelCanvas, pal: CharacterPalette) {
  // Outer dark border
  buf.rect(0, 0, PORTRAIT_SIZE, 1, '#1f192b')
  buf.rect(0, PORTRAIT_SIZE - 1, PORTRAIT_SIZE, 1, '#1f192b')
  buf.rect(0, 0, 1, PORTRAIT_SIZE, '#1f192b')
  buf.rect(PORTRAIT_SIZE - 1, 0, 1, PORTRAIT_SIZE, '#1f192b')
  // Subtle inner rim highlight
  buf.rect(1, 1, PORTRAIT_SIZE - 2, 1, pal.accent.mid, 75)
  buf.rect(1, 1, 1, PORTRAIT_SIZE - 2, pal.accent.mid, 55)
  buf.rect(1, PORTRAIT_SIZE - 2, PORTRAIT_SIZE - 2, 1, '#15101f', 110)
  buf.rect(PORTRAIT_SIZE - 2, 1, 1, PORTRAIT_SIZE - 2, '#15101f', 110)
}

export function renderPortraitBuffer(id: CrewId): PixelCanvas {
  const pal = CHARACTER_PALETTES[id]
  const bg = new PixelCanvas(PORTRAIT_SIZE, PORTRAIT_SIZE)
  drawBackground(bg, pal)

  // Draw character silhouette on a separate layer so selective outlines wrap cleanly
  const fg = new PixelCanvas(PORTRAIT_SIZE, PORTRAIT_SIZE)
  drawBust(fg, id, pal)
  drawHeadAndFace(fg, id, pal)
  fg.applyDirectionalRim({ rimStrength: 0.14, aoStrength: 0.18, skipBelowY: PORTRAIT_SIZE - 1, maxPixels: 256 })
  fg.applySelectiveOutline(0.72, PORTRAIT_SIZE - 1)

  // Composite character onto atmospheric background
  for (let y = 1; y < PORTRAIT_SIZE - 1; y++) {
    for (let x = 1; x < PORTRAIT_SIZE - 1; x++) {
      const c = fg.get(x, y)
      if (c[3] > 0) bg.px(x, y, c)
    }
  }

  // Grounded contact AO under the bust, offset along the canonical sun vector.
  // Painted after compositing so it grounds both the bust and the backdrop.
  bg.contactShadow(24, 46, 16, 2.4, '#140e1e', 0.28, BAKED_SHADOW_OFFSET)
  drawFrame(bg, pal)
  return bg
}

export function drawPortrait(canvas: HTMLCanvasElement, id: CrewId) {
  if (canvas.width !== PORTRAIT_SIZE || canvas.height !== PORTRAIT_SIZE) {
    canvas.width = PORTRAIT_SIZE
    canvas.height = PORTRAIT_SIZE
  }
  const ctx = canvas.getContext('2d')!
  renderPortraitBuffer(id).blitTo(ctx)
}
