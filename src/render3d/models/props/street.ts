/**
 * L05 street props: colony streetlamp (emissive lantern head, no per-prop
 * real light) and a neon sign post with pulsing geometry glyphs.
 *
 * Reference: src/scenes/art.ts lamp()/sign(). Glow sprites / pooled lights
 * are a later integration pass; these factories only carry emissive meshes
 * plus named glow anchors.
 */
import { registerModel } from '../../core/ModelRegistry'
import type { BuiltModel, ModelFactory, PropDesc } from '../../contracts'
import { anchor, box, cone, cyl, finalize, glowMat, group, mat, pickVariant, sphere } from './propKit'

// ---------------------------------------------------------------------------
// Streetlamp
// ---------------------------------------------------------------------------

export const streetlampFactory: ModelFactory<PropDesc> = (desc, ctx) => {
  const variant = pickVariant(desc, ['warm', 'mint'], 51)
  const root = group(`prop:streetlamp:${variant}`)
  const p = ctx.palette
  const glowColor = variant === 'mint' ? p.mint : 0xffd9a0
  const metal = mat(ctx, 0x2a2433, { roughness: 0.55, metalness: 0.65 })
  const collar = mat(ctx, 0x4c4354, { roughness: 0.5, metalness: 0.7 })
  const glow = glowMat(ctx, glowColor, 2.3)

  // Foot + base + pole.
  root.add(cyl(0.2, 0.27, 0.14, 14, metal, 0, 0.07, 0))
  root.add(cyl(0.1, 0.13, 0.14, 10, collar, 0, 0.2, 0))
  root.add(cyl(0.05, 0.065, 2.45, 10, metal, 0, 1.46, 0))
  root.add(box(0.18, 0.1, 0.18, collar, 0, 2.62, 0))

  // Lantern head.
  const head = group('lamp-head')
  head.position.y = 2.7
  head.add(box(0.42, 0.08, 0.42, metal, 0, 0, 0))
  head.add(box(0.3, 0.38, 0.3, glow, 0, 0.23, 0))
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      head.add(box(0.05, 0.46, 0.05, metal, sx * 0.17, 0.23, sz * 0.17))
    }
  }
  head.add(box(0.46, 0.07, 0.46, metal, 0, 0.46, 0))
  const cap = cone(0.3, 0.2, collar, 0, 0.6, 0, 4)
  cap.rotation.y = Math.PI / 4
  head.add(cap)
  head.add(sphere(0.05, collar, 0, 0.73, 0, 10, 8))
  root.add(head)

  finalize(root)
  return { root, anchors: { glow: anchor('glow', 0, 2.93, 0) } }
}

registerModel('prop:streetlamp', streetlampFactory)

// ---------------------------------------------------------------------------
// Neon sign post — abstract geometric glyphs, no font/texture dependency.
// ---------------------------------------------------------------------------

const NEON_COLORS = [0xff8fc7, 0x7fe6d0, 0xffd38a] as const

export const neonSignFactory: ModelFactory<PropDesc> = (desc, ctx) => {
  const root = group('prop:neon-sign')
  const p = ctx.palette
  const colorIndex = Math.floor(((desc.seed % 97) / 97) * NEON_COLORS.length)
  const neonColor = NEON_COLORS[colorIndex]
  const postMat = mat(ctx, 0x2a2433, { roughness: 0.55, metalness: 0.65 })
  const panelMat = mat(ctx, 0x1d1a2a, { roughness: 0.6, metalness: 0.35 })
  const rimMat = mat(ctx, 0x433b52, { roughness: 0.5, metalness: 0.6 })
  const neon = glowMat(ctx, neonColor, 2.0)
  const neonAlt = glowMat(ctx, colorIndex === 0 ? p.cyan : p.neonPink, 1.7)

  // Foot plate, post and bracket.
  root.add(box(0.55, 0.09, 0.55, postMat, 0, 0.045, 0))
  root.add(box(0.13, 2.05, 0.13, postMat, 0, 1.07, 0))
  root.add(box(0.5, 0.09, 0.12, rimMat, 0, 1.98, 0))

  // Sign panel with rim.
  const panelY = 2.42
  root.add(box(1.72, 0.98, 0.14, panelMat, 0, panelY, 0))
  root.add(box(1.8, 0.08, 0.2, rimMat, 0, panelY + 0.51, 0))
  root.add(box(1.8, 0.08, 0.2, rimMat, 0, panelY - 0.51, 0))
  root.add(box(0.08, 1.02, 0.2, rimMat, -0.88, panelY, 0))
  root.add(box(0.08, 1.02, 0.2, rimMat, 0.88, panelY, 0))

  // Neon border.
  root.add(box(1.5, 0.05, 0.04, neon, 0, panelY + 0.39, 0.085))
  root.add(box(1.5, 0.05, 0.04, neon, 0, panelY - 0.39, 0.085))
  root.add(box(0.05, 0.78, 0.04, neon, -0.75, panelY, 0.085))
  root.add(box(0.05, 0.78, 0.04, neon, 0.75, panelY, 0.085))

  // Abstract glyph bars (deterministic layout, no text).
  root.add(box(0.36, 0.08, 0.04, neon, -0.36, panelY + 0.12, 0.09))
  root.add(box(0.22, 0.08, 0.04, neonAlt, 0.08, panelY - 0.02, 0.09))
  root.add(box(0.13, 0.13, 0.04, neonAlt, 0.44, panelY + 0.12, 0.09))
  root.add(box(0.5, 0.06, 0.04, neon, -0.2, panelY - 0.22, 0.09))
  root.add(box(0.18, 0.06, 0.04, neonAlt, 0.36, panelY - 0.22, 0.09))

  finalize(root)
  return {
    root,
    anchors: { glow: anchor('glow', 0, panelY, 0.12) },
    update: (_dt, t) => {
      neon.emissiveIntensity = 1.7 + Math.sin(t * 2.3 + desc.seed) * 0.45
      neonAlt.emissiveIntensity = 1.4 + Math.sin(t * 3.1 + desc.seed * 0.7) * 0.4
    },
  }
}

registerModel('prop:neon-sign', neonSignFactory)
