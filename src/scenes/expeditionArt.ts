import type Phaser from 'phaser'
import { SITES, siteIds } from '../data/expedition'
import type { SiteId } from '../data/expedition'
import { ARK, ARK_PROJECTS, ARK_STATIONS, arkProjectOrder } from '../data/story'
import { arkReflectionUnlocked, world } from '../systems/state'
import type { State } from '../systems/state'
import { mix, OUTLINE, shade } from './pixels'
import { AO_COLOR, contactAO } from './d275/ao'
import { bevelRect, parapet, plinth } from './d275/bevel'
import { landmarkGlowPool, landmarkRelief } from './d275/landmarkBases'
import { bounceHalo, rimEdge, rimPixels } from './d275/rim'
import { castShadow, facadeCastShadow, SHADOW_COLOR } from './d275/shadow'
import { sunShadowOffset } from './depth'

type Ink = (c: number, x: number, y: number, w: number, h: number, alpha?: number) => void
const ink = (g: Phaser.GameObjects.Graphics, { x, y }: { x: number; y: number }): Ink =>
  (c, dx, dy, w, h, alpha = 1) => g.fillStyle(c, alpha).fillRect(x + dx, y + dy, w, h)
const dark = 0x292736
const ivory = 0xffdfaa
const teal = 0x9de4c3
const accents: Record<SiteId, number> = {
  lantern: 0xf3a675, station: 0xd0a0dd, signalhive: 0xa9a8ef, yard: 0xe8ad63, nursery: 0x9cdb9a, tide: 0x89d8e7,
  solarspur: 0xf2cf7a, rootvault: 0x8ed0a2, sporeloom: 0xa9dfa5, reefpost: 0x7fd6dc, tidewell: 0x91c8ef, heliograph: 0xe9a66f, bloomvault: 0xa9dfa5, terminus: 0xb9a6ff, viaduct: 0xc9a06a, eastreach: 0xffd88a, tidepools: 0x8ad8c8, mirrorcrag: 0xf2e4b8, tithehouse: 0xd8c29a, switchtower: 0xb8d8a8, keepermark: 0xf2d8b8, milepost: 0xd8a88a, wainwright: 0xa8c8d8, tollgate: 0x7ab893, shrine: 0xf2b88a, bargereserve: 0x6ab8a8, dredgerfloat: 0xd8b87a, sumplight: 0x7ad8e8, tidesap: 0xe8a858, overlook: 0xd8b8f2, lanternshoal: 0xf2d87a, sunkengalley: 0x8aa8b8, duewaterbell: 0xd8b8e8, canopylattice: 0xa8e8c8, riggersroost: 0xd8a878, stormglassspine: 0x9ae8b8, gloamlamp: 0xf2c87a, beachedbuoy: 0xe86a5a, drainagepans: 0xe8d8a8, sunkendome: 0x8ae8c8, auroralmirror: 0xa8e8f2, caravanrest: 0xe8b87a, countinghouse: 0xd8c89a, pumphouse: 0x9ac8d8, verdantwall: 0x7ae8a8, seedstock: 0xd8a86a, strandwarden: 0xe8d8a8, lightstair: 0xffe8a8, prismshelf: 0xa8e8f2, tunersrest: 0xffc888, dawnlighter: 0xffd898, lamptender: 0xd8a86a, glasswright: 0xff9a58, wardsmith: 0xff8a4a, smithslean: 0xc89868, stormcount: 0xe8a86a, countersrest: 0xc8a878, emberward: 0xff8a4a, wardkeepershollow: 0xa89878, pilgrimcache: 0xd8c8a8, pilgrimrest: 0xb8a888, glassmirage: 0x8ac8c8, waystationnine: 0xc8a868, brinebarge: 0xd8e8e8, mirrormere: 0xaee8e8, burnedwaystation: 0x8a5a3a, longboat: 0x8a6a4a, fleetanchorage: 0xf4c87a, fogwhistle: 0xb88a4a, saltwrightbarge: 0xe8f4f4, commodorebarge: 0xd8e8e8, mirrorbell: 0x6a9a7a, mourninglight: 0x9ad8e8, wrecklight: 0xe88a6a, stormwatch: 0xe8c898, bondhouse: 0x9ab8d8, scalehouse: 0xd8c898, duneanchor: 0xe8a86a, raincatch: 0x6ac8e8, wardenswharf: 0x8ab8c8, eelgrasslamp: 0x6ae8c8, tidemill: 0xa8926a, gristkeeper: 0xc8b088,
}

// ---------------------------------------------------------------------------
// 2.75D expedition depth kit.
// Single canonical sun vector: north-west lit, south-east shaded
// (sunShadowOffset(900) -> dx/dy > 0). Every site, cache, record and the Ark
// gets ambient occlusion + contact shadow before its main silhouette, a
// beveled plinth/parapet with seams and rivets, sun-facing rim light / rim
// highlight pixels, and bounded bounce halo / emissive bounce pools for lit
// lamps (quiet when a state-gated structure is unpowered or inactive).
// All emitted geometry is clipped to its cached atlas cell/integer pixels.
// ---------------------------------------------------------------------------
const SUN_MINUTES = 900
const SUN = sunShadowOffset(SUN_MINUTES)
const CELL = { left: -100, top: -70, right: 100, bottom: 100 } as const
const CACHE_CELL = { left: -34, top: -34, right: 34, bottom: 20 } as const
const LOG_CELL = { left: -28, top: -32, right: 28, bottom: 24 } as const
const CACHE_RECORD_CELL = { left: -26, top: -28, right: 26, bottom: 22 } as const
const ARK_BOX = { left: -112, top: -104, right: 112, bottom: 46 } as const
type Call = { color: number; x: number; y: number; w: number; h: number; alpha: number }
type DepthBox = { left: number; top: number; right: number; bottom: number }
type LitHint = { color: number; strength: number; x?: number; y?: number; rx?: number; ry?: number; pool?: 'glow' | 'halo' }
type DepthOpts = {
  box?: DepthBox
  accent: number
  cx?: number
  groundY?: number
  width?: number
  facade?: boolean
  glow?: boolean
  lit?: LitHint
  detail?: boolean
  rim?: number
}

const finiteNum = (v: number) => typeof v === 'number' && Number.isFinite(v)
const clampInt = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(v)))

/** Clips an Ink to a pixel-aligned box with integer coordinates and alpha in [0, 1]. */
function boundedInk(r: Ink, box: DepthBox): Ink {
  return (color, x, y, w, h, alpha = 1) => {
    if (!finiteNum(x) || !finiteNum(y) || !finiteNum(w) || !finiteNum(h) || w <= 0 || h <= 0) return
    const x0 = Math.max(Math.round(x), box.left)
    const y0 = Math.max(Math.round(y), box.top)
    const x1 = Math.min(Math.round(x + w), box.right)
    const y1 = Math.min(Math.round(y + h), box.bottom)
    if (x1 <= x0 || y1 <= y0) return
    const a = finiteNum(alpha) ? Math.max(0, Math.min(1, alpha)) : 1
    if (a <= 0) return
    const c = finiteNum(color) ? Math.trunc(color) & 0xffffff : 0xffffff
    r(c, x0, y0, x1 - x0, y1 - y0, a)
  }
}

/** Runs a painter into a recording Ink so shadows/bevels can precede its silhouette. */
function captureCalls(draw: (r: Ink) => void): Call[] {
  const calls: Call[] = []
  draw((color, x, y, w, h, alpha = 1) => {
    if (!finiteNum(color) || !finiteNum(x) || !finiteNum(y) || !finiteNum(w) || !finiteNum(h) || !finiteNum(alpha)) return
    if (w <= 0 || h <= 0 || alpha <= 0) return
    calls.push({ color, x, y, w, h, alpha })
  })
  return calls
}

function normalizeCalls(calls: Call[], box: DepthBox): Call[] {
  const out: Call[] = []
  for (const c of calls) {
    let x0 = Math.round(c.x)
    let y0 = Math.round(c.y)
    let x1 = Math.round(c.x + c.w)
    let y1 = Math.round(c.y + c.h)
    x0 = Math.max(x0, box.left)
    y0 = Math.max(y0, box.top)
    x1 = Math.min(x1, box.right)
    y1 = Math.min(y1, box.bottom)
    if (x1 <= x0 || y1 <= y0) continue
    const alpha = Math.max(0, Math.min(1, c.alpha))
    if (alpha <= 0) continue
    out.push({ color: Math.trunc(c.color) & 0xffffff, x: x0, y: y0, w: x1 - x0, h: y1 - y0, alpha })
  }
  return out
}

function weightedQuantile(items: Array<{ value: number; weight: number }>, q: number): number {
  if (!items.length) return 0
  const sorted = items.slice().sort((a, b) => a.value - b.value)
  const total = sorted.reduce((sum, item) => sum + Math.max(0, item.weight), 0)
  if (total <= 0) return sorted[Math.round((sorted.length - 1) * q)].value
  let acc = 0
  for (const item of sorted) {
    acc += Math.max(0, item.weight)
    if (acc >= total * q) return item.value
  }
  return sorted[sorted.length - 1].value
}

/** Conservative footprint (ground line, center, width, height) from captured solid calls. */
function siteFootprint(calls: Call[]) {
  const solid = calls.filter(c => c.alpha >= .5)
  if (!solid.length) return { cx: 0, groundY: 8, width: 48, top: -20, height: 28 }
  const inBand = solid
    .filter(c => c.y + c.h >= -18 && c.y + c.h <= 32)
    .map(c => ({ value: c.y + c.h, weight: Math.max(1, c.w * c.h) }))
  const source = inBand.length ? inBand : solid.map(c => ({ value: c.y + c.h, weight: Math.max(1, c.w * c.h) }))
  const groundY = clampInt(weightedQuantile(source, .68), -8, 34)
  const near = solid.filter(c => c.y + c.h >= groundY - 30 && c.y <= groundY + 12)
  const pick = near.length ? near : solid
  const left = weightedQuantile(pick.map(c => ({ value: c.x, weight: Math.max(1, c.w * c.h) })), .12)
  const right = weightedQuantile(pick.map(c => ({ value: c.x + c.w, weight: Math.max(1, c.w * c.h) })), .88)
  const centers = solid
    .filter(c => Math.abs(c.y + c.h - groundY) <= 22)
    .map(c => ({ value: c.x + c.w / 2, weight: Math.max(1, c.w * c.h) }))
  const cx = clampInt(centers.length ? weightedQuantile(centers, .5) : 0, -26, 26)
  const width = clampInt(right - left, 26, 164)
  const top = Math.min(...solid.map(c => c.y))
  return { cx, groundY, width, top, height: Math.max(12, groundY - top + 14) }
}

/** Rasterizes solid calls into coarse rows for rimPixels (bounded by the cell). */
function silhouetteRows(calls: Call[], box: DepthBox): string[] {
  const w = box.right - box.left
  const h = box.bottom - box.top
  const grid = new Uint8Array(w * h)
  for (const c of calls) {
    if (c.alpha < .5) continue
    const x0 = Math.max(0, c.x - box.left)
    const x1 = Math.min(w, c.x + c.w - box.left)
    const y0 = Math.max(0, c.y - box.top)
    const y1 = Math.min(h, c.y + c.h - box.top)
    if (x1 <= x0 || y1 <= y0) continue
    for (let y = y0; y < y1; y++) grid.fill(1, y * w + x0, y * w + x1)
  }
  const rows: string[] = []
  for (let y = 0; y < h; y++) {
    const row = new Array<string>(w)
    for (let x = 0; x < w; x++) row[x] = grid[y * w + x] ? '#' : '.'
    rows.push(row.join(''))
  }
  return rows
}

/** Finds the strongest warm/cool lamp cluster so the emissive bounce pool is bounded and plausible. */
function detectEmissive(calls: Call[], box: DepthBox, groundY: number, width: number) {
  let total = 0
  let weightedX = 0
  let best = 0
  let color = 0
  for (const c of calls) {
    if (c.alpha < .55 || c.w < 2 || c.h < 2 || c.w * c.h > 360) continue
    const red = c.color >> 16 & 255
    const green = c.color >> 8 & 255
    const blue = c.color & 255
    const max = Math.max(red, green, blue)
    const min = Math.min(red, green, blue)
    const lum = .299 * red + .587 * green + .114 * blue
    if (lum < 170 || max < 195 || max - min < 36) continue
    const area = c.w * c.h * c.alpha
    total += area
    weightedX += (c.x + c.w / 2) * area
    if (area > best) { best = area; color = c.color }
  }
  if (total <= 0) return null
  const rx = clampInt(width * .26, 10, 24)
  const ry = 5
  return {
    x: clampInt(weightedX / total, box.left + rx, box.right - rx),
    y: clampInt(groundY + 1, box.top + ry, box.bottom - ry),
    rx,
    ry,
    color,
    strength: Math.min(.34, .12 + total / 260),
  }
}

/** Grounded ambient occlusion + sun-driven contact shadow (directionalShadow family). */
function groundDepth(r: Ink, cx: number, groundY: number, width: number, height: number, facade: boolean) {
  contactAO(r, cx, groundY + 1, clampInt(width * .47, 5, 62), 4, AO_COLOR, .28)
  castShadow(r, cx, groundY + 1, clampInt(width * .44, 5, 58), 4.2, SUN_MINUTES, 0,
    { color: SHADOW_COLOR, alpha: .55 })
  if (facade) {
    facadeCastShadow(r, cx, groundY + 1, clampInt(width, 16, 150), clampInt(height, 12, 76),
      SUN_MINUTES, Math.min(.24, SUN.alpha * .72))
  }
}

/** Beveled 3/4 plinth: sunlit lip, shaded front/east face, joints, rivets and accent inlay. */
function beveledPlinth(r: Ink, cx: number, groundY: number, width: number, accent: number, box: DepthBox) {
  const w = clampInt(width, 18, Math.min(196, box.right - box.left - 4))
  const left = clampInt(cx - w / 2, box.left + 1, box.right - w - 1)
  const y = clampInt(groundY - 2, box.top + 4, box.bottom - 8)
  const stone = mix(0x595269, accent, .16)
  // The plinth is a grounding base, not the structure silhouette: keep it just
  // under full opacity so AO + contact shadow remain the only opaque-free layer
  // before the first solid silhouette stroke.
  const base: Ink = (c, x, px, pw, ph, a = 1) => r(c, x, px, pw, ph, a * .96)
  plinth(base, left, y, w, {
    base: stone,
    light: shade(stone, .42),
    dark: shade(stone, -.5),
    trim: mix(stone, accent, .55),
  }, 6)
  // Top lip, front skirt separation, east side face, seams and rivets.
  base(shade(stone, .58), left + 2, y, Math.max(1, w - 4), 1, .8)
  base(shade(stone, -.34), left + 1, y + 4, Math.max(1, w - 2), 2, .75)
  base(shade(stone, -.6), left + w - 2, y + 1, 2, 5, .85)
  for (let x = left + 7; x < left + w - 5; x += 10) {
    base(shade(stone, -.55), x, y + 2, 1, 4, .55)
    base(shade(accent, .32), x + 1, y + 2, 1, 1, .7)
  }
  if (w >= 32) base(shade(accent, .2), left + Math.round(w / 2), y + 1, 1, 4, .5)
}

/**
 * Adds restrained raised-frame bevel, seam and rivet micro-detail to the two
 * largest solid body faces so consoles, pylons, domes, arches, gates and
 * machinery keep readable planes at expedition zoom.
 */
function autoRelief(r: Ink, calls: Call[], groundY: number, accent: number) {
  const candidates = calls
    .filter(c => c.alpha >= .78 && c.w >= 20 && c.h >= 12
      && c.y + c.h <= groundY + 4 && c.color !== dark && c.color !== SHADOW_COLOR && c.color !== AO_COLOR)
    .sort((a, b) => b.w * b.h - a.w * a.h)
  const picked: Call[] = []
  for (const c of candidates) {
    if (picked.some(p => Math.abs(p.x - c.x) < 4 && Math.abs(p.y - c.y) < 4
      && Math.abs(p.w - c.w) < 4 && Math.abs(p.h - c.h) < 4)) continue
    picked.push(c)
    if (picked.length >= 2) break
  }
  for (const c of picked) raisedFrame(r, c.x + 1, c.y + 1, c.w - 2, c.h - 2, c.color, accent)
}

/**
 * Shared 2.75D structure pass: directional ground AO + contact shadow ->
 * beveled plinth -> bounded glow/bounce pool -> silhouette relief -> rim highlight.
 */
function drawWithDepth(r: Ink, draw: (r: Ink) => void, opts: DepthOpts) {
  const box = opts.box ?? CELL
  const boxed = boundedInk(r, box)
  const calls = normalizeCalls(captureCalls(draw), box)
  const fp = siteFootprint(calls)
  const cx = opts.cx ?? fp.cx
  const groundY = opts.groundY ?? fp.groundY
  const width = opts.width ?? fp.width
  const top = calls.length ? Math.min(...calls.map(c => c.y)) : groundY - 20
  const height = Math.max(12, groundY - top + 14)

  // Grounding layer stays below every silhouette pixel.
  groundDepth(boxed, cx, groundY, width, height, opts.facade !== false)
  beveledPlinth(boxed, cx, groundY, width + 8, opts.accent, box)

  // Bounded emissive pool / bounce halo: explicit state hints win; otherwise
  // detect a lit lamp or accent glint in the captured structure.
  let lit = opts.lit
  if (!lit && opts.glow !== false) {
    const detected = detectEmissive(calls, box, groundY, width)
    if (detected) lit = { ...detected, pool: 'glow' }
  }
  if (lit && lit.strength > 0) {
    const maxRx = Math.max(4, Math.floor((box.right - box.left) / 2) - 2)
    const maxRy = Math.max(2, Math.floor((box.bottom - box.top) / 2) - 2)
    const rx = Math.min(maxRx, clampInt(lit.rx ?? Math.min(28, Math.max(8, width * .3)), 4, 38))
    const ry = Math.min(maxRy, clampInt(lit.ry ?? 5, 2, 10))
    const gx = clampInt(lit.x ?? cx, box.left + rx, box.right - rx)
    const gy = clampInt(lit.y ?? groundY + 1, box.top + ry, box.bottom - ry)
    if (lit.pool === 'halo') bounceHalo(boxed, gx, gy, rx, ry, lit.color, lit.strength)
    else landmarkGlowPool(boxed, gx, gy, rx, ry, lit.color, lit.strength)
  }

  for (const c of calls) boxed(c.color, c.x, c.y, c.w, c.h, c.alpha)
  if (opts.detail !== false) autoRelief(boxed, calls, groundY, opts.accent)

  const rows = silhouetteRows(calls, box)
  const shiftedRim: Ink = (c, x, y, w, h, a = 1) => boxed(c, x + box.left, y + box.top, w, h, a)
  rimPixels(shiftedRim, rows, opts.accent, opts.rim ?? .55, SUN_MINUTES)
}

/** Raised frame overlay with sunlit lip, shaded south/east edges, seam and rivets. */
function raisedFrame(r: Ink, x: number, y: number, w: number, h: number, base: number, accent: number) {
  if (w < 4 || h < 4) return
  const light = shade(base, .4)
  const dark = shade(base, -.45)
  r(light, x, y, w, 1, .85)
  r(shade(base, .22), x, y + 1, 1, h - 2, .75)
  r(dark, x + 1, y + h - 1, w - 1, 1, .8)
  r(dark, x + w - 1, y + 1, 1, h - 2, .75)
  if (w >= 12 && h >= 8) {
    const seam = y + Math.round(h / 2)
    r(shade(base, -.3), x + 2, seam, w - 4, 1, .45)
    for (let rx = x + 4; rx < x + w - 3; rx += 8) {
      r(OUTLINE, rx, y + 2, 1, 1, .7)
      r(shade(accent, .35), rx + 1, y + 2, 1, 1, .65)
    }
  }
}

/** Re-anchors an Ink inside one recorded coordinate space (e.g. Ark stations/projects). */
function offsetInk(r: Ink, origin: { x: number; y: number }, target: { x: number; y: number }): Ink {
  const dx = target.x - origin.x
  const dy = target.y - origin.y
  return (c, x, y, w, h, a = 1) => r(c, x + dx, y + dy, w, h, a)
}

function crates(r: Ink, x: number, y: number, hue: number) {
  castShadow(r, x + 10, y + 10, 12, 3.6, SUN_MINUTES, 0, { alpha: .55 })
  r(dark, x, y, 21, 11)
  bevelRect(r, x + 1, y + 1, 19, 8, {
    base: 0x6c5a62,
    light: shade(hue, .34),
    dark: shade(0x64535c, -.34),
    trim: hue,
  }, { trim: true })
  r(hue, x + 2, y + 1, 17, 2, .8)
  for (const i of [4, 15]) {
    r(0xa18a82, x + i, y + 2, 2, 7)
    r(shade(0x64535c, -.4), x + i + 2, y + 3, 1, 5, .55)
    r(OUTLINE, x + i, y + 6, 1, 1, .7)
  }
  r(shade(0x64535c, -.4), x + 2, y + 5, 17, 1, .4)
  r(ivory, x + 8, y + 5, 4, 2)
  rimEdge(r, x, y, 21, 11, hue, .55)
}

function lamps(r: Ink, x: number, y: number, hue: number) {
  // Bounded bounce halo behind the post/head (no rectangular flat halo).
  landmarkGlowPool(r, x + 1, y - 13, 9, 6, hue, .45)
  castShadow(r, x + 3, y + 1, 6, 3, SUN_MINUTES, 0, { alpha: .5 })
  bounceHalo(r, x + 1, y + 1, 8, 3, hue, .35)
  r(dark, x, y - 12, 2, 14)
  r(shade(hue, -.45), x, y - 12, 1, 12, .9)
  r(shade(0x595269, -.15), x + 1, y - 10, 1, 11, .8)
  bevelRect(r, x - 2, y - 13, 6, 4, {
    base: hue,
    light: shade(hue, .42),
    dark: shade(hue, -.42),
    trim: shade(hue, -.2),
  }, { trim: true })
  r(OUTLINE, x + 2, y - 12, 1, 2, .65)
  r(ivory, x - 1, y - 12, 3, 1, .9)
  rimEdge(r, x - 2, y - 13, 6, 4, hue, .75)
}

function depot(r: Ink) {
  r(dark, -51, -38, 104, 44)
  r(0x725862, -47, -34, 96, 36)
  r(0x9a716e, -47, -33, 96, 4)
  for (let i = -46; i < 48; i += 12) r(0x594653, i, -28, 2, 29)
  r(dark, -53, -37, 107, 6)
  for (let i = 0; i < 11; i++) {
    r(i < 4 ? 0xc48874 : 0xa46c68, -36 - i, -49 + i, 72 + i * 2, 1)
    for (let x = -27; x < 39; x += 13) r(0x77535a, x - i, -49 + i, 1, 1)
  }
  r(0x4b3d4c, -51, -40, 103, 4)
  r(0xf3a675, -49, -39, 99, 1)
  for (const x of [-39, 23]) {
    r(dark, x, -26, 16, 17)
    r(0xb46d58, x + 2, -24, 12, 13)
    r(0xeab183, x + 2, -23, 10, 3)
    r(ivory, x + 3, -20, 4, 5)
    r(0x6e4d51, x + 8, -24, 1, 13)
  }
  r(dark, -11, -23, 23, 28)
  r(0xaa796c, -9, -25, 19, 7)
  r(ivory, -5, -23, 11, 2)
  r(0x594751, -8, -15, 16, 14)
  for (let x = -37; x < 40; x += 12) r(0xc58871, x, 3, 7, 2)
  crates(r, -70, -15, 0xb68675)
  crates(r, 52, -9, 0xd39573)
  lamps(r, -53, 16, 0xf3a675)
  lamps(r, 54, 16, 0xf3a675)
}

function station(r: Ink) {
  for (const y of [-28, -20]) {
    r(dark, -100, y, 195, 4)
    r(0x8c829c, -98, y + 1, 191, 1)
  }
  for (let x = -97; x < 91; x += 10) r(0x66566c, x, -30, 3, 17)
  r(dark, -52, -9, 106, 14)
  r(0x797089, -49, -11, 100, 12)
  for (let x = -46; x < 49; x += 9) r(0xe5bba3, x, -1, 5, 1)
  r(dark, -48, -48, 41, 44)
  r(0x605877, -45, -46, 37, 38)
  r(0x897999, -42, -45, 34, 4)
  r(dark, 10, -48, 39, 44)
  r(0x605877, 13, -45, 34, 38)
  for (const x of [-42, 16]) {
    r(0x373849, x, -38, 25, 12)
    r(0x709297, x + 2, -36, 20, 8)
    r(0xb9c7bb, x + 3, -35, 12, 1)
    r(dark, x + 11, -38, 2, 12)
    r(0xab8aa8, x + 2, -21, 17, 4)
  }
  r(0x43394f, -54, -52, 75, 7)
  r(0xba9bbb, -53, -53, 64, 2)
  r(0x43394f, 27, -52, 26, 7)
  r(0xba9bbb, 30, -53, 20, 2)
  r(0x877393, 12, -45, 2, 16)
  r(0x877393, 16, -46, 2, 7)
  r(dark, -15, -25, 30, 18)
  r(0xa0849a, -13, -22, 26, 2)
  for (let x = -10; x < 12; x += 5) r(0xb787b3, x, -18, 3, 5)
  r(dark, -89, 24, 25, 5)
  r(0xa48bad, -89, 24, 20, 2)
  r(0xb8768c, -87, 19, 3, 8)
  lamps(r, 68, -8, 0xd0a0dd)
}

function overlook(r: Ink) {
  // tall survey tower with a map room on stilts above the coastal shelf
  for (const px of [-14, 10]) {
    r(dark, px, -30, 5, 34)
    r(0x5c4e42, px + 1, -29, 3, 32)
  }
  r(dark, -18, -34, 36, 6)
  r(0x6a5a48, -17, -33, 34, 4)
  // map room
  r(dark, -22, -58, 44, 26)
  r(0x6a5c50, -21, -57, 42, 24)
  r(0x8a7a68, -20, -56, 40, 2)
  // wide map window with etched frontier lines
  r(0x2a3038, -16, -52, 32, 12)
  r(0x3a4a58, -15, -51, 30, 10)
  for (const ly of [-48, -45]) r(0xd8b8f2, -14, ly, 28, 1, .6)
  for (const lx of [-8, 2, 10]) r(0xd8b8f2, lx, -51, 1, 10, .5)
  r(0xfff2c8, -6, -47, 2, 2)
  // roof and antenna
  r(dark, -24, -62, 48, 5)
  r(0x4a4038, -23, -61, 46, 3)
  r(dark, -2, -74, 2, 13)
  r(0xd8b8f2, -3, -75, 4, 2)
  // telescope barrel peeking east
  r(dark, 22, -52, 16, 5)
  r(0x7a6a58, 23, -51, 14, 3)
  r(0xd8b8f2, 35, -51, 2, 2)
  // supply crates at the stilts
  r(dark, -30, -8, 10, 8)
  r(0x7a6248, -29, -7, 8, 6)
  r(0x9a8262, -29, -7, 8, 1)
}

function tidepools(r: Ink) {
  // terraced fossil pools stepping down toward the water
  for (const [ty, tw] of [[-26, 84], [-14, 100], [-2, 116]] as const) {
    r(dark, -tw / 2, ty, tw, 10)
    r(0x5c6a62, -tw / 2 + 1, ty + 1, tw - 2, 8)
    r(0x3a4a52, -tw / 2 + 4, ty + 3, tw - 8, 4)
    r(0x8ad8c8, -tw / 2 + 4, ty + 3, tw - 8, 1, .8)
  }
  // fossil shell arcs embedded in the terraces
  for (const [fx, fy] of [[-28, -24], [12, -13], [-8, -1], [30, -25]] as const) {
    r(0xd8e8dc, fx, fy, 6, 4)
    r(0x5c6a62, fx + 1, fy + 1, 4, 2)
    r(0xd8e8dc, fx + 1, fy, 1, 1)
  }
  // survey placard post
  r(dark, -46, -30, 3, 22)
  r(0x6a5a44, -45, -29, 1, 20)
  r(dark, -52, -34, 14, 8)
  r(0x7a6a52, -51, -33, 12, 6)
  r(0x8ad8c8, -49, -32, 8, 1)
}

function mirrorcrag(r: Ink) {
  // sun-facing crag shelf studded with survey mirrors
  r(dark, -40, -40, 80, 34)
  r(0x6a6258, -38, -38, 76, 30)
  r(0x8a8274, -37, -37, 74, 3)
  r(0x4a443c, -38, -14, 76, 6)
  // tilted mirror faces catching the sun
  for (const [mx, my] of [[-28, -30], [-6, -34], [18, -28], [32, -33]] as const) {
    r(dark, mx, my, 10, 8)
    r(0xc8ccd8, mx + 1, my + 1, 8, 5)
    r(0xffffff, mx + 2, my + 1, 5, 1)
    r(0xf2e4b8, mx + 2, my + 2, 3, 2, .8)
    r(0x4a443c, mx + 3, my + 6, 3, 6)
  }
  // ledger lectern
  r(dark, -4, -14, 12, 10)
  r(0x6a5a44, -3, -13, 10, 8)
  r(0xd8e0e8, -1, -12, 6, 4)
  r(0xf2e4b8, 0, -11, 4, 1)
  // crumbled base rocks
  for (const [bx, by] of [[-34, -4], [-12, -2], [22, -4], [36, -3]] as const) {
    r(0x5c5548, bx, by, 7, 4)
    r(0x8a8274, bx, by, 7, 1, .8)
  }
}

function wainwright(r: Ink) {
  // wainwright camp: broken wagon silhouette, axle trestles and the trader’s strongbox
  r(dark, -28, -6, 56, 12)
  r(0x6a5a4c, -26, -8, 52, 12)
  r(0x9a8474, -25, -7, 50, 2)
  // broken wagon bed
  r(dark, -24, -18, 26, 12)
  r(0x7a5c3c, -23, -17, 24, 9)
  r(0x9a7e5c, -23, -17, 24, 2)
  for (const x of [-20, -12, -4]) r(0x5c4a38, x, -14, 2, 6)
  // wagon wheel leaning against the bed
  r(dark, 0, -18, 12, 12)
  r(0x6a4e3a, 1, -17, 10, 10)
  r(0x4a382c, 3, -15, 6, 6)
  r(0x8a6a4e, 5, -17, 2, 10)
  r(0x8a6a4e, 1, -13, 10, 2)
  // axle trestles
  for (const tx of [14, 22]) {
    r(dark, tx, -14, 4, 8)
    r(0x5c4a38, tx + 1, -13, 2, 6)
  }
  r(dark, 12, -17, 14, 4)
  r(0x7a5c3c, 13, -16, 12, 2)
  // strongbox on the trestle side
  r(dark, 15, -26, 12, 9)
  r(0x4a4038, 16, -25, 10, 7)
  r(0xa8c8d8, 19, -25, 4, 3)
  r(0xfff2c8, 20, -24, 2, 1)
}
function bargereserve(r: Ink) {
  // bargemaster mooring: tarred stone, rope posts, a beached skiff silhouette and the reserve coffer
  r(dark, -26, -6, 52, 12)
  r(0x4e5c58, -24, -8, 48, 12)
  r(0x7a9a8e, -23, -7, 46, 2)
  // mooring stone with the tarred bond plate
  r(dark, -18, -26, 10, 20)
  r(0x6a6e66, -17, -25, 8, 18)
  r(0x9aa898, -17, -25, 8, 2)
  r(dark, -15, -21, 5, 6)
  r(0x2e2a26, -14, -20, 3, 4)
  r(0x6ab8a8, -13, -19, 1, 1)
  // rope posts with sagging line
  for (const px of [4, 14]) {
    r(dark, px, -16, 3, 10)
    r(0x5c4a3c, px + 1, -15, 1, 8)
  }
  for (let i = 0; i < 9; i++) r(0x8a7258, 5 + i, -15 + Math.abs(4 - i) / 3, 1, 1)
  // beached skiff silhouette
  r(dark, -6, -10, 18, 6)
  r(0x4a3e36, -5, -9, 16, 4)
  r(0x6a584a, -4, -9, 14, 1)
  r(dark, 10, -11, 3, 3)
  // reserve coffer under the stone’s lee
  r(dark, -14, -10, 12, 7)
  r(0x3e4a44, -13, -9, 10, 5)
  r(0x6ab8a8, -10, -9, 4, 2)
  r(0xfff2c8, -9, -8, 2, 1)
}

function tidesap(r: Ink) {
  // resin-tapper hollow: leaning tapped trunk with sap channels, collecting pots and the amber-sealed cache
  r(dark, -24, -6, 48, 12)
  r(0x5c564a, -22, -8, 44, 12)
  r(0x8a8268, -21, -7, 42, 2)
  // leaning resin trunk
  r(dark, -8, -34, 10, 28)
  r(0x4a3c30, -7, -33, 8, 26)
  r(0x6a5844, -7, -33, 3, 26)
  // slashed sap channels running amber
  for (const [cx, cy] of [[-5, -28], [-4, -22], [-5, -16]] as const) {
    r(0x2e241c, cx, cy, 4, 1)
    r(0xe8a858, cx + 1, cy + 1, 1, 3)
  }
  r(0xe8a858, -5, -13, 2, 5)
  r(0xffd888, -4, -12, 1, 2)
  // collecting pot under the drip
  r(dark, -7, -8, 7, 4)
  r(0x6a4e3a, -6, -8, 5, 3)
  r(0xe8a858, -5, -8, 3, 1)
  // amber-sealed cache stone at the roots
  r(dark, 8, -13, 14, 9)
  r(0x4e4640, 9, -12, 12, 7)
  r(0xe8a858, 10, -12, 10, 4)
  r(0xffd888, 12, -11, 3, 2)
  r(0xc88838, 17, -11, 2, 1)
  // spare tap tools
  r(0x8a7258, 2, -9, 5, 1)
  r(0x8a7258, 3, -10, 1, 3)
}

function dredgerfloat(r: Ink) {
  // dredger raft: lashed plank platform, crane arm with hook and the float locker
  r(dark, -24, -6, 48, 12)
  r(0x5c5248, -22, -8, 44, 12)
  r(0x8a7a64, -21, -7, 42, 2)
  // lashed planks
  for (const y of [-5, -2, 1]) r(0x6a5a48, -20, y, 40, 1)
  for (const x of [-18, -6, 6, 18]) r(dark, x, -6, 1, 10)
  // crane post and angled arm
  r(dark, 8, -26, 4, 20)
  r(0x5c4a3c, 9, -25, 2, 18)
  r(dark, -2, -28, 14, 3)
  r(0x6a584a, -1, -27, 12, 1)
  r(dark, -3, -26, 2, 8)
  r(0x8a7258, -2, -25, 1, 6)
  r(dark, -4, -18, 3, 3)
  r(0xd8b87a, -3, -17, 1, 1)
  // float locker on deck
  r(dark, 12, -14, 12, 8)
  r(0x4a4038, 13, -13, 10, 6)
  r(0xd8b87a, 16, -13, 4, 3)
  r(0xfff2c8, 17, -12, 2, 1)
  // barrel buoys
  for (const bx of [-16, -10]) {
    r(dark, bx, -12, 5, 6)
    r(0x7a5c3c, bx + 1, -11, 3, 4)
  }
}

function gloamlamp(r: Ink) {
  // lamp-lighters' anchorage: stone oil pot, tall lamp standard with a glass reservoir and the oil vault
  r(dark, -20, -6, 40, 12)
  r(0x46565c, -18, -8, 36, 12)
  r(0x6e8a92, -19, -7, 34, 2)
  // lamp standard: fluted post and glass reservoir
  r(dark, -3, -32, 4, 26)
  r(0x6a5a4c, -2, -31, 2, 24)
  for (const ry of [-26, -20, -14]) r(0x8a7258, -2, ry, 2, 1)
  r(dark, -6, -38, 10, 8)
  r(0x3e4a50, -5, -37, 8, 6)
  r(0xf2c87a, -3, -36, 4, 4)
  r(0xfff2c8, -2, -35, 2, 2)
  r(0xf2c87a, -6, -38, 10, 8, .16)
  // press wheel beside the standard
  r(dark, 6, -16, 8, 8)
  r(0x5c4a3c, 7, -15, 6, 6)
  r(0x8a7258, 9, -14, 2, 4)
  // stone oil pot
  r(dark, -14, -12, 8, 6)
  r(0x4a5560, -13, -11, 6, 4)
  r(0xf2c87a, -12, -11, 4, 1)
  // oil vault at the base
  r(dark, -2, -10, 12, 8)
  r(0x3e3430, -1, -9, 10, 6)
  r(0xf2c87a, 2, -9, 4, 2)
}

function caravanrest(r: Ink) {
  // trail wardens' wayside shrine: stone circle, wheeltop shrine on a post, small lamp alcove
  r(dark, -18, -4, 36, 10)
  r(0x5c5548, -16, -6, 32, 10)
  r(0x8a8072, -15, -5, 30, 2)
  // stone circle rim
  for (const [sx, sy] of [[-14, 2], [-8, 4], [0, 4], [8, 4], [14, 2]] as const) {
    r(dark, sx - 2, sy - 2, 5, 4)
    r(0x7a7264, sx - 1, sy - 3, 4, 3)
  }
  // shrine post
  r(dark, -2, -26, 4, 22)
  r(0x6a5a44, -1, -25, 2, 21)
  // wagon wheel top: rounded rim ring + spokes
  r(dark, -7, -39, 14, 16)
  r(dark, -9, -37, 18, 12)
  r(0x4a3e32, -6, -38, 12, 14)
  r(0x4a3e32, -8, -36, 16, 10)
  r(0x2e2620, -5, -36, 10, 10)
  r(0x2e2620, -7, -34, 14, 6)
  r(0x8a7258, -6, -33, 12, 2)
  r(0x8a7258, -1, -37, 2, 12)
  r(0x8a7258, -5, -35, 3, 2)
  r(0x8a7258, 2, -35, 3, 2)
  r(dark, -3, -33, 6, 5)
  r(0xe8b87a, -2, -32, 4, 3)
  r(0xfff2c8, -1, -31, 2, 1)
  // small lamp alcove at base
  r(dark, 5, -12, 8, 8)
  r(0x3e3630, 6, -11, 6, 6)
  r(0xe8b87a, 7, -10, 4, 2)
  r(0xe8b87a, 4, -13, 10, 10, .14)
  // offering drawer at base
  r(dark, -11, -11, 8, 7)
  r(0x55483c, -10, -10, 6, 5)
  r(0xe8b87a, -9, -9, 4, 1)
}

function countinghouse(r: Ink) {
  // saltern counting house: squat stone hall, slate roof, tally-frame beside the door, strongbox slit
  r(dark, -22, -26, 44, 32)
  r(0x6e6656, -20, -24, 40, 30)
  r(0x8a8070, -20, -24, 40, 3)
  // slate roof
  r(dark, -24, -32, 48, 8)
  r(0x46403c, -22, -30, 44, 6)
  for (let i = 0; i < 5; i++) r(0x59524a, -20 + i * 9, -30, 2, 6)
  r(0xd8c89a, -22, -31, 44, 1, .5)
  // door
  r(dark, -5, -14, 10, 20)
  r(0x3e362e, -4, -13, 8, 19)
  r(0xd8c89a, -1, -6, 2, 2)
  // tally-frame: posts + bead rows
  r(dark, 9, -18, 2, 16)
  r(dark, 17, -18, 2, 16)
  for (const ry of [-16, -12, -8]) {
    r(0x8a7258, 9, ry, 10, 1)
    r(0xd8c89a, 10 + (ry + 16) % 3, ry - 1, 2, 2)
    r(0xd8c89a, 14, ry - 1, 2, 2)
  }
  // strongbox slit in the wall
  r(dark, -16, -8, 7, 5)
  r(0x2e2824, -15, -7, 5, 3)
  r(0xd8c89a, -14, -7, 3, 1)
  // salt crust at the base
  r(0xf2ead8, -20, 4, 40, 1, .6)
  r(0xf2ead8, -12, 5, 18, 1, .4)
}

function pumphouse(r: Ink) {
  // tide pump house: low brick housing, big flywheel on a side axle, pipe run to the pans, brake lever
  r(dark, -20, -16, 34, 22)
  r(0x5c5348, -18, -14, 30, 20)
  r(0x7a6e60, -18, -14, 30, 3)
  for (const bx of [-14, -6, 2]) r(0x46403a, bx, -10, 2, 14)
  // roof cap
  r(dark, -21, -19, 36, 5)
  r(0x4a4340, -19, -18, 32, 3)
  // flywheel on side axle: ring + spokes + hub
  r(dark, 13, -18, 20, 20)
  r(0x3e3833, 14, -17, 18, 18)
  r(0x6a5f52, 15, -16, 16, 16)
  r(0x3e3833, 17, -14, 12, 12)
  r(0x9ac8d8, 20, -11, 6, 6)
  r(0xd8f2f2, 22, -10, 2, 2)
  for (const [sx, sy, sw, sh] of [[18, -8, 10, 1], [22, -13, 1, 10]] as const) r(0x9ac8d8, sx, sy, sw, sh, .8)
  // pipe run
  r(dark, -20, 2, 12, 5)
  r(0x4e5c60, -19, 3, 10, 3)
  r(0x9ac8d8, -19, 3, 10, 1, .5)
  // brake lever
  r(dark, 6, -4, 3, 10)
  r(0x8a5a48, 7, -6, 1, 6)
  r(0xd8b87a, 6, -7, 3, 2)
  // brine crust
  r(0xe8f2f2, -18, 6, 30, 1, .5)
}

function gristkeeper(r: Ink) {
  // bench and lean-to above the strait: sloped roof shelter, carved bench, measure cairn
  // lean-to: two posts and a sloped roof
  r(dark, -18, -26, 3, 26)
  r(dark, 15, -20, 3, 20)
  r(0x46403a, -20, -28, 40, 5)
  r(0x5a544c, -19, -27, 38, 2)
  r(0x6e675e, -19, -25, 38, 1)
  // bench with carved lid resting against the posts
  r(dark, -12, -6, 24, 6)
  r(0x8a6a4a, -11, -5, 22, 4)
  r(0xb8925a, -11, -5, 22, 1)
  // carved marks on the lid
  r(0x4a3524, -8, -4, 1, 2)
  r(0x4a3524, -4, -4, 1, 2)
  r(0x4a3524, 0, -4, 1, 2)
  r(0x4a3524, 4, -4, 1, 2)
  // bench legs
  r(dark, -10, 0, 3, 4)
  r(dark, 7, 0, 3, 4)
  // measure cairn beside the bench
  r(dark, 18, -4, 8, 8)
  r(0x6a6a72, 19, -3, 6, 6)
  r(0x8a8a92, 20, -2, 4, 2)
  // unfinished shore garden rows
  r(0x5c5548, -34, 2, 12, 6)
  r(0x4a453e, -33, 3, 10, 1)
  r(0x4a453e, -33, 5, 10, 1)
  r(0x4f9e6e, -31, 3, 1, 1)
  r(0x4f9e6e, -27, 5, 1, 1)
}

function tidemill(r: Ink) {
  // stone millhouse with a big half-submerged waterwheel, sluice channel, grain loft window
  // millhouse
  r(dark, 4, -26, 26, 32)
  r(0x6a6a72, 5, -25, 24, 30)
  r(0x8a8a92, 5, -25, 24, 4)
  // roof
  r(0x46403a, 2, -30, 30, 5)
  r(0x5a544c, 4, -29, 26, 2)
  // grain loft window
  r(0xffe8a8, 14, -20, 6, 5)
  r(dark, 14, -16, 6, 1)
  // door
  r(dark, 8, -6, 7, 11)
  r(0x3a2e22, 9, -5, 5, 10)
  // waterwheel: rounded rim ring + paddles, half in the millpond
  r(dark, -24, -20, 22, 26)
  r(dark, -26, -18, 26, 22)
  r(0x4a3e32, -22, -18, 18, 22)
  r(0x4a3e32, -24, -16, 22, 18)
  r(0x2e2620, -20, -15, 14, 16)
  r(0x2e2620, -22, -13, 18, 12)
  // paddles and spokes
  r(0x8a6a4a, -21, -9, 20, 2)
  r(0x8a6a4a, -12, -16, 2, 16)
  r(0x8a6a4a, -18, -13, 3, 2)
  r(0x8a6a4a, -6, -13, 3, 2)
  r(0x8a6a4a, -18, -5, 3, 2)
  r(0x8a6a4a, -6, -5, 3, 2)
  r(dark, -14, -10, 5, 4)
  r(0xa8926a, -13, -9, 3, 2)
  // millpond water over the wheel bottom
  r(0x2e5c6e, -26, 0, 28, 5)
  r(0x6ac8e8, -24, 1, 24, 1, .7)
  // sluice channel to the strait
  r(0x46403a, -34, -4, 8, 3)
  r(0x6ac8e8, -33, -3, 6, 1)
  // grain sacks
  r(0xb8925a, 32, 2, 5, 4)
  r(0xd8c89a, 33, 2, 3, 1)
}

function eelgrasslamp(r: Ink) {
  // glass lamp buoy bedded in eelgrass: rounded lamp glass on a short mast, eelgrass ribbons around
  // eelgrass ribbons
  for (const [ex, ey, h] of [[-30, 0, 14], [-18, 4, 10], [18, 2, 12], [30, -2, 14], [-8, 6, 8], [10, 6, 8]] as const) {
    r(0x2e6e4e, ex - 1, ey - h, 2, h)
    r(0x4f9e6e, ex - 1, ey - h, 1, h - 2, .9)
  }
  // short mast
  r(dark, -1, -20, 2, 20)
  r(0x6a6a72, -1, -20, 2, 20, .0)
  // lamp glass: rounded bulb
  r(dark, -7, -32, 14, 14)
  r(0x8ab8c8, -6, -31, 12, 12)
  r(0xbfe8f2, -5, -30, 10, 10)
  r(0xe8fbff, -3, -29, 5, 5)
  // lamp cap and base ring
  r(0x46403a, -5, -34, 10, 3)
  r(0x46403a, -6, -20, 12, 2)
  // inner flame dot
  r(0xffe8a8, -1, -26, 2, 3)
  // tender's crate and shellbook cairn
  r(0xb8925a, 16, 2, 5, 4)
  r(0x8a8a92, -22, 5, 3, 2)
  // wet sand sheen
  r(0x6ae8c8, -34, 9, 26, 1, .4)
  r(0x6ae8c8, 8, 10, 30, 1, .35)
}

function wardenswharf(r: Ink) {
  // timber wharf deck on posts, landing crane with hook, mooring bollards, stacked crates
  // deck
  r(dark, -30, -4, 60, 10)
  r(0x6a4e33, -29, -3, 58, 8)
  for (const px of [-26, -10, 6, 22]) r(0x4a3524, px, -3, 2, 8)
  // deck plank lines
  r(0x8a6a4a, -29, -1, 58, 1)
  r(0x8a6a4a, -29, 2, 58, 1)
  // posts under the deck
  for (const px of [-26, -2, 22]) r(dark, px, 6, 3, 6)
  // landing crane: mast, boom, cable, hook
  r(dark, -20, -30, 4, 26)
  r(0x6a6a72, -19, -29, 2, 25)
  r(0x8a8a92, -18, -30, 26, 3)
  r(0x46403a, 6, -27, 1, 18)
  r(0x46403a, 4, -9, 5, 4)
  r(0x8ab8c8, 5, -8, 3, 2)
  // crane counterweight box
  r(0x46403a, -26, -32, 8, 6)
  // mooring bollards
  r(dark, 12, -8, 4, 5)
  r(dark, 24, -8, 4, 5)
  r(0x8a8a92, 12, -9, 4, 2)
  r(0x8a8a92, 24, -9, 4, 2)
  // stacked crates on deck
  r(0xb8925a, -6, -8, 5, 4)
  r(0x8a6a4a, 0, -7, 4, 3)
  r(0xb8925a, -5, -12, 4, 4)
  // waterline shimmer at the posts
  r(0x6ac8e8, -30, 11, 24, 1, .5)
  r(0x6ac8e8, 6, 12, 26, 1, .4)
}

function dawnlighter(r: Ink) {
  // tall copper signal lamp: tapered mast, rain-catchment funnel, caged lamp head, ignition case at the base
  // mast: tapered column
  r(dark, -2, -34, 6, 34)
  r(0x8a6a3a, -1, -33, 4, 32)
  r(0xb8925a, 0, -33, 1, 32)
  // cross braces
  r(0x6a4a2a, -5, -12, 12, 1)
  r(0x6a4a2a, -4, -22, 10, 1)
  // rain-catchment funnel below the head
  r(dark, -7, -30, 16, 4)
  r(0x8a6a3a, -6, -29, 14, 2)
  r(0x54402a, -5, -29, 12, 1)
  // lamp head: caged copper lantern with warm core
  r(dark, -5, -44, 12, 12)
  r(0x8a6a3a, -4, -43, 10, 10)
  r(0xffd898, -2, -41, 6, 6)
  r(0xfff2cc, -1, -40, 3, 3)
  // cage bars over the glow
  for (const bx of [-4, -1, 2]) r(0x54402a, bx, -43, 1, 10)
  r(0x54402a, -4, -38, 10, 1)
  // head cap
  r(dark, -6, -46, 14, 3)
  r(0x8a6a3a, -5, -45, 12, 1)
  // ignition case at the base
  r(dark, -8, -6, 10, 6)
  r(0x5a5148, -7, -5, 8, 4)
  r(0xffd898, -5, -4, 2, 1)
  // scattered tools and an oil jar
  r(0x6a4a2a, 8, -2, 3, 3)
  r(0x8a8a92, 4, 0, 4, 1)
}

function lamptender(r: Ink) {
  // narrow watcher cot: tall thin shelter, tiny window with warm light, door stone, coffee tin, stacked oil jars, driftwood bench
  // tall narrow shelter, slightly leaning
  r(dark, -10, -20, 14, 20)
  r(0x6e5a44, -9, -19, 12, 18)
  // plank shading
  for (const py of [-16, -11, -6]) r(0x54402a, -9, py, 12, 1)
  // sloped roof
  r(dark, -12, -24, 18, 4)
  r(0x4a3a2e, -11, -23, 16, 2)
  // tiny warm window
  r(dark, -6, -14, 4, 4)
  r(0xffc888, -5, -13, 2, 2)
  // door
  r(dark, -6, -8, 6, 8)
  r(0x4a3a2e, -5, -7, 4, 6)
  // door stone with the coffee tin
  r(0x6e6257, -7, 0, 8, 2)
  r(0x8a8a92, -4, -1, 3, 2)
  // stacked oil jars beside the cot
  r(0x6a4a2a, 8, -4, 4, 4)
  r(0x8a6a3a, 8, -6, 4, 2)
  r(0x54402a, 9, -4, 2, 1)
  // driftwood bench
  r(0x8a744f, 6, 2, 12, 2)
  r(0x54402a, 7, 4, 2, 2)
  r(0x54402a, 15, 4, 2, 2)
  // folded rain tarp by the door
  r(0x544b60, -14, -2, 6, 3)
  r(0x85717c, -14, -2, 6, 1)
}

function longboat(r: Ink) {
  // the fleet's longboat hull-up on the basin slope: overturned hull curved like a shell, sixteen oars scattered in a line trailing west, stroke oar pinning the last entry, small bow locker exposed
  // overturned hull: dome shape, darker keel line on top
  r(dark, -16, -14, 32, 13)
  r(0x7a6248, -15, -13, 30, 11)
  r(0x8a7258, -13, -13, 26, 3)
  r(0x6a5a44, -15, -6, 30, 4)
  // keel line
  r(dark, -15, -14, 30, 2)
  r(0x3a2e22, -13, -13, 26, 1)
  // hull ribs exposed at the edges
  for (const rx of [-12, -7, -2, 3, 8]) r(0x4a3a2c, rx, -10, 1, 8)
  // scattered oars trailing west: thin slanted lines
  for (const [ox, oy] of [[-18, -4], [-22, -1], [-17, 1]] as const) {
    r(dark, ox, oy, 7, 1)
    r(0x8a6a4a, ox + 1, oy, 5, 1)
  }
  // stroke oar pinning the entry, near the hull
  r(dark, 10, -6, 8, 1)
  r(0x8a6a4a, 11, -6, 6, 1)
  r(0xc8c8b8, 12, -7, 2, 2)
  // bow locker exposed at the east end
  r(dark, 12, -10, 6, 5)
  r(0x6a4a2a, 13, -9, 4, 3)
  r(0xb87a4a, 13, -9, 4, 1)
}

function fleetanchorage(r: Ink) {
  // the fleet's night anchorage: a long timbered wharf-frame standing in the dry basin with mooring bollards, hanging rest-lanterns, the berth-master's chalked board, small stores locker
  // wharf frame: long horizontal timber deck on posts
  r(dark, -24, -14, 48, 4)
  r(0x6a4a2a, -23, -13, 46, 2)
  for (const px of [-20, -8, 4, 16]) r(0x54402a, px, -10, 2, 9)
  // mooring bollards along the frame
  for (const bx of [-16, 0, 12]) {
    r(dark, bx, -18, 3, 5)
    r(0x6a4a2a, bx + 1, -17, 1, 3)
  }
  // hanging rest-lanterns, warm
  for (const lx of [-12, 8]) {
    r(0x8a8276, lx, -12, 1, 2)
    r(0xf4c87a, lx - 1, -10, 3, 3)
    r(0xfae8b8, lx, -9, 1, 1)
  }
  // berth-master's board
  r(0x54402a, 18, -18, 2, 8)
  r(dark, 14, -20, 10, 6)
  r(0x3a4a4a, 15, -19, 8, 4)
  r(0xd8e8e8, 16, -18, 5, 1)
  // stores locker below the frame
  r(dark, -4, -8, 8, 7)
  r(0x6a4a2a, -3, -7, 6, 5)
  r(0x4a3a2c, -3, -5, 6, 1)
}

function fogwhistle(r: Ink) {
  // the fleet's fog-signal tender: small hull dominated by the great bronze whistle — a vertical pipe cluster with flared horn mouthpieces, valve chest at the base, keeper's tuning lectern
  // small hull
  r(dark, -16, -10, 32, 11)
  r(0x6a5a44, -15, -9, 30, 9)
  r(0xd8e8e8, -15, -1, 30, 1)
  // whistle pipe cluster: three vertical bronze pipes of different heights
  for (const [px, ph] of [[-6, -26], [-1, -31], [4, -23]] as const) {
    r(dark, px, ph, 4, -9 - ph)
    r(0x9a7a3a, px + 1, ph + 1, 2, -10 - ph)
    // flared horn mouthpiece
    r(dark, px - 1, ph - 2, 6, 3)
    r(0xb88a4a, px, ph - 1, 4, 1)
  }
  // valve chest at the base
  r(dark, -4, -13, 9, 5)
  r(0x6a4a2a, -3, -12, 7, 3)
  r(0xb87a4a, -3, -12, 7, 1)
  // tuning lectern
  r(0x54402a, 8, -12, 2, 6)
  r(0x6a4a2a, 6, -13, 6, 2)
}

function saltwrightbarge(r: Ink) {
  // the fleet's salt-harvest barge: working hull with shallow evaporation pans racked across the deck, two lens condensers on posts, reagent hopper chests, dry-locker at the stern
  // working hull: lower and broader than the traders
  r(dark, -24, -12, 48, 13)
  r(0x6a5a44, -23, -11, 46, 11)
  for (const py of [-7, -3]) r(0x4a3a2c, -23, py, 46, 1)
  r(0xd8e8e8, -23, -1, 46, 1)
  // evaporation pans: shallow light trays racked in two rows
  for (const px of [-18, -8, 2, 12]) {
    r(dark, px, -16, 8, 3)
    r(0xb8d8d8, px + 1, -15, 6, 1)
    r(0xe8f4f4, px + 1, -15, 2, 1)
  }
  // lens condensers on posts
  for (const cx of [-12, 8]) {
    r(0x54402a, cx, -24, 2, 8)
    r(dark, cx - 3, -28, 8, 5)
    r(0x8ad8e8, cx - 2, -27, 6, 3)
    r(0xd8f4f4, cx - 1, -26, 2, 1)
  }
  // reagent hopper chests amidships
  r(dark, -2, -14, 6, 5)
  r(0x6a4a2a, -1, -13, 4, 3)
  r(0xb87a4a, -1, -13, 4, 1)
  // dry-locker at the stern
  r(dark, 16, -18, 8, 7)
  r(0x5a4a38, 17, -17, 6, 5)
  r(0x4a3a2c, 19, -17, 2, 3)
}

function commodorebarge(r: Ink) {
  // flagship of the mirrorland fleet: tall deep hull with a high stern castle, wheel post with the last chart nailed up, commodore's pennant rag, heavier salt crust than the other hulls
  // deep hull: taller and broader than the trader barge
  r(dark, -26, -16, 52, 17)
  r(0x6a5a44, -25, -15, 50, 15)
  r(0x7a6a50, -25, -15, 50, 3)
  for (const py of [-11, -7, -3]) r(0x4a3a2c, -25, py, 50, 1)
  // salt crust waterline, heavier
  r(0xd8e8e8, -25, -1, 50, 2)
  for (const sx of [-20, -8, 5, 17, 23]) r(0xe8f2f2, sx, 1, 2, 1)
  // stern castle: raised aft structure
  r(dark, 12, -26, 13, 11)
  r(0x6a5a44, 13, -25, 11, 9)
  r(0x7a6a50, 13, -25, 11, 2)
  r(0x4a3a2c, 13, -21, 11, 1)
  // castle windows
  for (const wx of [15, 19]) r(0x8ad8e8, wx, -23, 2, 2)
  // wheel post with the last chart
  r(0x54402a, -6, -24, 2, 9)
  r(0xc8c8b8, -8, -25, 6, 4)
  r(0x8a8276, -7, -24, 4, 2)
  // commodore's pennant rag on the mast stub
  r(0x6a4a2a, 2, -32, 2, 16)
  r(0x85717c, 4, -31, 6, 2)
  r(0x544b60, 8, -29, 2, 1)
}

function mirrorbell(r: Ink) {
  // the fleet's convoy bell: greened bronze bell in a wooden a-frame on the bell barge deck, clapper chain rigged like a halyard, copper-shod cache chest at the frame's foot, bellkeeper's small lectern
  // barge deck strip
  r(0x5a4a38, -20, -2, 40, 3)
  r(0x4a3a2c, -20, -1, 40, 1)
  // a-frame legs
  r(dark, -9, -18, 3, 17)
  r(dark, 6, -18, 3, 17)
  r(0x6a4a2a, -8, -17, 2, 15)
  r(0x6a4a2a, 7, -17, 2, 15)
  // crossbeam
  r(dark, -11, -20, 22, 3)
  r(0x6a4a2a, -10, -19, 20, 1)
  // the bell: greened bronze, flared
  r(dark, -5, -17, 10, 12)
  r(0x5a8a6a, -4, -16, 8, 10)
  r(0x6a9a7a, -4, -16, 3, 9)
  // bell flare lip
  r(dark, -6, -7, 12, 2)
  r(0x5a8a6a, -5, -6, 10, 1)
  // clapper chain hanging below
  r(0x8a8276, 0, -5, 1, 4)
  r(0x6e6257, -1, -1, 3, 2)
  // copper-shod cache chest at the frame's foot
  r(dark, 10, -6, 9, 6)
  r(0x6a4a2a, 11, -5, 7, 4)
  r(0xb87a4a, 11, -5, 7, 1)
  r(0xb87a4a, 14, -5, 1, 4)
  // bellkeeper's lectern
  r(0x54402a, -18, -8, 2, 7)
  r(0x6a4a2a, -20, -9, 6, 2)
}

function burnedwaystation(r: Ink) {
  // burned ruin of waystation three: collapsed charred roof beams leaning against the standing door frame, ash drifts, scorched tally plate still nailed up, fireproof floor vault ringed in stone, scattered burnt plank ends
  // ash drift ground
  r(0x3a3430, -14, -2, 28, 3)
  r(0x4a4440, -10, -3, 20, 1)
  // standing door frame: the only upright structure left
  r(dark, -5, -16, 10, 16)
  r(0x2a2420, -4, -15, 8, 15)
  // empty doorway dark inside
  r(0x121010, -2, -11, 4, 11)
  // scorched tally plate nailed beside the door
  r(0x8a8276, 5, -12, 4, 3)
  r(0xc8c8b8, 5, -12, 4, 1)
  // collapsed charred beams leaning against the frame
  r(0x1a1614, -14, -14, 3, 14)
  r(0x1a1614, 9, -12, 3, 12)
  r(0x2a2420, -15, -15, 3, 2)
  r(0x2a2420, 9, -13, 3, 2)
  // fallen beam across the ground
  r(0x1a1614, -12, -1, 22, 2)
  // fireproof floor vault: stone ring with dark lid
  r(0x6e6257, 8, -2, 9, 3)
  r(dark, 10, -1, 5, 1)
  // burnt plank ends scattered
  for (const px of [-17, 14, 18]) r(0x2a2420, px, 0, 3, 1)
  // ash-smothered ember tint
  r(0x5a3a2a, -8, -1, 3, 1)
}

function brinebarge(r: Ink) {
  // basin trader's barge beached upright in the desert: broad flat-bottomed hull with salt-crusted planking, helm post with fused manifest, broken mast, salt crystal crust along the waterline
  // hull: broad flat-bottomed barge silhouette
  r(dark, -22, -12, 44, 13)
  r(0x5a4a38, -21, -11, 42, 11)
  // planking lines
  for (const py of [-8, -5, -2]) r(0x4a3a2c, -21, py, 42, 1)
  // salt crust along the waterline: pale crystal band
  r(0xd8e8e8, -21, -1, 42, 1)
  for (const sx of [-18, -9, 2, 12, 19]) r(0xe8f2f2, sx, 0, 2, 1)
  // bow curve hint
  r(0x4a3a2c, 19, -11, 2, 10)
  // broken mast
  r(0x6a4a2a, -2, -30, 2, 19)
  r(0x54402a, -2, -30, 2, 4)
  r(dark, -7, -25, 12, 2)
  // helm post with fused manifest plate
  r(0x54402a, 10, -18, 2, 7)
  r(0xc8c8b8, 8, -19, 6, 4)
  r(0x8a8276, 9, -18, 4, 2)
  // scattered barrels
  r(0x6a4a2a, -16, -6, 5, 5)
  r(0x54402a, -16, -6, 5, 1)
}

function mirrormere(r: Ink) {
  // the last water of the inland sea: shallow still pool ringed with salt crust, keeper's lectern with lens card, the starlight lens housing at the pool's heart, star reflections in the water
  // salt crust ring: pale crystalline shore
  r(0xd8e8e8, -18, -2, 36, 3)
  r(0xe8f2f2, -16, -3, 32, 1)
  // the pool: dark still water
  r(0x14232e, -15, -4, 30, 6)
  r(0x1e3038, -13, -3, 26, 4)
  // star reflections: tiny bright points in the water
  for (const [sx, sy] of [[-9, -2], [-3, 0], [4, -2], [9, 0], [0, -3]] as const) r(0xe8f2ff, sx, sy, 1, 1)
  // lens housing at the pool's heart: small copper-rimmed lens on a post
  r(0x54402a, -1, -5, 2, 3)
  r(dark, -3, -7, 6, 3)
  r(0xb87a4a, -2, -6, 4, 2)
  r(0xaee8e8, -1, -6, 2, 1)
  // keeper's lectern with lens card
  r(0x54402a, -22, -8, 2, 8)
  r(0x6a4a2a, -24, -9, 6, 2)
  r(0xc8c8b8, -23, -9, 4, 1)
  // salt crystal clusters on the shore
  for (const cx of [-14, 11, 15]) {
    r(0xe8f2f2, cx, -4, 1, 2)
    r(0xd8e8e8, cx + 1, -3, 1, 1)
  }
}

function glassmirage(r: Ink) {
  // heat-glassed crater pool: wide shallow crater ring of fused green-black glass sheets reflecting the sky, scorched survey stake with copper tube, scattered vitrified shards
  // crater rim: dark raised ring segments with pale fused edges
  r(0x3a3430, -20, -5, 12, 6)
  r(0x3a3430, 8, -5, 12, 6)
  r(0x3a3430, -10, -6, 20, 2)
  r(0x6a5a48, -18, -5, 8, 1)
  r(0x6a5a48, 10, -5, 8, 1)
  r(0x6a5a48, -8, -6, 16, 1)
  // the glass sheet: green-black mirror pool with pale sky reflections
  r(0x1e3030, -14, -4, 28, 6)
  r(0x2a4442, -12, -3, 24, 4)
  // sky held in the glass: pale reflected strokes
  r(0x9ad8d8, -9, -3, 5, 1)
  r(0xaee8e8, -1, -2, 7, 1)
  r(0x9ad8d8, 8, -3, 4, 1)
  r(0x8ac8c8, -5, 0, 6, 1)
  r(0x9ad8d8, 4, 0, 4, 1)
  // vitrified shards around the rim
  for (const [sx, sy] of [[-19, 1], [-15, 2], [16, 1], [19, 2], [-7, 2]] as const) r(0x3a5652, sx, sy, 2, 1)
  // scorched survey stake with copper tube at its foot
  r(0x54402a, -24, -16, 2, 16)
  r(0x3a2a1a, -25, -17, 4, 2)
  r(0x6a4a2a, -24, -16, 1, 16)
  r(dark, -27, -2, 6, 4)
  r(0xb87a4a, -26, -1, 4, 2)
  // heat-shimmer lines above the glass
  for (const hx of [-8, 0, 7]) r(0x8ac8c8, hx, -6, 3, 1)
}

function waystationnine(r: Ink) {
  // last standing waystation: low dugout with tight sod-and-plank roof, stone door frame with clockwork locker beside it, numbered post 'IX', hitching rail, drift sand
  // dugout mound with sod roof
  r(dark, -18, -14, 36, 15)
  r(0x5a4a38, -17, -13, 34, 13)
  // sod roof: layered earth and grass
  r(0x4a3a2e, -18, -15, 36, 3)
  r(0x6a7a4a, -16, -16, 32, 2)
  r(0x7a8a52, -16, -16, 32, 1)
  // plank facing
  for (const px of [-14, -8, -2, 4, 10]) r(0x4a3a28, px, -10, 1, 9)
  // stone door frame
  r(dark, -4, -9, 8, 10)
  r(0x6e6257, -3, -8, 6, 9)
  r(0x2a2420, -2, -7, 4, 8)
  // clockwork locker beside the door: small brass-faced box with keyhole
  r(dark, 6, -7, 7, 8)
  r(0x8a8276, 7, -6, 5, 6)
  r(0xc8a868, 8, -5, 3, 3)
  r(0x3a3430, 9, -4, 1, 1)
  // numbered post IX
  r(0x6a4a2a, -24, -14, 2, 14)
  r(0x8a6a3a, -26, -15, 6, 4)
  r(0x2a2420, -25, -14, 1, 2)
  r(0x2a2420, -23, -14, 1, 2)
  r(0x2a2420, -24, -13, 1, 1)
  // hitching rail
  for (const hx of [16, 22]) r(0x54402a, hx, -6, 2, 6)
  r(0x6a4a2a, 15, -6, 10, 1)
  // drift sand against the wall
  r(0xc8b088, -18, -1, 10, 2)
  r(0xd8c098, 14, 0, 8, 1)
}

function pilgrimcache(r: Ink) {
  // walking-years waymark: simple standing stone with a hollow stone boot at its foot, walking staff leaned against it, small cairn ring, wind-worn banner rag
  // plain standing stone, narrow and tall, slightly tapered
  r(dark, -4, -26, 9, 26)
  r(0x8a8276, -3, -25, 7, 24)
  r(0xa89e8e, -3, -25, 2, 24)
  // weathering lines
  r(0x6e6257, -3, -18, 7, 1)
  r(0x6e6257, -3, -9, 7, 1)
  // cap
  r(dark, -5, -28, 11, 2)
  // the stone boot at the foot: a boot-shaped hollow stone
  r(dark, 4, -4, 9, 5)
  r(0x8a8276, 5, -3, 7, 3)
  r(0x3a3430, 8, -3, 3, 2)
  // walking staff leaned against the stone
  r(0x6a4a2a, -8, -22, 1, 22)
  r(0x8a744f, -9, -23, 3, 2)
  // small cairn ring stones
  for (const [cx, cy] of [[-14, 0], [-11, 1], [14, 1], [17, 0]] as const) r(0x6e6257, cx, cy, 2, 1)
  // wind-worn banner rag tied to the staff
  r(0x85717c, -8, -21, 4, 2)
  r(0x544b60, -6, -19, 2, 1)
}

function pilgrimrest(r: Ink) {
  // shaded night scrape: shallow dugout ringed with flat stones, bedroll of woven grass, water gourd, walking sandals pair, small fire ring long cold
  // scrape: shallow dark hollow ringed with flat stones
  r(0x4a3a2e, -12, -4, 24, 5)
  for (const [sx, sy] of [[-13, -5], [-6, -6], [2, -6], [9, -5], [13, -4]] as const) {
    r(0x6e6257, sx, sy, 4, 2)
    r(0x857a6e, sx, sy, 4, 1)
  }
  // woven grass bedroll
  r(0x8a744f, -8, -3, 10, 3)
  r(0xa88a62, -8, -3, 10, 1)
  for (const wx of [-7, -4, -1]) r(0x6e5a44, wx, -3, 1, 3)
  // water gourd
  r(0x6a4a2a, 6, -3, 4, 4)
  r(0x8a6a3a, 7, -4, 2, 1)
  // walking sandals pair
  r(0x54402a, -14, 1, 3, 2)
  r(0x54402a, -10, 1, 3, 2)
  // cold fire ring
  r(0x6e6257, 12, 0, 6, 2)
  r(0x3a3430, 14, 0, 2, 1)
  // sand letters scratched nearby: small pale strokes
  for (const lx of [-2, 0, 2, 5]) r(0xc8b898, lx, 2, 1, 1)
}

function emberward(r: Ink) {
  // banked-fire waystone: broad squat fused pillar with toll shelf and bolted plate, brazier remains, insurance tags nailed to a post, drift sand
  // broad squat stone
  r(dark, -8, -24, 16, 24)
  r(0x8a5a48, -7, -23, 14, 22)
  r(0xa86a52, -7, -23, 14, 4)
  // ember-colored strata
  r(0xff8a4a, -7, -16, 14, 1)
  r(0xe86a3a, -7, -9, 14, 1)
  // cap
  r(dark, -9, -27, 18, 3)
  r(0x6e6257, -8, -26, 16, 2)
  // toll shelf jutting at waist height with the bolted plate
  r(0x54402a, 8, -12, 6, 2)
  r(dark, 6, -16, 6, 6)
  r(0x8a6a3a, 7, -15, 4, 4)
  for (const [bx, by] of [[7, -15], [10, -15], [7, -12], [10, -12]] as const) r(0x3a3430, bx, by, 1, 1)
  // brazier remains beside the stone
  r(dark, -16, -4, 8, 4)
  r(0x46403a, -15, -3, 6, 2)
  r(0xff8a4a, -13, -3, 2, 1)
  // insurance tags nailed to a leaning post
  r(0x54402a, 16, -14, 2, 14)
  for (const [tx, ty] of [[14, -13], [18, -11], [14, -9], [18, -7]] as const) {
    r(0xc8b898, tx, ty, 3, 2)
    r(0x3a3430, tx, ty, 1, 1)
  }
  // drift sand
  r(0xc8a878, -12, 0, 10, 2)
  r(0xa88a62, 8, 1, 12, 1)
}

function wardkeepershollow(r: Ink) {
  // dugout hollow: half-buried shelter with sod roof, low door, smoke hole, bed stone, ledger desk nook, hanging dried rations
  // sod-roof mound
  r(dark, -14, -14, 28, 8)
  r(0x6e5a44, -13, -13, 26, 6)
  r(0x8a744f, -13, -13, 26, 2)
  // grass tufts on the sod
  for (const gx of [-9, -2, 5]) r(0x6a7a4a, gx, -14, 2, 1)
  // hollow face below the mound
  r(0x4a3a2e, -12, -7, 24, 7)
  // low door
  r(dark, -5, -6, 6, 6)
  r(0x2e2a26, -4, -5, 4, 5)
  // smoke hole with faint wisp
  r(0x3a3430, 6, -13, 3, 2)
  r(0x6e6257, 7, -15, 1, 2)
  // ledger desk nook beside the door
  r(0x6a4a2a, 8, -4, 8, 3)
  r(0xc8b898, 9, -5, 5, 2)
  // hanging dried rations inside the hollow edge
  for (const hx of [-10, -8]) {
    r(0x54402a, hx, -7, 1, 2)
    r(0xb8925a, hx - 1, -5, 3, 2)
  }
  // bed stone in front
  r(0x6e6257, -12, 0, 8, 2)
  // scattered tally pebbles
  for (const px of [0, 3, 6]) r(0x857a6e, px, 2, 1, 1)
}

function stormcount(r: Ink) {
  // sandblasted glass tally pillar: tall tapering fused-glass column with tally bands, leaning slightly, tally stone at foot, drift sand
  // pillar: tapered glass column
  r(dark, -4, -34, 9, 34)
  r(0x8a6a52, -3, -33, 7, 32)
  r(0xc8a878, -3, -33, 2, 32)
  // glassy highlight stripe
  r(0xe8c8a8, 0, -33, 1, 32)
  // tally bands etched around the pillar
  for (const by of [-28, -22, -16, -10, -4]) {
    r(0x54402a, -3, by, 7, 1)
    for (const tx of [-2, 0, 2]) r(0xe8a86a, tx, by - 1, 1, 1)
  }
  // cap stone
  r(dark, -5, -36, 11, 3)
  r(0x6e6257, -4, -35, 9, 1)
  // tally stone at the foot
  r(dark, -10, -4, 8, 5)
  r(0x6e6257, -9, -3, 6, 3)
  for (const tx of [-8, -6, -4]) r(0x3a3430, tx, -2, 1, 1)
  // drift sand piled against the base
  r(0xc8a878, 4, -1, 10, 2)
  r(0xa88a62, 6, -2, 6, 1)
  r(0xc8a878, -14, 0, 8, 2)
  // a dead marker post nearby
  r(0x54402a, 12, -8, 2, 9)
  r(0x6a4a2a, 10, -8, 6, 2)
}

function countersrest(r: Ink) {
  // low stone windbreak: curved wall course, bedroll in the lee, ration tin, tally sticks, small cairn
  // curved windbreak wall: two staggered courses
  r(dark, -18, -10, 24, 6)
  r(0x6e6257, -17, -9, 22, 4)
  r(0x857a6e, -17, -9, 22, 1)
  // stone joints
  for (const jx of [-12, -6, 0]) r(0x4a443c, jx, -9, 1, 4)
  r(dark, -12, -13, 16, 3)
  r(0x6e6257, -11, -12, 14, 2)
  // bedroll in the lee
  r(0x544b60, -8, -2, 10, 3)
  r(0x85717c, -8, -2, 10, 1)
  // ration tin
  r(0x8a8a92, 4, -2, 4, 3)
  r(dark, 4, -2, 4, 1)
  // tally sticks leaning on the wall
  for (const [sx, st] of [[10, 0], [12, 1], [14, 0]] as const) r(0x8a744f, sx, -8 + st, 1, 7)
  // small cairn
  r(0x6e6257, -22, -3, 5, 3)
  r(0x857a6e, -21, -5, 3, 2)
}

function wardsmith(r: Ink) {
  // forge site: central anvil on a stone plinth, brick forge with banked coals, quench trough, hanging tongs, ore sacks
  // stone plinth
  r(dark, -8, -6, 16, 8)
  r(0x6e6257, -7, -5, 14, 6)
  // the anvil: dark glass-steel mass with horn
  r(dark, -7, -14, 12, 8)
  r(0x3a4048, -6, -13, 10, 6)
  r(0x5a6470, -6, -13, 10, 2)
  // horn tapering right
  r(0x3a4048, 4, -12, 5, 3)
  r(0x5a6470, 4, -12, 4, 1)
  // forge glow reflection on the anvil face
  r(0xff8a4a, -5, -9, 4, 1)
  // brick forge behind with banked orange coals
  r(dark, -20, -20, 12, 14)
  r(0x8a5a48, -19, -19, 10, 12)
  r(0x6a3a2e, -19, -13, 10, 1)
  r(dark, -17, -10, 6, 4)
  r(0xff8a4a, -16, -9, 4, 2)
  r(0xffd898, -15, -8, 2, 1)
  // quench trough with steam-cooled water
  r(dark, 8, -4, 12, 5)
  r(0x54402a, 9, -3, 10, 3)
  r(0x3a5c6e, 10, -3, 8, 1)
  // hanging tongs and hammer on a post
  r(0x6a4a2a, 16, -16, 2, 12)
  r(0x8a8a92, 14, -14, 1, 6)
  r(0x8a8a92, 19, -13, 1, 5)
  r(dark, 13, -8, 3, 2)
  // ore sacks
  r(0x6e5a44, -26, -2, 7, 4)
  r(0x54402a, -26, -2, 7, 1)
  r(0x6e5a44, -24, -6, 6, 4)
}

function smithslean(r: Ink) {
  // driftwood lean-to: sloped plank roof on two posts, bunk with folded blanket, nail tin, charcoal tally wall, small cold fire ring
  // sloped roof
  r(dark, -16, -16, 26, 4)
  r(0x6e5a44, -15, -15, 24, 2)
  r(0x54402a, -15, -15, 24, 1)
  // posts
  r(0x54402a, -13, -12, 2, 12)
  r(0x54402a, 6, -12, 2, 12)
  // back wall with charcoal tally marks
  r(0x4a3a2e, -13, -12, 21, 7)
  for (const tx of [-9, -5, -1, 3]) r(0x8a8a92, tx, -10, 1, 3)
  // bunk with folded blanket
  r(0x6a4a2a, -12, -4, 12, 3)
  r(0x544b60, -12, -5, 8, 2)
  r(0x85717c, -12, -5, 8, 1)
  // nail tin behind the door post
  r(0x8a8a92, 9, -2, 4, 3)
  r(dark, 9, -2, 4, 1)
  // cold fire ring out front
  r(0x6e6257, -2, 2, 8, 2)
  r(0x3a3430, 0, 2, 4, 1)
  // hanging lantern unlit
  r(0x6a4a2a, 12, -12, 1, 4)
  r(dark, 10, -9, 5, 5)
  r(0x85717c, 11, -8, 3, 3)
}

function glasswright(r: Ink) {
  // brick-mouthed glass furnace: beehive brick kiln with glowing mouth, chimney, blowpipe rack, cullet pile, annealing arch
  // beehive kiln body
  r(dark, -16, -22, 30, 22)
  r(0x8a5a48, -15, -21, 28, 20)
  r(0xa86a52, -15, -21, 28, 5)
  // brick courses
  for (const by of [-15, -9, -3]) r(0x6a3a2e, -15, by, 28, 1)
  // furnace mouth: arched opening with deep orange glow
  r(dark, -6, -12, 12, 12)
  r(0x3a1e14, -5, -11, 10, 11)
  r(0xff9a58, -3, -6, 6, 5)
  r(0xffd898, -2, -4, 4, 2)
  r(0xe86a3a, -4, -8, 8, 2)
  // chimney stack
  r(dark, 4, -34, 8, 14)
  r(0x8a5a48, 5, -33, 6, 12)
  r(0x6a3a2e, 5, -27, 6, 1)
  r(0x54402a, 4, -35, 8, 2)
  // blowpipe rack leaning at the side: long thin pipes
  for (const [px, tilt] of [[-22, 0], [-20, 1], [-18, 0]] as const) {
    r(0x8a8a92, px, -18 + tilt, 1, 16)
  }
  r(0x6a4a2a, -23, -3, 7, 2)
  // cullet pile: glittering broken glass heap
  r(0x3a5c6e, 16, -2, 8, 3)
  r(0xa8e8f2, 17, -3, 3, 2)
  r(0xe8f8ff, 21, -1, 2, 1)
  // annealing arch: small side arch where the cache cools
  r(dark, 14, -10, 10, 9)
  r(0x8a5a48, 15, -9, 8, 8)
  r(0x3a1e14, 17, -7, 4, 5)
  r(0xff9a58, 18, -4, 2, 2)
}

function prismshelf(r: Ink) {
  // aurora-tuning shrine: angled shelf of prism glass on a stone stand, tuning weights, cloth-draped cases
  // stone stand: stepped pedestal
  r(dark, -14, -8, 28, 10)
  r(0x5a5148, -13, -7, 26, 8)
  r(0x6e6257, -13, -7, 26, 2)
  r(dark, -10, -12, 20, 5)
  r(0x5a5148, -9, -11, 18, 4)
  // the prism shelf itself: angled glass panels catching sky-fire, held in iron frames
  for (let i = 0; i < 3; i++) {
    const px = -12 + i * 9
    // iron frame
    r(dark, px - 1, -26, 8, 15)
    // glass pane: pale aurora cyan with faceted shading
    r(0x3a5c6e, px, -25, 6, 13)
    r(0xa8e8f2, px, -25, 6, 4)
    r(0x6ac8e8, px + 1, -20, 4, 3)
    r(0xe8f8ff, px + 1, -24, 2, 2)
    // frame strut down to the shelf
    r(0x46403a, px + 2, -12, 2, 5)
  }
  // tuning weights hanging off the shelf edge
  r(0x46403a, 14, -10, 1, 5)
  r(0x8a8a92, 13, -5, 3, 4)
  r(0x46403a, 17, -10, 1, 7)
  r(0x8a8a92, 16, -3, 3, 4)
  // cloth-draped prism cases either side
  r(dark, -26, -4, 10, 7)
  r(0x85717c, -25, -5, 8, 6)
  r(0x544b60, -25, -5, 8, 1)
  r(dark, 20, -2, 9, 6)
  r(0x85717c, 21, -3, 7, 5)
  // scattered tuning tools
  r(0x8a8a92, -6, 2, 4, 1)
  r(0x8a8a92, 0, 3, 3, 1)
}

function tunersrest(r: Ink) {
  // small watch camp: low tent, fire pit with kettle, drying line with prism cloth, supply chest
  // low a-frame tent
  r(dark, -22, -16, 20, 14)
  r(0x6e5a44, -21, -15, 18, 12)
  // tent slope shading
  r(0x8a744f, -21, -15, 18, 4)
  r(0x4a3a2e, -21, -8, 18, 1)
  // tent flap
  r(dark, -15, -8, 6, 6)
  r(0x2e2a26, -14, -7, 4, 4)
  // fire pit with stones and a kettle
  r(dark, 2, -2, 10, 4)
  r(0x6e6257, 3, -1, 8, 2)
  r(0xe8a86a, 5, -1, 4, 1)
  // kettle on a stick
  r(0x46403a, 7, -8, 1, 7)
  r(dark, 5, -8, 5, 4)
  r(0x8a8a92, 6, -7, 3, 2)
  // drying line with prism cloths: pale glass-colored cloth squares
  r(0x46403a, -4, -14, 22, 1)
  for (const [cx, cc] of [[0, 0xa8e8f2], [5, 0x85717c], [10, 0xa8e8f2]] as const) {
    r(cc, cx, -13, 4, 5)
    r(dark, cx, -13, 4, 1)
  }
  // supply chest
  r(0xb8925a, 16, 0, 6, 4)
  r(0x6a4a2a, 17, 0, 4, 1)
  r(0x8a8a92, 18, 1, 2, 1)
  // folded bedroll by the tent
  r(0x544b60, -28, -2, 8, 3)
  r(0x85717c, -28, -2, 8, 1)
}

function mourninglight(r: Ink) {
  // small true beacon: neat stone column with a glassed lamp, memorial stones in a row, tended garden rows
  // stone column: whitewashed, well-kept
  r(dark, -4, -24, 10, 26)
  r(0xc8c8d0, -3, -23, 8, 24)
  r(0xe8e8f0, -3, -23, 3, 24)
  // stone banding
  for (let i = 0; i < 3; i++) r(0x8a8a92, -3, -16 + i * 7, 8, 1)
  // glassed lamp room: small, true blue-white light
  r(dark, -5, -32, 12, 9)
  r(0x3a5c6e, -4, -31, 10, 7)
  r(0x9ad8e8, -2, -30, 6, 5)
  r(0xe8f8ff, 0, -29, 2, 3)
  // neat cap roof
  r(dark, -6, -35, 14, 4)
  r(0x5a5148, -5, -34, 12, 2)
  // memorial stones in a small row west of the column, each with a name notch
  for (let i = 0; i < 4; i++) {
    r(dark, -26 + i * 6, -6, 4, 8)
    r(0x8a8a92, -25 + i * 6, -5, 2, 6)
    r(0x2e2a26, -25 + i * 6, -3, 2, 1)
  }
  // tended garden rows: small green seedlings in neat lines
  for (let i = 0; i < 3; i++) {
    r(0x4a6a3a, 10, -2 + i * 3, 14, 1)
    for (let j = 0; j < 4; j++) r(0x7ae8a8, 11 + j * 4, -3 + i * 3, 1, 2)
  }
  // the reading bench facing the stones
  r(0x6e4f33, -24, 4, 12, 2)
  r(0x4a3520, -23, 6, 2, 2)
  r(0x4a3520, -15, 6, 2, 2)
}

function wrecklight(r: Ink) {
  // false beacon tower: leaning timber tower with a caged lamp room, wreck-salvage scattered below
  // tower legs: splayed timbers leaning slightly seaward
  r(dark, -8, -22, 4, 24)
  r(0x4a3520, -7, -21, 2, 22)
  r(dark, 4, -22, 4, 24)
  r(0x4a3520, 5, -21, 2, 22)
  // cross bracing
  r(0x4a3520, -7, -14, 14, 1)
  r(0x4a3520, -7, -7, 14, 1)
  r(0x6e4f33, -6, -13, 12, 1)
  // platform
  r(dark, -10, -26, 22, 5)
  r(0x6e4f33, -9, -25, 20, 3)
  // caged lamp room: iron cage bars around a false-bright lamp
  r(dark, -6, -38, 14, 13)
  r(0x3a3430, -5, -37, 12, 11)
  // lamp glow: sickly false amber
  r(0xe88a6a, -2, -34, 6, 5)
  r(0xffd88a, -1, -33, 4, 3)
  r(0xfff2c8, 0, -32, 2, 1)
  // cage bars
  for (let i = 0; i < 4; i++) r(dark, -5 + i * 4, -37, 1, 11)
  r(dark, -5, -32, 12, 1)
  // lamp room roof: tilted, weathered
  r(dark, -8, -42, 17, 5)
  r(0x4a3a2e, -7, -41, 15, 3)
  // hauled wreck-salvage heaped at the tower foot: plates, a rib of hull, crates
  r(dark, -20, -2, 12, 4)
  r(0x5a5148, -19, -3, 10, 3)
  r(0x8a8a92, -18, -3, 8, 1)
  // curved hull rib
  r(dark, 12, -8, 3, 10)
  r(0x6e4f33, 13, -7, 1, 8)
  r(dark, 15, -6, 3, 8)
  r(0x6e4f33, 16, -5, 1, 6)
  r(0xb8925a, 18, 0, 5, 4)
  r(0x6a4a2a, 19, 0, 3, 1)
}

function stormwatch(r: Ink) {
  // sea-watch fort: squat bastion walls, corner watch tower with lamp, gate arch, sea-facing gun-slits
  // bastion wall: wide low mass with sloped glacis
  r(dark, -30, -14, 52, 16)
  r(0x5a5148, -29, -13, 50, 14)
  r(0x6e6257, -29, -13, 50, 4)
  // glacis slope shading at the base
  r(0x46403a, -29, -1, 50, 2)
  // stone courses
  r(0x46403a, -29, -8, 50, 1)
  // gun-slits facing the strait
  for (const gx of [-24, -12, 0]) {
    r(dark, gx, -11, 3, 5)
    r(0x2e2a26, gx + 1, -10, 1, 3)
  }
  // gate arch center-east
  r(dark, 8, -13, 12, 15)
  r(0x4a3520, 9, -8, 10, 10)
  r(0x6e6257, 9, -12, 10, 4)
  // arch keystone glows with the watch lamp light
  r(0xe8c898, 13, -12, 2, 2)
  // corner watch tower west: taller, crenellated, lamp room on top
  r(dark, -28, -30, 14, 18)
  r(0x5a5148, -27, -29, 12, 16)
  r(0x6e6257, -27, -29, 12, 3)
  // crenellations
  for (let i = 0; i < 3; i++) r(0x5a5148, -27 + i * 5, -32, 3, 3)
  // lamp room: glassed chamber with the stormwatch lamp
  r(dark, -25, -38, 9, 7)
  r(0x3a5c6e, -24, -37, 7, 5)
  r(0xe8c898, -23, -36, 5, 3)
  r(0xfff2c8, -21, -35, 2, 2)
  // lamp room roof
  r(dark, -26, -41, 11, 4)
  r(0x4a3a2e, -25, -40, 9, 2)
  // signal flag line from tower to gate
  r(0x46403a, -16, -28, 26, 1)
  r(0xe8c898, -4, -27, 2, 2)
  // supply crates by the gate
  r(0xb8925a, 24, -2, 5, 4)
  r(0x6a4a2a, 25, -2, 3, 1)
  r(0xb8925a, 30, -1, 4, 3)
}

function bondhouse(r: Ink) {
  // bonded warehouse: long low warehouse with sealed vault door, bond-posts, crane arm, cargo rows
  // warehouse body: long low block with pitched roof
  r(dark, -30, -20, 46, 22)
  r(0x5a5148, -29, -19, 44, 20)
  // pitched roof
  r(dark, -32, -26, 50, 7)
  r(0x4a3a2e, -31, -25, 48, 5)
  r(0x6e4f33, -31, -25, 48, 1)
  // plank courses
  for (let i = 0; i < 3; i++) r(0x46403a, -29, -12 + i * 6, 44, 1)
  // sealed vault door center: iron-bound with the bond seal
  r(dark, -6, -14, 14, 16)
  r(0x4a3520, -5, -13, 12, 14)
  r(0x8a8a92, -5, -13, 12, 2)
  r(0x8a8a92, -5, -5, 12, 1)
  // bond seal: circular seal glowing pale blue
  r(dark, -2, -10, 6, 6)
  r(0x8a8a92, -1, -9, 4, 4)
  r(0x9ab8d8, -1, -9, 4, 1)
  r(0x9ab8d8, 0, -8, 2, 2)
  // bond-posts flanking the door: short posts with hanging bond-tags
  for (const bx of [-12, 12]) {
    r(dark, bx - 1, -10, 4, 12)
    r(0x6e4f33, bx, -9, 2, 10)
    r(0xd8c898, bx - 1, -8, 4, 3)
    r(0x46403a, bx, -7, 2, 1)
  }
  // cargo rows east of the warehouse: crates and barrels waiting under seal
  r(0xb8925a, 20, -4, 5, 4)
  r(0x6a4a2a, 21, -4, 3, 1)
  r(0xb8925a, 26, -3, 4, 3)
  r(0x6e6257, 22, 1, 3, 3)
  // small crane arm on the roof edge
  r(0x46403a, 14, -30, 2, 8)
  r(0x46403a, 14, -30, 8, 2)
  r(0x46403a, 20, -28, 1, 5)
  r(0x8a8a92, 19, -23, 3, 2)
}

function scalehouse(r: Ink) {
  // wardens' weigh station: the great beam scale before a stone strong room, tally posts, cargo crates
  // strong room: low stone blockhouse with a heavy door, east
  r(dark, 12, -22, 26, 24)
  r(0x5a5148, 13, -21, 24, 22)
  r(0x6e6257, 13, -21, 24, 5)
  // stone courses
  for (let i = 0; i < 3; i++) r(0x46403a, 13, -14 + i * 6, 24, 1)
  // heavy door
  r(dark, 21, -10, 9, 12)
  r(0x4a3520, 22, -9, 7, 10)
  r(0x8a8a92, 22, -5, 7, 1)
  r(0xd8c898, 26, -4, 2, 2)
  // the great beam scale, west of the door: pivot post, beam, chains, pans
  // pivot post
  r(dark, -12, -26, 7, 28)
  r(0x5a5148, -11, -25, 5, 26)
  r(0x6e6257, -11, -25, 2, 26)
  // pivot cap
  r(0x8a8a92, -13, -28, 9, 3)
  r(0xd8c898, -11, -27, 5, 1)
  // the beam, slightly tilted as if mid-weigh
  r(dark, -26, -25, 40, 3)
  r(0x8a8a92, -25, -24, 38, 1)
  // left pan chains + pan
  r(0x46403a, -24, -22, 1, 8)
  r(0x46403a, -18, -22, 1, 8)
  r(dark, -26, -13, 10, 3)
  r(0x6e6257, -25, -13, 8, 2)
  r(0xd8c898, -23, -14, 4, 1)
  // right pan chains + pan (rides higher — the beam tilts)
  r(0x46403a, 6, -22, 1, 5)
  r(0x46403a, 11, -22, 1, 5)
  r(dark, 4, -16, 10, 3)
  r(0x6e6257, 5, -16, 8, 2)
  r(0xd8c898, 7, -17, 4, 1)
  // tally posts with notch counts, flanking the approach
  for (const tx of [-34, -30]) {
    r(dark, tx - 1, -12, 4, 14)
    r(0x6e4f33, tx, -11, 2, 12)
    for (let i = 0; i < 4; i++) r(0xd8c898, tx, -9 + i * 3, 2, 1)
  }
  // cargo crates waiting to be weighed
  r(0xb8925a, -4, 0, 5, 4)
  r(0x6a4a2a, -3, 0, 3, 1)
  r(0xb8925a, 2, 1, 4, 3)
  r(0xb8925a, -8, 2, 4, 3)
}

function duneanchor(r: Ink) {
  // caravan storm-mooring ground: the anchor stone at center, four tall iron mooring posts in a ring, a broken wagon for scale
  // broken wagon silhouette west
  r(dark, -44, -14, 20, 14)
  r(0x6e4f33, -43, -13, 18, 12)
  r(0x8a6845, -43, -13, 18, 3)
  r(0x4a3520, -43, -6, 18, 2)
  // wagon side slats
  for (let i = 0; i < 4; i++) r(0x4a3520, -41 + i * 5, -13, 1, 12)
  // wagon wheel (rounded ring)
  r(dark, -40, -2, 10, 10)
  r(0x6e4f33, -39, -1, 8, 8)
  r(dark, -37, 1, 4, 4)
  r(0x8a6845, -36, 2, 2, 2)
  // four tall mooring posts in a ring around the stone, leaning with the wind
  for (const [ax, ay] of [[-14, -18], [14, -20], [-12, 4], [16, 2]] as const) {
    r(dark, ax - 2, ay - 16, 6, 20)
    r(0x5a5148, ax - 1, ay - 15, 4, 18)
    r(0x8a8a92, ax - 1, ay - 15, 1, 18)
    // ring eye glowing with storm-ember
    r(dark, ax - 1, ay - 20, 5, 5)
    r(0x8a8a92, ax, ay - 19, 3, 3)
    r(0xe8a86a, ax, ay - 19, 3, 1)
    // drift sand piled windward
    r(0xc8a86a, ax - 5, ay + 2, 9, 3)
    r(0xd8b87a, ax - 4, ay + 1, 7, 1)
  }
  // mooring chains sagging between the posts
  r(0x46403a, -11, -22, 8, 1)
  r(0x46403a, 3, -23, 9, 1)
  r(0x46403a, -9, -1, 8, 1)
  // the anchor stone: broad flat-topped boulder, iron mooring ring, tally scratches
  r(dark, -9, -12, 20, 14)
  r(0x5a5148, -8, -11, 18, 12)
  r(0x6e6257, -8, -11, 18, 4)
  r(0x46403a, -8, 0, 18, 1)
  // iron ring on the stone face
  r(dark, -3, -8, 8, 8)
  r(0x8a8a92, -2, -7, 6, 6)
  r(dark, -1, -6, 4, 4)
  r(0xe8a86a, -2, -7, 6, 1)
  // tally marks scratched below the ring
  for (let i = 0; i < 5; i++) r(0x2e2a26, -6 + i * 3, -2, 1, 3)
  // scattered storm crates east
  r(0xb8925a, 26, 0, 5, 4)
  r(0x6a4a2a, 27, 0, 3, 1)
  r(0xb8925a, 32, 1, 4, 3)
}

function raincatch(r: Ink) {
  // slender catchment tower: wide funnel dish on top, tank body, pipe legs, gauges
  // funnel dish
  r(dark, -16, -34, 32, 6)
  r(0x8a8a92, -15, -33, 30, 4)
  r(0xb8bcc8, -15, -33, 30, 1)
  r(0x6ac8e8, -10, -31, 20, 1)
  // dish struts
  r(0x46403a, -8, -28, 2, 6)
  r(0x46403a, 6, -28, 2, 6)
  // tank body
  r(dark, -9, -22, 18, 22)
  r(0x6a6a72, -8, -21, 16, 20)
  r(0x8a8a92, -8, -21, 16, 3)
  r(0x6ac8e8, -8, -12, 16, 2)
  // gauge window
  r(0x9ff2cf, -3, -18, 6, 4)
  r(dark, -3, -15, 6, 1)
  // pipe legs
  r(0x46403a, -7, 0, 2, 8)
  r(0x46403a, 5, 0, 2, 8)
  r(0x46403a, -8, 7, 18, 2)
  // drip line under the tank
  r(0x6ac8e8, -1, 0, 1, 5)
  r(0x6ac8e8, -1, 7, 1, 1)
  // catchment basin at the base
  r(dark, -14, 8, 28, 4)
  r(0x3a5c6e, -13, 8, 26, 2)
  r(0x6ac8e8, -10, 9, 20, 1, .8)
  // scattered maintenance crates
  r(0xb8925a, -26, 4, 4, 3)
  r(0x8a6a4a, 22, 6, 3, 2)
}

function lightstair(r: Ink) {
  // scarp face on the right, switchback stair climbing to a lamp platform, rail posts
  r(0x5a544c, 10, -34, 38, 40)
  r(0x6e675e, 10, -34, 38, 6)
  r(0x4a453e, 10, -20, 38, 2, .8)
  r(0x4a453e, 10, -6, 38, 2, .8)
  // stair flights: three switchback steps descending left
  for (const [sx, sy] of [[26, -28], [14, -16], [26, -4]] as const) {
    r(dark, sx - 12, sy, 24, 4)
    r(0x8a857a, sx - 11, sy, 22, 3)
    r(0xa8a292, sx - 11, sy, 22, 1)
  }
  // stair stringer lines
  r(0x6e675e, 16, -26, 2, 10)
  r(0x6e675e, 28, -14, 2, 10)
  // lamp platform on top of the scarp
  r(dark, 30, -44, 16, 10)
  r(0x46403a, 31, -43, 14, 8)
  r(0xffe8a8, 34, -41, 8, 4)
  r(0xfff6d8, 35, -40, 6, 2)
  // lamp post and rail posts down the stair
  r(dark, 38, -54, 2, 10)
  r(0xffe8a8, 36, -56, 6, 4)
  for (const px of [14, 22, 30]) r(0x46403a, px, -32, 1, 4)
  // salt crust at the base
  r(0xe8e2d2, -8, 6, 20, 1, .6)
  r(0xe8e2d2, 30, 7, 14, 1, .5)
}

function strandwarden(r: Ink) {
  // low stone bothy with a turf roof, watch lamp post, rota board, stores hatch
  r(dark, -22, -18, 40, 24)
  r(0x6a6a72, -20, -16, 36, 22)
  r(0x8a8a92, -20, -16, 36, 4)
  // turf roof line
  r(0x4f8c62, -22, -20, 40, 4)
  r(0x6fb377, -18, -19, 30, 2, .8)
  // door and window
  r(dark, -4, -6, 8, 12)
  r(0x3a2e22, -3, -5, 6, 11)
  r(0x9ff2cf, 8, -10, 5, 4)
  r(dark, 8, -11, 5, 1)
  // stores hatch beside the door
  r(0x46403a, -14, -2, 8, 8)
  r(0xe8d8a8, -13, 1, 6, 1)
  // watch lamp post
  r(dark, 26, -26, 2, 32)
  r(0x46403a, 23, -28, 8, 5)
  r(0xffe8a8, 24, -27, 6, 3)
  // rota board
  r(dark, -32, -12, 10, 12)
  r(0xb8925a, -31, -11, 8, 10)
  r(0xe8d8a8, -30, -9, 6, 1)
  r(0xe8d8a8, -30, -6, 6, 1)
  r(0xe8d8a8, -30, -3, 4, 1)
  // pebble strand detail
  r(0x8a8a92, -40, 8, 3, 2, .7)
  r(0x6a6a72, 10, 10, 2, 1, .8)
  r(0x8a8a92, 34, 8, 3, 1, .6)
}

function seedstock(r: Ink) {
  // three frozen wagons in a dune line: boxy canvas-covered beds, spoked wheels, a lead wagon with the seed vault
  for (const [wx, wy] of [[-34, -6], [0, 2], [34, -10]] as const) {
    r(dark, wx - 14, wy - 12, 28, 18)
    r(0x8a6a4a, wx - 13, wy - 11, 26, 16)
    r(0xd8c89a, wx - 13, wy - 11, 26, 6)
    r(0xb8a678, wx - 11, wy - 10, 22, 3, .8)
    r(0x6a4e33, wx - 13, wy + 3, 26, 2)
    // wheels
    for (const dx of [-9, 9]) {
      r(dark, wx + dx - 3, wy + 4, 7, 7)
      r(0x8a6a4a, wx + dx - 2, wy + 5, 5, 5)
      r(0x3a2e22, wx + dx, wy + 7, 1, 1)
    }
  }
  // lead wagon seed vault door glowing faintly
  r(0x5a8f6a, -34 + 6, -6 - 8, 5, 8)
  r(0x9ff2cf, -34 + 7, -6 - 6, 3, 3)
  // harness poles and scattered crates
  r(0x6a4e33, -20, 2, 14, 1, .8)
  r(0x6a4e33, 14, 0, 12, 1, .7)
  r(0xb8925a, -8, 12, 4, 3)
  r(0x8a6a4a, 10, 12, 3, 2, .9)
  // dune drift over the wheels
  r(0xd8c89a, -48, 10, 96, 2, .5)
  r(0xe8d8a8, -30, 11, 40, 1, .6)
}

function verdantwall(r: Ink) {
  // the living windbreak: dense green wall segments with vine texture, resin gate in the middle, warden standard
  for (const wx of [-46, -24, 24, 46]) {
    r(dark, wx - 11, -34, 22, 40)
    r(0x2e5c40, wx - 10, -33, 20, 38)
    r(0x3e7a52, wx - 10, -33, 20, 4)
    for (const vy of [-28, -20, -12]) {
      r(0x4f8c62, wx - 8, vy, 16, 2, .8)
      r(0x6fb377, wx - 6 + (vy % 3), vy + 2, 8, 1)
    }
    r(0x9ff2cf, wx - 4, -31, 3, 2)
    r(0x1a3431, wx - 10, 3, 20, 2)
  }
  // resin gate
  r(dark, -13, -30, 26, 36)
  r(0x46403a, -11, -28, 22, 34)
  r(0x2e5c40, -9, -26, 18, 30)
  r(0x7ae8a8, -7, -22, 14, 3)
  r(0x7ae8a8, -7, -14, 14, 3)
  r(0x7ae8a8, -1, -26, 3, 26)
  r(0xe8fff2, -1, -22, 2, 2)
  // warden standard beside the gate
  r(dark, 15, -34, 2, 30)
  r(0x7ae8a8, 17, -34, 8, 5)
  r(0xe8fff2, 18, -33, 6, 1)
  // moss at the base
  r(0x3e7a52, -48, 5, 96, 2, .7)
  r(0x6fb377, -30, 6, 24, 1, .6)
  r(0x6fb377, 12, 6, 28, 1, .5)
}
function stormglassspine(r: Ink) {
  // conductor spine bolted to the reef: copper-clad mast, insulator rings, charge vault at the base
  r(dark, -20, -6, 40, 12)
  r(0x46565c, -18, -8, 36, 12)
  r(0x6e8a92, -17, -7, 34, 2)
  // the spine mast
  r(dark, -3, -38, 5, 32)
  r(0x8a6a4e, -2, -37, 3, 30)
  r(0xc88a5a, -2, -37, 3, 2)
  // insulator rings up the mast
  for (const ry of [-32, -24, -16]) {
    r(dark, -6, ry, 11, 3)
    r(0x9ae8b8, -5, ry, 9, 1)
  }
  // discharge whisk at the tip
  r(0x9ae8b8, -1, -42, 1, 4)
  r(0x9ae8b8, -3, -44, 5, 1)
  r(0x9ae8b8, -2, -45, 3, 1)
  r(0x9ae8b8, -5, -44, 9, 7, .12)
  // grounding cables to the reef
  for (const [cx, cy] of [[-7, -8], [5, -9]]) {
    r(0x8a6a4e, cx, cy, 1, 4)
  }
  // charge vault at the base
  r(dark, -12, -14, 12, 9)
  r(0x3e4a50, -11, -13, 10, 7)
  r(0x9ae8b8, -9, -13, 5, 3)
  r(0xfff2c8, -8, -12, 3, 1)
}
function riggersroost(r: Ink) {
  // high winch roost above the tide-line: tripod frame, rope drum, hanging hook and the winch crib
  r(dark, -22, -6, 44, 12)
  r(0x46565c, -20, -8, 40, 12)
  r(0x6e8a92, -19, -7, 38, 2)
  // tripod legs
  for (const [lx, tilt] of [[-12, -2], [8, 2]] as const) {
    r(dark, lx + tilt - 1, -30, 4, 26)
    r(0x5c4a3c, lx + tilt, -29, 2, 24)
  }
  r(dark, -15, -33, 28, 4)
  r(0x6a584a, -14, -32, 26, 2)
  // rope drum on the crossbeam
  r(dark, -5, -31, 8, 6)
  r(0x8a7258, -4, -30, 6, 4)
  for (const ry of [-30, -28, -26]) r(0x4a3a30, -4, ry, 6, 1)
  // hanging rope and hook
  r(0x8a7258, -1, -25, 1, 10)
  r(dark, -2, -15, 3, 4)
  r(0xd8a878, -1, -14, 1, 2)
  // winch crib slung under the beam
  r(dark, 4, -20, 11, 9)
  r(0x4a4038, 5, -19, 9, 7)
  r(0xd8a878, 7, -19, 4, 3)
  r(0xfff2c8, 8, -18, 2, 1)
  // rigging lashes on the legs
  for (const ly of [-24, -16, -8]) {
    r(0xd8a878, -13, ly, 3, 1)
    r(0xd8a878, 8, ly, 3, 1)
  }
}
function canopylattice(r: Ink) {
  // receiver lattice grown into the vault trees: resin struts between two trunks, seed hollow at the roots
  r(dark, -22, -6, 44, 12)
  r(0x2e4a3c, -20, -8, 40, 12)
  r(0x4a7a5c, -19, -7, 38, 2)
  // two living trunks
  for (const tx of [-14, 10]) {
    r(dark, tx, -34, 6, 30)
    r(0x4a3a30, tx + 1, -33, 4, 28)
    r(0x6a5a48, tx + 1, -33, 4, 3)
    r(0x7acb98, tx - 2, -38, 10, 6, .3)
    r(0x5aa878, tx, -37, 6, 4)
  }
  // lattice web of resin struts between the trunks
  for (const [y, tilt] of [[-28, 0], [-21, 1], [-14, 0]] as const) {
    r(dark, -10, y, 18, 2)
    r(0x8ac8a8, -9, y, 16, 1)
  }
  for (const x of [-8, -2, 4]) r(0x8ac8a8, x, -28, 1, 15)
  // tuning nodes glowing at the joints
  for (const [nx, ny] of [[-8, -28], [-2, -21], [4, -14], [-8, -14], [4, -28]]) {
    r(0xa8e8c8, nx - 1, ny - 1, 3, 3)
    r(0xfff2c8, nx, ny, 1, 1)
    r(0xa8e8c8, nx - 2, ny - 2, 5, 5, .14)
  }
  // seed hollow at the roots
  r(dark, -4, -10, 10, 8)
  r(0x3e3430, -3, -9, 8, 6)
  r(0xa8e8c8, -1, -9, 4, 2)
}
function duewaterbell(r: Ink) {
  // tide-caravan bell float: barrel-buoy raft, bell frame with a verdigris bell and the tally coffer
  r(dark, -20, -6, 40, 12)
  r(0x46565c, -18, -8, 36, 12)
  r(0x6e8a92, -17, -7, 34, 2)
  for (const y of [-5, -2, 1]) r(0x52564e, -16, y, 32, 1)
  // bell frame: two posts and a crossbeam
  for (const px of [-10, 6]) {
    r(dark, px, -28, 3, 22)
    r(0x5c4a3c, px + 1, -27, 1, 20)
  }
  r(dark, -12, -30, 22, 3)
  r(0x6a584a, -11, -29, 20, 1)
  // verdigris bell with clapper
  r(dark, -4, -27, 7, 9)
  r(0x5a8a7a, -3, -26, 5, 7)
  r(0xd8b8e8, -2, -25, 3, 2)
  r(0x3e4a50, -1, -19, 1, 3)
  r(0xd8b8e8, -3, -26, 5, 4, .15)
  // tally coffer on deck
  r(dark, 8, -13, 11, 8)
  r(0x4a4038, 9, -12, 9, 6)
  r(0xd8b8e8, 11, -12, 4, 2)
  // rope lashings
  for (const lx of [-14, -2, 10]) r(0x8a7258, lx, 3, 1, 3)
}
function beachedbuoy(r: Ink) {
  // a channel buoy the sea abandoned: tilted striped cone, barnacle crust, chain pile and the keeper's crate
  // tilted hull
  r(dark, -8, -26, 16, 26)
  for (let k = 0; k < 6; k++) {
    const w = 16 - k * 2
    const y = -26 + k * 4
    r(k % 2 ? 0xe8e0d0 : 0xe86a5a, -w / 2 - 2, y, w, 3)
    r(0x8a4038, -w / 2 - 2, y + 3, w, 1)
  }
  // light cage on top
  r(dark, -4, -34, 8, 8)
  r(0x5c4a3c, -3, -33, 6, 1)
  r(0xf2e4b8, -2, -32, 4, 4)
  r(0xfff6d8, -1, -31, 2, 2)
  r(dark, -5, -35, 10, 2)
  // barnacle crust at the base
  for (const [bx, by] of [[-9, 0], [-4, 2], [3, 1], [8, 0], [0, 3]]) {
    r(0xd8e6df, bx, by, 2, 1)
    r(0x9fb8b0, bx, by + 1, 1, 1)
  }
  // chain pile
  for (const [cx, cy] of [[-16, 4], [-13, 5], [-10, 4], [12, 4], [15, 5]]) r(0x4a4038, cx, cy, 2, 1)
  // keeper's crate
  r(dark, 10, -8, 10, 8)
  r(0x6a4e3a, 11, -7, 8, 6)
  r(0xe86a5a, 13, -7, 4, 2)
}
function drainagepans(r: Ink) {
  // saltern evaporation pans: low dividing walls in a grid, salt crust, a sluice crib on stilts
  for (const [px, py] of [[-24, -4], [-24, 2], [-6, -4], [-6, 2]]) {
    r(0x8a7a64, px, py, 18, 1)
    r(0x8a7a64, px, py + 4, 18, 1)
    r(0x8a7a64, px, py, 1, 5)
    r(0x8a7a64, px + 17, py, 1, 5)
    r(0xe8f2e8, px + 2, py + 1, 14, 2, .6)
    r(0xffffff, px + 4, py + 2, 8, 1, .8)
  }
  // sluice crib on stilts
  for (const sx of [16, 26]) r(0x4a4038, sx, -2, 2, 8)
  r(dark, 13, -14, 18, 12)
  r(0x6a5a48, 14, -13, 16, 10)
  r(0x8a7a64, 15, -12, 14, 2)
  r(dark, 12, -16, 20, 3)
  r(0xe8d8a8, 19, -9, 6, 3)
  // salt piles
  for (const [sx, sy] of [[-2, 7], [4, 8], [-8, 8]]) {
    r(0xffffff, sx, sy, 4, 1)
    r(0xe8f2e8, sx + 1, sy - 1, 2, 1)
  }
}
function sunkendome(r: Ink) {
  // the original cultivation dome half-buried: cracked glass hexagon panels, roots growing over, airlock arch
  r(dark, -21, -19, 42, 20)
  r(0x0e201e, -20, -18, 40, 18)
  r(0x1a3431, -19, -17, 38, 16)
  // hexagon glass panels, some cracked
  for (const [hx, hy] of [[-14, -14], [-4, -15], [6, -14], [-9, -9], [2, -10], [12, -9]]) {
    r(0x9ff2cf, hx, hy, 5, 4, .8)
    r(0xd8fff0, hx + 1, hy + 1, 3, 2, .9)
    r(0x46805e, hx, hy, 5, 1)
  }
  for (const [cx, cy] of [[-4, -15], [2, -10]]) {
    r(0xd8fff0, cx + 1, cy + 1, 1, 2)
    r(0xd8fff0, cx + 2, cy, 1, 1)
  }
  // airlock arch
  r(dark, -5, -10, 10, 10)
  r(0x182f2e, -4, -9, 8, 9)
  r(0xd8fff0, -4, -9, 8, 1, .9)
  // roots crawling over the shell
  for (const [rx, ry, len] of [[-18, -16, 8], [14, -15, 7], [0, -17, 6]]) {
    r(0x3b6f52, rx, ry, 2, len)
    r(0x2c5148, rx + 1, ry + len - 2, 2, 2)
  }
  // glow moss at the base
  for (const [mx, my] of [[-16, -1], [-6, 0], [6, -1], [15, 0]]) r(0x9ff2cf, mx, my, 3, 1, .8)
}
function auroralmirror(r: Ink) {
  // a mirror array on a tilting frame: three angled mirror petals, central charge cell, tripod legs
  for (const lx of [-14, 0, 14]) r(0x4a4038, lx - 1, -2, 2, 8)
  r(dark, -18, -8, 36, 3)
  for (const [mx, tilt] of [[-13, -2], [0, -4], [13, -2]]) {
    r(dark, mx - 6, -20 + tilt, 12, 12)
    r(0x8aa8c8, mx - 5, -19 + tilt, 10, 10)
    r(0xd8f2ff, mx - 4, -18 + tilt, 8, 8)
    r(0xffffff, mx - 3, -17 + tilt, 3, 3)
    r(0x5a708a, mx - 5, -10 + tilt, 10, 1)
  }
  // central charge cell
  r(dark, -4, -8, 8, 8)
  r(0x3a4a5c, -3, -7, 6, 6)
  r(0xa8e8f2, -1, -5, 2, 3)
  r(0xa8e8f2, -6, -10, 12, 10, .12)
}
function lanternshoal(r: Ink) {
  // lanternfish marker float: tethered plank raft, lantern mast and a small counting crate
  r(dark, -22, -6, 44, 12)
  r(0x5c5248, -20, -8, 40, 12)
  r(0x8a7a64, -19, -7, 38, 2)
  for (const y of [-5, -2, 1]) r(0x6a5a48, -18, y, 36, 1)
  // lantern mast with two hanging lanterns
  r(dark, -2, -30, 3, 24)
  r(0x5c4a3c, -1, -29, 1, 22)
  r(dark, -8, -30, 15, 2)
  for (const lx of [-7, 5]) {
    r(dark, lx, -28, 4, 6)
    r(0xf2d87a, lx + 1, -27, 2, 3)
    r(0xfff2c8, lx + 1, -26, 2, 1)
    r(0xf2d87a, lx - 2, -29, 8, 8, .12)
  }
  // tether chain to the water
  for (const [cx, cy] of [[10, 4], [12, 7], [14, 10]]) r(0x4a4038, cx, cy, 1, 2)
  // counting crate on deck
  r(dark, -16, -14, 10, 8)
  r(0x6a4e3a, -15, -13, 8, 6)
  r(0xf2d87a, -13, -13, 4, 2)
  // lanternfish schooling below the raft
  for (const [fx, fy] of [[-12, 9], [-4, 11], [4, 9], [12, 12]]) {
    r(0xf2d87a, fx, fy, 2, 1, .8)
    r(0x8a7a64, fx + 2, fy, 1, 1)
  }
}
function sunkengalley(r: Ink) {
  // sunken tithe galley: broken hull ribs, tilted mast with the manifest nailed on, strongbox in the ribs
  r(dark, -26, -6, 52, 12)
  r(0x4a5560, -24, -8, 48, 12)
  r(0x6e8896, -23, -7, 46, 2)
  // hull ribs arcing out of the water
  for (const [rx, rh] of [[-18, 18], [-10, 24], [-2, 27], [6, 24], [14, 18]] as const) {
    r(dark, rx - 1, -6 - rh, 4, rh)
    r(0x5c4a3c, rx, -5 - rh, 2, rh - 1)
    r(0x8aa8b8, rx, -5 - rh, 2, 2)
  }
  // keel beam joining the ribs
  r(dark, -20, -4, 40, 3)
  r(0x4a3a30, -19, -3, 38, 1)
  // tilted mast with nailed manifest plank
  r(dark, -2, -38, 3, 24)
  r(0x5c4a3c, -1, -37, 1, 22)
  r(dark, -1, -34, 10, 6)
  r(0x6a584a, 0, -33, 8, 4)
  r(0x8aa8b8, 1, -32, 3, 2)
  r(0xfff2c8, 5, -32, 2, 1)
  // barnacles on the ribs
  for (const [bx, by] of [[-17, -12], [-9, -18], [7, -14], [15, -8]]) {
    r(0x9ab8b0, bx, by, 2, 2)
    r(0xc8dcd4, bx + 1, by - 1, 1, 1)
  }
  // strongbox nestled in the ribs
  r(dark, 2, -12, 11, 8)
  r(0x3e3430, 3, -11, 9, 6)
  r(0x8aa8b8, 5, -11, 4, 3)
  r(0xfff2c8, 6, -10, 2, 1)
}
function sumplight(r: Ink) {
  // sump lamp raft: barnacled lamp post, dive cage frame and the pressure locker
  r(dark, -24, -6, 48, 12)
  r(0x46565c, -22, -8, 44, 12)
  r(0x6e8a92, -21, -7, 42, 2)
  // lamp post with caged lamp head
  r(dark, -4, -34, 6, 28)
  r(0x5c6a6e, -3, -33, 4, 26)
  r(dark, -6, -40, 10, 8)
  r(0x3e4a50, -5, -39, 8, 6)
  r(0x7ad8e8, -3, -38, 4, 3)
  r(0xfff2c8, -2, -37, 2, 1)
  r(0x7ad8e8, -5, -39, 8, 6, .18)
  // barnacle clusters on the post
  for (const [bx, by] of [[-5, -20], [2, -14], [-5, -10]]) {
    r(0x9ab8b0, bx, by, 2, 2)
    r(0xc8dcd4, bx + 1, by - 1, 1, 1)
  }
  // dive cage frame
  r(dark, 8, -18, 12, 12)
  for (const [fx, fy, fw, fh] of [[9, -17, 10, 1], [9, -7, 10, 1], [9, -17, 1, 11], [18, -17, 1, 11], [13, -17, 1, 11]] as const) r(0x4a5a60, fx, fy, fw, fh)
  // pressure locker
  r(dark, -20, -13, 12, 8)
  r(0x3a464c, -19, -12, 10, 6)
  r(0x7ad8e8, -16, -12, 4, 3)
  r(0xfff2c8, -15, -11, 2, 1)
}

function shrine(r: Ink) {
  // homestead shrine: votive roadstone arch, small offering niches and the shrine coffer
  r(dark, -24, -6, 48, 12)
  r(0x6a5e52, -22, -8, 44, 12)
  r(0x9a8a74, -21, -7, 42, 2)
  // standing stones forming a low arch
  for (const sx of [-16, 6]) {
    r(dark, sx, -30, 8, 24)
    r(0x8a8078, sx + 1, -29, 6, 22)
    r(0xb8ac9a, sx + 1, -29, 6, 2)
  }
  r(dark, -17, -34, 32, 7)
  r(0x8a8078, -16, -33, 30, 5)
  r(0xf2b88a, -16, -32, 30, 1)
  // vow plate on the arch face
  r(dark, -6, -28, 10, 9)
  r(0x4a4038, -5, -27, 8, 7)
  r(0xf2b88a, -4, -26, 6, 1)
  for (const y of [-24, -22]) r(0x8a8078, -4, y, 6, 1)
  // votive niches in the flanking stones
  for (const [nx, hue] of [[-13, 0xffe2a8], [9, 0xffe2a8]]) {
    r(dark, nx, -20, 4, 6)
    r(hue, nx + 1, -19, 2, 2)
    r(hue, nx - 1, -20, 6, 4, .15)
  }
  // shrine coffer at the arch foot
  r(dark, -6, -12, 13, 8)
  r(0x4e4640, -5, -11, 11, 6)
  r(0xf2b88a, -2, -11, 4, 3)
  r(0xfff2c8, -1, -10, 2, 1)
  // scattered offering bowls
  for (const bx of [-20, 16]) {
    r(dark, bx, -8, 5, 3)
    r(0x9a7e5c, bx + 1, -8, 3, 1)
  }
}

function tollgate(r: Ink) {
  // road tollgate: verdigris scale housing, beam barrier across the road and the toll strongbox
  r(dark, -26, -6, 52, 12)
  r(0x5c6658, -24, -8, 48, 12)
  r(0x8a9a84, -23, -7, 46, 2)
  // scale housing on the near verge
  r(dark, -20, -30, 14, 24)
  r(0x4e6a58, -19, -29, 12, 22)
  r(0x7ab893, -19, -29, 12, 3)
  r(dark, -17, -24, 8, 8)
  r(0x3a4a40, -16, -23, 6, 6)
  r(0x7ab893, -14, -22, 2, 2)
  r(0xfff2c8, -13, -21, 1, 1)
  for (const y of [-14, -11]) r(0x33443a, -18, y, 10, 1)
  // barrier beam slanting across the road
  r(dark, -8, -22, 34, 4)
  r(0x8a4a3c, -7, -21, 32, 2)
  for (const x of [-4, 2, 8, 14, 20]) r(0xd8c8a8, x, -21, 3, 2)
  r(dark, 24, -24, 5, 18)
  r(0x5c4a44, 25, -23, 3, 16)
  // toll strongbox bolted beside the scale
  r(dark, -2, -14, 13, 8)
  r(0x3e4a42, -1, -13, 11, 6)
  r(0x7ab893, 2, -13, 4, 3)
  r(0xfff2c8, 3, -12, 2, 1)
  // coin-slot slot plate
  r(dark, -19, -34, 12, 4)
  r(0x5e7a66, -18, -33, 10, 2)
}

function milepost(r: Ink) {
  // caravan waystation: stone milepost marker, roster lectern and a brass calendar drum housing
  r(dark, -26, -6, 52, 12)
  r(0x6a5a52, -24, -8, 48, 12)
  r(0x9a8474, -23, -7, 46, 2)
  // milepost marker stone
  r(dark, -16, -36, 8, 30)
  r(0x8a7a68, -15, -35, 6, 28)
  r(0xb8a88f, -15, -35, 6, 2)
  r(dark, -14, -30, 4, 4)
  r(0xd8a88a, -13, -29, 2, 2)
  for (const y of [-24, -19, -14]) r(0x4a4038, -14, y, 4, 1)
  // roster lectern
  r(dark, 2, -18, 10, 12)
  r(0x5c4a38, 3, -17, 8, 10)
  r(dark, 1, -22, 12, 5)
  r(0x8a7256, 2, -21, 10, 3)
  r(0xfff2c8, 4, -20, 6, 1)
  // brass calendar drum housing
  r(dark, 12, -26, 14, 20)
  r(0x6a5540, 13, -25, 12, 17)
  r(0x8a7256, 13, -25, 12, 2)
  r(0x2a3038, 15, -20, 8, 8)
  r(0xc9a06a, 16, -19, 6, 6)
  r(0xd8a88a, 17, -18, 4, 2)
  r(0xfff2c8, 18, -17, 2, 1)
}
function keepermark(r: Ink) {
  // lone vaultkeeper shrine: standing stones, a sealed vault door and a signet standard
  r(dark, -24, -6, 48, 12)
  r(0x6a5a4c, -22, -8, 44, 12)
  r(0x9a8474, -21, -7, 42, 2)
  // standing stones
  for (const [sx, h] of [[-18, 18], [-10, 24], [10, 21], [17, 15]] as const) {
    r(dark, sx, -h - 4, 5, h + 4)
    r(0x8a7a68, sx + 1, -h - 3, 3, h + 2)
    r(0xb8a88f, sx + 1, -h - 3, 3, 1)
  }
  // vault door set into a stone face
  r(dark, -5, -30, 16, 24)
  r(0x7a6a58, -4, -29, 14, 21)
  r(0x9a8a74, -4, -29, 14, 2)
  r(dark, -2, -24, 10, 15)
  r(0x4a4038, -1, -23, 8, 13)
  r(0xf2d8b8, 1, -18, 4, 4)
  r(0xfff2c8, 2, -17, 2, 2)
  // signet standard
  r(dark, 14, -34, 2, 28)
  r(0x5c4a38, 14, -33, 1, 26)
  r(dark, 10, -34, 8, 7)
  r(0xf2d8b8, 11, -33, 6, 5)
  r(0xc9a06a, 12, -32, 4, 3)
}
function switchtower(r: Ink) {
  // rail switchtower: brick base, timber upper cabin with window band and a signal lever frame
  r(dark, -20, -6, 40, 12)
  r(0x5a4a44, -18, -8, 36, 12)
  // brick base
  r(dark, -12, -26, 24, 20)
  r(0x7a4a3c, -11, -25, 22, 17)
  for (const y of [-21, -16, -11]) r(0x8a5a48, -11, y, 22, 1)
  r(0xd8b08a, -11, -25, 22, 2)
  // timber upper cabin
  r(dark, -15, -42, 30, 16)
  r(0x6a5540, -14, -41, 28, 13)
  r(0x8a7256, -14, -41, 28, 2)
  for (const x of [-10, -3, 4]) {
    r(0x2a3038, x, -38, 5, 6)
    r(0xb8d8a8, x + 1, -37, 3, 4)
  }
  r(dark, -16, -44, 32, 4)
  r(0x4a382c, -15, -43, 30, 2)
  // lever frame beside the base
  r(dark, 16, -20, 10, 14)
  r(0x5c4a38, 17, -19, 8, 12)
  for (const lx of [18, 21, 24]) r(0xc9a06a, lx, -17, 1, 8)
  r(0xb8d8a8, 21, -19, 2, 2)
  // ladder
  for (const y of [-24, -20, -16, -12]) r(0x8a7256, -15, y, 3, 1)
}
function tithehouse(r: Ink) {
  // rail-age tollhouse beside the line: stone kiosk, beam gate arm and resin-sealed tithe chest
  r(dark, -30, -6, 60, 12)
  r(0x6a5a4c, -28, -8, 56, 12)
  r(0x9a8474, -27, -7, 54, 2)
  // kiosk
  r(dark, -22, -40, 34, 34)
  r(0x7a6248, -21, -39, 32, 31)
  r(0x9a7e5c, -20, -38, 30, 3)
  for (const x of [-16, -8, 0]) r(0x5c4a38, x, -34, 2, 24)
  r(dark, -24, -43, 38, 5)
  r(0x4a382c, -23, -42, 36, 3)
  r(0xffe4b2, -14, -28, 8, 6)
  r(0xfff2c8, -12, -27, 5, 2)
  r(dark, -2, -24, 8, 16)
  r(0x382c22, -1, -23, 6, 14)
  // beam gate arm on a post
  r(dark, 16, -30, 4, 24)
  r(0x5c4a38, 17, -29, 2, 22)
  r(dark, -14, -33, 34, 5)
  r(0x8a6a4e, -13, -32, 32, 3)
  for (const x of [-9, -2, 5, 12]) r(0xd8c29a, x, -32, 3, 3)
  // tithe chest at the kiosk door
  r(dark, 20, -14, 14, 9)
  r(0x6a4e3a, 21, -13, 12, 7)
  r(0xd8c29a, 25, -13, 4, 3)
  // siding platform along the track south of the tollhouse: plank deck, edge stripe, lamp posts at both ends
  r(dark, -14, 40, 52, 12)
  r(0x6a5646, -13, 41, 50, 10)
  for (let x = -12; x < 36; x += 6) r(0x85705c, x, 42, 4, 8)
  r(0xd8c29a, -13, 41, 50, 1)
  for (const px of [-12, 34]) {
    r(dark, px, 28, 2, 14)
    r(0xd8c29a, px - 1, 26, 4, 3)
  }
}
function eastreach(r: Ink) {
  // small dunes halt: open platform, lamp mast and a canvas windbreak shelter
  r(dark, -52, -6, 104, 12)
  r(0x6a5a52, -50, -8, 100, 12)
  r(0x9a8474, -49, -7, 98, 2)
  for (let x = -46; x < 48; x += 9) r(0xffd88a, x, 3, 5, 1, .55)
  // buffer stop at the line end
  r(dark, 40, -22, 8, 18)
  r(0x7a4a3c, 41, -21, 6, 15)
  r(0xd8b08a, 41, -21, 6, 2)
  // lamp mast
  r(dark, -6, -52, 4, 48)
  r(0x5c5244, -5, -51, 2, 46)
  r(dark, -11, -54, 14, 5)
  r(0xffd88a, -9, -53, 10, 3)
  r(0xfff2c8, -7, -52, 6, 1)
  // canvas windbreak shelter
  r(dark, -44, -34, 30, 26)
  r(0x8a6a4e, -43, -33, 28, 23)
  r(0xb08a62, -42, -32, 26, 3)
  for (const bx of [-40, -30, -20]) r(0x6a4e3a, bx, -29, 2, 19)
  r(dark, -38, -22, 12, 12)
  r(0x4a382c, -37, -21, 10, 10)
  // crates beside the platform
  r(dark, 16, -16, 12, 10)
  r(0x7a6248, 17, -15, 10, 8)
  r(0x9a8262, 17, -15, 10, 1)
  r(dark, 24, -10, 8, 6)
  r(0x7a6248, 25, -9, 6, 4)
  // dune drift lines
  for (const [dx, dy, dw] of [[-60, 8, 30], [30, 9, 36], [-20, 10, 24]] as const) r(0x8a7258, dx, dy, dw, 1, .5)
}

function viaduct(r: Ink) {
  // crumbling brick arches carrying the west road over the rail cutting
  for (const ax of [-34, -2, 30]) {
    r(dark, ax - 12, -34, 28, 12)
    r(0x7a5c50, ax - 11, -33, 26, 10)
    r(0x9a7460, ax - 10, -32, 24, 2)
    // arch opening
    r(dark, ax - 5, -26, 14, 20, .9)
    r(0x241f30, ax - 4, -25, 12, 19)
    // arch rim
    r(0x8a6858, ax - 6, -27, 16, 3)
    r(0xc9a06a, ax - 6, -27, 16, 1, .7)
  }
  // piers
  for (const px of [-38, -14, 18, 42]) {
    r(dark, px, -34, 6, 36)
    r(0x6a4e44, px + 1, -33, 4, 34)
    r(0x8a6858, px + 1, -33, 4, 2)
  }
  // road deck with crumbled edge
  r(dark, -44, -40, 92, 8)
  r(0x5c4a4e, -43, -39, 90, 6)
  r(0x84707a, -43, -38, 90, 1)
  for (let x = -40; x < 44; x += 8) r(0x3a3038, x, -34, 3, 2)
  // mirror-lamp glint beneath the middle arch
  r(0xc9a06a, -3, -12, 3, 2, .9)
  r(0xffe4b2, -2, -11, 1, 1)
  // scattered brick debris
  for (const [dx, dy] of [[-30, 2], [24, 3], [-8, 4], [38, 1]] as const) {
    r(0x6a4e44, dx, dy, 4, 2)
    r(0x8a6858, dx, dy, 4, 1, .8)
  }
}

function terminus(r: Ink) {
  for (const y of [-26, -18]) {
    r(dark, -100, y, 200, 4)
    r(0x8c829c, -98, y + 1, 196, 1)
  }
  for (let x = -97; x < 96; x += 10) r(0x66566c, x, -28, 3, 15)
  r(dark, -100, -34, 10, 24)
  r(0x5f5880, -99, -33, 8, 21)
  r(0xb9a6ff, -98, -31, 6, 2)
  r(dark, -52, -9, 106, 14)
  r(0x797089, -49, -11, 100, 12)
  for (let x = -46; x < 49; x += 9) r(0xb9a6ff, x, -1, 5, 1)
  r(dark, -46, -46, 38, 42)
  r(0x605877, -43, -44, 34, 36)
  r(0x897999, -40, -43, 31, 4)
  r(0x373849, -38, -36, 24, 12)
  r(0x709297, -36, -34, 20, 8)
  r(0xb9c7bb, -35, -33, 12, 1)
  r(dark, -27, -36, 2, 12)
  r(0xab8aa8, -36, -19, 17, 4)
  r(0x43394f, -52, -50, 68, 7)
  r(0xba9bbb, -51, -51, 62, 2)
  r(dark, 14, -34, 34, 32)
  r(0x605877, 17, -32, 29, 28)
  r(0x897999, 19, -31, 25, 3)
  for (const y of [-24, -16]) r(0x76d8e0, 20, y, 22, 1)
  r(0x2a2438, 20, -12, 22, 6)
  r(0xff8fc7, 22, -11, 4, 3)
  r(0xffe4b2, 30, -11, 8, 3)
  r(dark, -15, -25, 30, 18)
  r(0xa0849a, -13, -22, 26, 2)
  for (let x = -10; x < 12; x += 5) r(0xb787b3, x, -18, 3, 5)
  r(dark, 52, -8, 30, 12)
  r(0x675972, 54, -10, 26, 4)
  for (const x of [56, 66, 76]) {
    r(0x76d8e0, x, -14, 3, 3)
    r(dark, x + 1, -11, 1, 8)
  }
  lamps(r, -60, -8, 0xb9a6ff)
  lamps(r, 44, -8, 0x76d8e0)
}

function salvageYard(r: Ink) {
  r(0x584451, -59, -8, 118, 14)
  r(0x946757, -56, -8, 112, 9)
  for (let x = -52; x < 52; x += 8) r(0xeab56d, x, 1, 5, 2)
  r(dark, -13, -60, 22, 58)
  r(0xa46b52, -12, -60, 3, 57)
  r(0xe4a664, 6, -60, 3, 58)
  for (let j = 0; j < 5; j++) {
    r(0xb47e5c, -9, -55 + j * 10, 15, 2)
    for (let i = 0; i < 7; i++) r(0x906155, -8 + i * 2, -53 + j * 10 + (j % 2 ? 6 - i : i), 2, 2)
  }
  r(dark, -49, -63, 101, 11)
  r(0xcd905b, -47, -62, 97, 4)
  r(0x926053, -47, -57, 97, 3)
  for (let x = -43; x < 49; x += 9) r(ivory, x, -60, 3, 1)
  r(dark, 38, -54, 2, 28)
  r(0xd99b65, 39, -29, 8, 4)
  r(0x584354, 30, -24, 24, 11)
  r(0x768385, 32, -22, 20, 5)
  r(0xa9b2a1, 33, -21, 16, 1)
  for (const [x, y] of [[-88, -18], [-69, -26], [60, -13], [73, -6]]) {
    crates(r, x, y, 0xc48b59)
    r(0x585466, x + 2, y - 4, 14, 4)
    r(0x829692, x + 4, y - 3, 10, 1)
  }
  for (let x = 61; x < 86; x += 7) r(0xe8ad63, x, 44, 4, 2)
}

function nursery(r: Ink) {
  const arch = (cx: number, cy: number, radius: number, base: number) => {
    for (let y = 0; y <= radius; y++) {
      const half = Math.round(Math.sqrt(radius * radius - (radius - y) ** 2))
      r(0x293c40, cx - half - 2, cy + y, 2 * half + 4, 1)
      r(y % 6 === 0 ? 0x6c9a83 : 0x527e73, cx - half, cy + y, 2 * half, 1)
      if (half > 7) {
        r(0xade0a1, cx - half + 1, cy + y, 2, 1)
        r(0x77978b, cx + half - 3, cy + y, 1, 1)
        r(0x45695e, cx - Math.floor(half / 2), cy + y, 1, 1)
        r(0x45695e, cx + Math.floor(half / 2), cy + y, 1, 1)
      }
    }
    r(dark, cx - radius - 4, cy + radius, radius * 2 + 8, base)
    r(0x628977, cx - radius - 2, cy + radius, radius * 2 + 4, 3)
  }
  arch(55, -38, 23, 4)
  arch(0, -53, 47, 11)
  for (const x of [-34, -23, -12, 12, 23, 34]) {
    r(0x36564f, x - 4, -13, 9, 7)
    r(0x96cd83, x, -18 - (x % 3), 2, 7)
    r(0xd9eeaa, x - 2, -14, 6, 2)
  }
  r(dark, -10, -19, 20, 24)
  r(0x9cdb9a, -8, -20, 16, 3)
  r(0x556e66, -7, -15, 14, 15)
  r(teal, -2, -11, 4, 2)
  for (const [x, y] of [[-86, 14], [-65, 11], [63, 13]]) {
    r(dark, x, y, 19, 10)
    r(0x7b7573, x + 1, y + 2, 17, 5)
    for (let i = 2; i < 16; i += 4) {
      r(0x54836a, x + i, y - i % 5, 2, 7)
      r(0xa8d690, x + i - 1, y - i % 5, 3, 2)
    }
  }
}

function signalHive(r: Ink) {
  r(dark, -58, 4, 116, 9, .48)
  r(0x595269, -48, -4, 96, 11)
  r(0x817793, -46, -5, 92, 4)
  for (let x = -42; x <= 42; x += 12) {
    r(dark, x, -1, 2, 10)
    r(0xb7a8c8, x, -2, 1, 5)
  }
  r(dark, -7, -67, 14, 67)
  r(0x756b88, -5, -66, 10, 62)
  r(0xa79cc0, -4, -65, 2, 58)
  r(0x4d475e, 4, -65, 2, 60)
  for (let y = -58; y <= -14; y += 11) {
    r(dark, -28, y, 56, 3)
    r(0x817793, -26, y + 1, 52, 1)
    r(0xa9a8ef, -31, y - 2, 6, 5)
    r(0xd7cfff, -29, y - 1, 2, 2)
    r(0xa9a8ef, 25, y - 2, 6, 5)
    r(0xd7cfff, 27, y - 1, 2, 2)
  }
  for (let i = 0; i < 8; i++) {
    r(0x6d6384, -34 + i * 3, -49 + i * 5, 2, 2)
    r(0x6d6384, 33 - i * 3, -49 + i * 5, 2, 2)
  }
  r(dark, -14, -76, 28, 10)
  r(0x8f83ad, -11, -75, 22, 6)
  r(0xa9a8ef, -7, -73, 14, 2)
  r(ivory, -1, -72, 2, 1)
  for (const [x, y, h] of [[-39, -11, 14], [-25, -8, 10], [24, -10, 13], [39, -7, 9]]) {
    r(dark, x - 2, y - h, 6, h + 6)
    r(0x665d7c, x - 1, y - h + 1, 4, h + 3)
    r(0xa9a8ef, x, y - h - 4, 2, 6)
    r(0xd7cfff, x, y - h - 3, 1, 2)
  }
  r(dark, 20, -15, 25, 18)
  r(0x625a73, 22, -13, 21, 14)
  r(0x8d819f, 23, -12, 18, 3)
  r(0x303849, 28, -7, 8, 7)
  r(0x9de6e2, 29, -6, 5, 2)
  crates(r, -47, 7, 0x817793)
  lamps(r, 48, 5, 0xa9a8ef)
  lamps(r, -49, 5, 0xa9a8ef)
}

function sporeloom(r: Ink) {
  r(dark, -62, 9, 124, 7, .45)
  for (const [x, y, w] of [[-52, -18, 76], [-34, -4, 88], [-16, 10, 78]] as const) {
    r(dark, x - 3, y + 5, w + 6, 7)
    r(0x4f6d5e, x, y, w, 8)
    r(0x7f9a78, x + 1, y + 1, w - 2, 2)
    r(0x314b43, x + 2, y + 6, w - 4, 2)
    for (let px = x + 5; px < x + w - 4; px += 9) {
      r(0x243d38, px, y + 3, 2, 7)
      r(0x9ddb91, px - 1, y + 1, 4, 2)
    }
  }
  for (const [x, top, bottom] of [[-43, -48, -17], [-27, -55, -18], [-8, -44, -5], [13, -58, -4], [34, -47, 9], [52, -39, 10]] as const) {
    r(dark, x - 1, top - 3, 5, 5)
    r(0x6f8f70, x, top - 2, 3, 3)
    for (let y = top + 2; y < bottom; y += 3) {
      r(0x34564d, x, y, 1, 2)
      if ((y + x) % 2 === 0) r(0xbfe7a4, x - 1, y + 1, 3, 1, .9)
    }
    r(0x9ddb91, x - 2, bottom - 1, 5, 3)
    r(0xe4ffc0, x - 1, bottom, 2, 1)
  }
  for (const [x, y] of [[-48, -28], [-35, -34], [-18, -27], [3, -31], [25, -25], [44, -19], [57, -8]] as const) {
    r(dark, x - 3, y + 2, 9, 4)
    r(0x5d8064, x - 2, y, 7, 4)
    r(0xc8f2a3, x, y - 2, 3, 3)
    r(0xefffc9, x + 1, y - 1, 1, 1)
  }
  for (const [x, y] of [[-60, 13], [-37, 16], [49, 16], [63, 12]] as const) {
    r(dark, x, y, 18, 9)
    r(0x6c7461, x + 1, y + 1, 16, 6)
    for (let i = 3; i < 15; i += 4) {
      r(0x446852, x + i, y - 4 - (i % 3), 2, 7)
      r(0xa9dfa5, x + i - 1, y - 4 - (i % 3), 4, 2)
    }
  }
  r(dark, -5, -23, 20, 18)
  r(0x5a7565, -3, -21, 16, 14)
  r(0x9ddb91, -1, -22, 12, 2)
  r(0xc8f2a3, 4, -17, 3, 5)
  lamps(r, -55, 11, 0xa9dfa5)
  lamps(r, 58, 11, 0xa9dfa5)
}

function listeningPost(r: Ink) {
  for (let x = -62; x < 89; x += 9) {
    r(dark, x, -8, 4, 18)
    r(0x7b767b, x, -13, 9, 13)
    r(0xa59288, x, -13, 1, 12)
  }
  r(dark, -34, -39, 67, 36)
  r(0x526c78, -31, -36, 61, 29)
  r(0x8ba9ac, -33, -39, 64, 4)
  for (let x = -24; x < 25; x += 6) r(0x5c7883, x, -33, 2, 23)
  r(dark, -19, -29, 38, 14)
  r(0x79a9ad, -17, -27, 34, 9)
  r(0xc2dfc5, -16, -26, 23, 1)
  r(0x526b79, -4, -27, 2, 9)
  r(dark, -4, -59, 8, 22)
  r(0xafb5ab, -3, -58, 3, 18)
  for (let i = 0; i < 12; i++) {
    r(0xa5bdba, -26 + i, -69 + i, 35 - i, 1)
    r(0x637e89, -24 + i, -68 + i, 15, 1)
  }
  r(0x89d8e7, -6, -66, 19, 1)
  r(ivory, 12, -67, 3, 3)
  r(dark, 49, -22, 10, 12)
  r(0xe7a67e, 51, -23, 6, 10)
  lamps(r, 72, -13, 0x89d8e7)
  lamps(r, -54, -13, 0x89d8e7)
  crates(r, -73, 14, 0x84a0a8)
}

function tidewell(r: Ink) {
  r(dark, -58, 10, 116, 7, .45)
  for (const y of [4, 9, 14]) {
    for (let x = -64 + (y % 2) * 4; x < 67; x += 12) {
      r(0x5f98a9, x, y, 7, 1, .75)
      r(0x9de6e2, x + 2, y - 1, 3, 1, .8)
    }
  }
  r(dark, -22, -21, 44, 31)
  r(0x526b78, -19, -18, 38, 25)
  r(0x89a9ad, -18, -17, 36, 3)
  for (const [x, h] of [[-20, 24], [18, 24], [-11, 31], [9, 31]] as const) {
    r(dark, x, -15 + (31 - h), 4, h)
    r(0x7c8f95, x + 1, -14 + (31 - h), 2, h - 2)
  }
  const lensRows: Array<[number, number]> = [[-62, 12], [-68, 22], [-72, 30], [-74, 34], [-72, 30], [-68, 22], [-62, 12]]
  lensRows.forEach(([y, w], i) => {
    r(dark, -Math.floor(w / 2) - 2, y - 2, w + 4, 4)
    r(i % 2 ? 0x6d91a6 : 0x7fb5c5, -Math.floor(w / 2), y - 1, w, 2)
    if (w > 18) {
      r(0x9de6e2, -Math.floor(w / 3), y - 1, 3, 2)
      r(0xd4f6ff, 1, y - 1, 2, 2)
      r(0x91c8ef, Math.floor(w / 4), y - 1, 4, 2)
    }
  })
  r(dark, -5, -78, 10, 18)
  r(0x7c8f95, -3, -77, 6, 16)
  r(0x9de6e2, -2, -79, 4, 4)
  r(ivory, -1, -78, 2, 1)
  for (let i = 0; i < 7; i++) {
    r(0x637e89, -27 + i * 4, -55 + i * 5, 2, 2)
    r(0x637e89, 26 - i * 4, -55 + i * 5, 2, 2)
  }
  r(dark, -38, -4, 18, 12)
  r(0x637986, -36, -6, 14, 11)
  r(0x91c8ef, -33, -4, 8, 2)
  r(dark, 24, -4, 21, 13)
  r(0x637986, 26, -6, 17, 12)
  r(0xd4f6ff, 30, -3, 8, 2)
  for (const [x, y] of [[-52, 0], [-44, 6], [50, 1], [59, 8]] as const) {
    r(dark, x - 1, y - 5, 4, 7)
    r(0x91c8ef, x, y - 6, 2, 4)
    r(0xd4f6ff, x, y - 5, 1, 1)
  }
  crates(r, -58, 13, 0x6d91a6)
  lamps(r, 55, 11, 0x91c8ef)
  lamps(r, -55, 11, 0x91c8ef)
}

function bloomvault(r: Ink) {
  r(dark, -56, 9, 112, 8, .42)
  for (let i = 0; i < 9; i++) {
    const w = 78 - i * 7
    r(dark, -Math.floor(w / 2), -39 + i * 5, w, 5)
    r(i % 2 ? 0x557363 : 0x66836c, -Math.floor(w / 2) + 2, -38 + i * 5, w - 4, 3)
  }
  r(0x9ed69b, -27, -40, 54, 2)
  for (const x of [-31, -11, 9, 29]) {
    r(dark, x - 2, -29, 5, 36)
    r(0x617263, x - 1, -28, 3, 33)
  }
  r(dark, -24, -19, 48, 24)
  r(0x5d7163, -22, -17, 44, 20)
  r(0x88a77d, -20, -16, 40, 3)
  for (const x of [-16, -4, 8]) {
    r(0x315044, x, -12, 6, 12)
    r(0xa9dfa5, x + 1, -11, 4, 4)
    r(0xe6f4b0, x + 2, -10, 2, 1)
  }
  r(dark, -43, -10, 16, 19)
  r(0x6a5d58, -41, -8, 12, 15)
  r(0xe9a66f, -39, -6, 8, 3)
  r(0xffe2a6, -37, -5, 4, 1)
  r(dark, 28, -10, 16, 19)
  r(0x526d66, 30, -8, 12, 15)
  r(0x9de4c3, 32, -6, 8, 3)
  r(0xe6f4b0, 34, -5, 4, 1)
  for (const x of [-48, -37, 38, 49]) {
    r(dark, x, -2, 3, 12)
    r(0x547f68, x - 1, -8, 5, 8)
    r(0xa8d690, x - 2, -7, 7, 2)
  }
  crates(r, -55, 11, 0x71906d)
  lamps(r, 51, 7, 0xa9dfa5)
  lamps(r, -51, 7, 0xe9a66f)
}

function heliograph(r: Ink) {
  r(dark, -62, 8, 124, 8, .42)
  for (const y of [1, 7, 13]) {
    for (let x = -58; x < 58; x += 14) {
      r(dark, x, y - 5, 10, 8)
      r(0x765f61, x + 1, y - 4, 8, 5)
      r(0xdf9163, x + 2, y - 4, 6, 1)
      r(0x9fd4d6, x + 2, y - 2, 5, 2)
      r(0xffe2a6, x + 2, y - 2, 2, 1)
    }
  }
  r(dark, -7, -48, 14, 58)
  r(0x655b66, -5, -46, 10, 54)
  r(0x9b7770, -4, -45, 8, 3)
  for (let y = -39; y < 3; y += 8) r(0x3d3c4d, -4, y, 8, 2)
  r(dark, -35, -45, 70, 18)
  r(0x6a5d68, -33, -43, 66, 14)
  for (const x of [-29, -15, -1, 13]) {
    r(0xd88960, x, -41, 10, 10)
    r(0x9fd4d6, x + 2, -39, 7, 6)
    r(0xffe2a6, x + 2, -39, 3, 2)
    r(dark, x + 8, -41, 2, 10)
  }
  r(0xe9a66f, -31, -44, 62, 1)
  r(0x2f3142, -14, -25, 28, 15)
  r(0x8b7071, -12, -23, 24, 11)
  r(0xe9a66f, -10, -22, 20, 2)
  r(dark, 17, -10, 15, 18)
  r(0x76616a, 19, -8, 11, 14)
  r(0x9fd4d6, 21, -5, 7, 3)
  crates(r, -49, 10, 0xba7d62)
  crates(r, 39, 11, 0xba7d62)
  lamps(r, -55, 6, 0xe9a66f)
  lamps(r, 55, 6, 0xe9a66f)
}

const paint: Record<SiteId, (r: Ink) => void> = {
  lantern: depot, station, signalhive: signalHive, yard: salvageYard, nursery, tide: listeningPost,
  solarspur: salvageYard, rootvault: nursery, sporeloom: sporeloom, reefpost: listeningPost, tidewell: tidewell, heliograph, bloomvault, terminus, viaduct, eastreach, tidepools, mirrorcrag, tithehouse, switchtower, keepermark, milepost, wainwright, tollgate, shrine, bargereserve, dredgerfloat, sumplight, tidesap, overlook, lanternshoal, sunkengalley, duewaterbell, canopylattice, riggersroost, stormglassspine, gloamlamp, beachedbuoy, drainagepans, sunkendome, auroralmirror, caravanrest, countinghouse, pumphouse, verdantwall, seedstock, strandwarden, lightstair, raincatch, duneanchor, scalehouse, bondhouse, prismshelf, tunersrest, dawnlighter, lamptender, glasswright, wardsmith, smithslean, stormcount, countersrest, emberward, wardkeepershollow, pilgrimcache, pilgrimrest, glassmirage, waystationnine, brinebarge, mirrormere, burnedwaystation, longboat, fleetanchorage, fogwhistle, saltwrightbarge, commodorebarge, mirrorbell, stormwatch, wrecklight, mourninglight, wardenswharf, eelgrasslamp, tidemill, gristkeeper,
}

function hidingPlaceBody(r: Ink, id: SiteId) {
  const accent = accents[id]
  if (id === 'lantern') {
    // Beveled cache post and lamp cap; original lantern-stash silhouette kept.
    bevelRect(r, -11, -12, 3, 14, {
      base: 0x9e746c,
      light: 0xbd8b78,
      dark: 0x5c4548,
      trim: accent,
    }, { trim: true })
    r(0xbd8b78, -10, -11, 1, 10, .85)
    r(OUTLINE, -10, -10, 1, 1, .65)
    r(shade(0x9e746c, -.25), -10, -6, 1, 1, .7)
    bevelRect(r, -14, -15, 9, 4, {
      base: 0x9e746c,
      light: 0xbd8b78,
      dark: 0x5c4548,
      trim: accent,
    })
    r(ivory, -12, -14, 4, 1, .75)
    r(0x9e746c, -6, -5, 2, 3)
  } else if (id === 'station' || id === 'signalhive' || id === 'terminus' || id === 'viaduct') {
    // Raised ticket/cache platform with beveled console box and riveted post.
    r(dark, -15, -10, 30, 6)
    landmarkRelief(r, -14, -10, 28, 5, 0x6c5d75, accent, SUN_MINUTES)
    r(0xad86a7, -13, -11, 22, 2)
    r(shade(0x675972, .35), -13, -11, 18, 1, .8)
    bevelRect(r, -15, -16, 4, 12, {
      base: 0x675972,
      light: shade(0x675972, .35),
      dark: shade(0x675972, -.4),
      trim: accent,
    })
    for (const x of [-14, -7, 0, 7]) r(OUTLINE, x, -8, 1, 1, .65)
    r(shade(accent, .3), 8, -9, 3, 2, .8)
  } else if (id === 'yard' || id === 'solarspur' || id === 'heliograph') {
    // Riveted parts crate / service pallet.
    r(dark, -12, -9, 24, 9)
    landmarkRelief(r, -11, -8, 22, 6, 0x8a6253, accent, SUN_MINUTES)
    for (const x of [-8, -2, 4]) {
      r(0x8a6253, x, -6, 3, 2)
      r(shade(accent, .25), x, -7, 3, 1, .8)
    }
    r(shade(0x5c4440, -.1), -10, -3, 20, 1, .6)
  } else if (id === 'nursery' || id === 'rootvault' || id === 'sporeloom' || id === 'bloomvault') {
    // Soil trough / moss cache with beveled planter lip and sprout rivets.
    r(dark, -13, -9, 26, 10)
    bevelRect(r, -12, -8, 24, 8, {
      base: 0x756961,
      light: 0x9a8a78,
      dark: 0x463e46,
      trim: accent,
    }, { trim: true })
    r(0x547f68, -11, -6, 22, 4)
    r(shade(0x547f68, .25), -10, -5, 20, 1, .65)
    for (const x of [-10, -4, 3, 8]) {
      r(0x547f68, x, -13, 2, 7)
      r(shade(accent, .25), x - 1, -12, 4, 2)
    }
    for (const x of [-9, 9]) r(OUTLINE, x, -2, 1, 1, .7)
  } else {
    // Beveled lockbox with raised lid panel, seam and latch.
    r(dark, -11, -13, 22, 14)
    landmarkRelief(r, -10, -12, 20, 10, 0x6c8792, accent, SUN_MINUTES)
    r(0x8db1b3, -8, -11, 16, 2)
    r(shade(0x6c8792, -.35), -8, -5, 16, 1, .55)
    r(0xc6a68b, -9, -7, 3, 4)
    r(OUTLINE, -9, -3, 1, 1, .7)
    r(OUTLINE, 8, -3, 1, 1, .7)
    r(shade(accent, .3), -4, -10, 2, 2, .7)
  }
}

function hidingPlace(r: Ink, id: SiteId) {
  drawWithDepth(r, cr => hidingPlaceBody(cr, id), {
    box: CACHE_CELL,
    accent: accents[id],
    cx: 0,
    groundY: 2,
    width: 32,
    facade: false,
    rim: .58,
  })
}

export function drawExpedition(g: Phaser.GameObjects.Graphics) {
  for (const id of siteIds) {
    const site = SITES[id]
    const r = ink(g, world(site))
    drawWithDepth(r, paint[id], { box: CELL, accent: accents[id] })
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const x = side * (18 + i * 6) - 2
        r(shade(accents[id], -.55), x, 19, 4, 1, .35)
        r(accents[id], x, 18, 4, 1, .52)
      }
    }
    hidingPlace(ink(g, world(site.cache)), id)
  }
}

export function drawFieldRecords(g: Phaser.GameObjects.Graphics, s: State) {
  g.clear()
  for (const id of siteIds) {
    const site = SITES[id]
    const accent = accents[id]
    const status = s.sites[id]
    const log = ink(g, world(site.log))
    // Field journal lectern: grounded shadow -> beveled plinth/frame -> screen ->
    // state-gated emissive pool (discovered) -> directional rim highlight.
    drawWithDepth(log, r => {
      r(dark, -9, -13, 18, 17)
      bevelRect(r, -8, -14, 16, 4, {
        base: 0x85717c,
        light: shade(0x85717c, .35),
        dark: shade(0x85717c, -.4),
        trim: status ? accent : 0x6f627a,
      }, { trim: true })
      bevelRect(r, -7, -10, 14, 12, {
        base: 0x544b60,
        light: shade(0x544b60, .32),
        dark: 0x363747,
        trim: accent,
      }, { trim: true })
      bevelRect(r, -6, -9, 12, 5, {
        base: mix(accent, 0x544b60, status ? 0 : .12),
        light: shade(accent, .35),
        dark: shade(accent, -.35),
      })
      r(status ? teal : ivory, -4, -8, 8, 1)
      r(0x363747, -4, -6, 5, 1)
      for (const x of [-6, 5]) r(OUTLINE, x, -2, 1, 1, .65)
      r(0x9e8586, -5, -2, 10, 1)
    }, {
      box: LOG_CELL,
      accent,
      cx: 0,
      groundY: 4,
      width: 20,
      facade: false,
      glow: false,
      lit: status ? { color: teal, strength: .22, x: 0, y: 3, rx: 11, ry: 4 } : undefined,
      rim: .52,
    })

    const cache = ink(g, world(site.cache))
    // Cache marker: quiet when unseen, accent bounce pool when charted/recovered.
    drawWithDepth(cache, r => {
      r(dark, -8, -5, 17, 10)
      bevelRect(r, -7, -4, 15, 8, {
        base: 0x4a444f,
        light: shade(0x766367, .28),
        dark: shade(0x4a444f, -.35),
        trim: 0x766367,
      }, { trim: true })
      bevelRect(r, -6, -5, 13, 4, {
        base: 0x766367,
        light: shade(0x766367, .35),
        dark: shade(0x4a444f, -.2),
      })
      if (status) r(0x957e7a, -4, -4, 8, 1)
      if (status === 'charted') {
        r(accent, -1, -1, 3, 2)
        r(ivory, -1, -1, 1, 1, .8)
      }
      if (status === 'recovered') {
        r(dark, -5, -3, 11, 4)
        r(shade(0x766367, .25), -4, -3, 8, 1, .55)
      }
      for (const x of [-6, 6]) r(OUTLINE, x, 2, 1, 1, .65)
      r(shade(0x4a444f, -.2), -5, 3, 10, 1, .6)
    }, {
      box: CACHE_RECORD_CELL,
      accent,
      cx: 0,
      groundY: 4,
      width: 18,
      facade: false,
      glow: false,
      lit: status ? {
        color: accent,
        strength: status === 'recovered' ? .18 : .26,
        x: 0,
        y: 3,
        rx: 11,
        ry: 4,
      } : undefined,
      rim: .52,
    })
  }
}

export function drawArk(g: Phaser.GameObjects.Graphics, s: State) {
  const { story } = s
  g.clear()
  const linked = story === 'briefing' || story === 'arkPower'
  const powered = story === 'arkManifest' || story === 'arkOpen'
  const awake = story === 'epilogue'
  const windowColor = awake ? ivory : powered ? 0x70cbd1 : linked ? 0x86737d : 0x4b5267
  const arkAnchor = world(ARK)
  const atArk = ink(g, arkAnchor)
  // Bounded state-gated bounce pool: dormant -> none, linked -> faint,
  // powered -> steady, awake -> warm. Quiet when unpowered/inactive.
  const lit = awake
    ? { color: ivory, strength: .4, x: 0, y: 7, rx: 38, ry: 9 }
    : powered
      ? { color: 0x70cbd1, strength: .3, x: 0, y: 7, rx: 32, ry: 8 }
      : linked
        ? { color: 0x86737d, strength: .16, x: 0, y: 7, rx: 24, ry: 7 }
        : undefined

  drawWithDepth(atArk, r => {
    const local = (target: { x: number; y: number }): Ink => {
      const point = world(target)
      return offsetInk(r, { x: 0, y: 0 }, { x: point.x - arkAnchor.x, y: point.y - arkAnchor.y })
    }

    // Hull: beveled 3/4 frame, seams, rivets, then original panel bands.
    bevelRect(r, -69, -8, 138, 15, {
      base: 0x343745,
      light: 0x615868,
      dark: 0x202331,
      trim: 0x8b7d8c,
    })
    r(0x615868, -67, -9, 134, 7)
    for (let x = -64; x < 67; x += 8) r(0x454654, x, -4, 4, 9)
    for (let x = -62; x <= 62; x += 12) {
      r(0x232533, x, 2, 1, 5, .7)
      r(0x8f93a2, x + 1, 2, 1, 1, .65)
    }
    r(0x8a7d8a, -67, 6, 134, 1, .5)

    for (const x of [-47, 47]) {
      r(dark, x - 15, -73, 30, 63)
      r(0x4b566c, x - 13, -68, 26, 44)
      raisedFrame(r, x - 15, -73, 30, 63, 0x4b566c, windowColor)
      r(0x789396, x - 11, -66, 3, 33)
      for (let y = -62; y <= -30; y += 8) {
        r(OUTLINE, x - 9, y, 1, 1, .55)
        r(shade(windowColor, .35), x - 8, y, 1, 1, .5)
      }
      r(0x333747, x - 11, -20, 22, 18)
      r(0x827d87, x - 8, -18, 16, 3)
      for (let y = -12; y <= -5; y += 3) r(0x5e5d70, x - 8, y, 16, 1)
      r(windowColor, x - 7, -23, 14, 2)
    }

    for (let y = -85; y < -12; y++) {
      const half = Math.min(67, 15 + Math.floor((y + 85) * 1.6), 34 + (-13 - y) * 2)
      const metal = y < -69 ? 0x8caca9 : y < -44 ? 0x697d8c : y < -25 ? 0x545c72 : 0x3f475d
      r(dark, -half, y, half * 2, 1)
      r(metal, -half + 2, y, half * 2 - 4, 1)
      r(0xb7c8bd, -half + 3, y, 2, 1, .6)
      r(0x363b50, half - 6, y, 3, 1)
    }

    // Command deck: parapet cornice with sunlit coping and overhang AO.
    r(0x303e50, -24, -75, 48, 12)
    parapet(r, -24, -75, 48, 6, {
      base: 0x303e50,
      light: 0x739a9f,
      dark: 0x1f2433,
      trim: windowColor,
    }, 0)
    r(0x739a9f, -20, -76, 40, 3)
    r(windowColor, -17, -70, 34, 4)
    for (let x = -12; x <= 12; x += 8) r(0x303e50, x, -70, 2, 4)
    r(0x414858, -35, -56, 70, 4)
    r(0x99aca7, -32, -56, 64, 1)
    for (let x = -31; x <= 31; x += 8) {
      r(OUTLINE, x, -54, 1, 1, .55)
      r(shade(0x99aca7, -.2), x + 1, -54, 1, 1, .45)
    }
    for (let x = -56; x <= 54; x += 10) {
      r(dark, x, -45, 8, 7)
      r(windowColor, x + 1, -44, 6, 4)
      if (awake) r(0xfff7dc, x + 1, -44, 3, 1)
    }
    for (let x = -53; x <= 53; x += 6) r(0x9a9ca2, x, -30, 2, 1)

    // Main door: raised beveled frame, seam and rivets; iris/spokes stay original.
    r(0x27303f, -18, -30, 36, 29)
    landmarkRelief(r, -18, -30, 36, 29, 0x666d7b, windowColor, SUN_MINUTES)
    r(0x91a3a3, -16, -29, 32, 4)
    r(0x666d7b, -14, -24, 28, 22)
    if (awake) {
      r(ivory, -10, -23, 20, 22)
      r(0xfff5d7, -6, -22, 12, 13)
      for (let i = 0; i < 7; i++) {
        r(0x414653, -11 - i, i * 3 - 3, 22 + i * 2, 3)
        r(0xbea88c, -10 - i, i * 3 - 3, 20 + i * 2, 1)
      }
    } else {
      r(dark, -1, -24, 2, 22)
      r(powered ? teal : 0xbf836c, -4, -14, 8, 3)
      r(0x454c60, -12, -5, 24, 3)
    }

    // Antenna beacon: beveled cap and bounded state-gated halo.
    if (awake || powered || linked) {
      landmarkGlowPool(r, 0, -96, 7, 5, windowColor, awake ? .34 : powered ? .26 : .14)
    }
    r(0x879ca2, -1, -97, 2, 13)
    for (let y = -94; y <= -86; y += 4) r(OUTLINE, 0, y, 1, 1, .5)
    bevelRect(r, -3, -98, 6, 3, {
      base: windowColor,
      light: shade(windowColor, .35),
      dark: shade(windowColor, -.4),
    })

    if (awake && arkReflectionUnlocked(s)) {
      const reflection = local({ x: 73, y: 53 })
      reflection(dark, -11, 4, 22, 4, .5)
      reflection(0x4b5267, -9, 1, 18, 5)
      reflection(0x91a3a3, -8, 0, 16, 2)
      reflection(ivory, -6, -2, 12, 2)
      for (const x of [-7, -2, 3]) reflection(0xffd071, x, -5, 4, 3)
      reflection(0x79e6dc, -1, -8, 2, 3)
    }

    if (awake) for (const id of arkProjectOrder) {
      const project = local(ARK_PROJECTS[id])
      const restored = s.arkProjects.includes(id)
      // Restored projects emit a bounded local glow; dormant projects stay quiet.
      if (restored) landmarkGlowPool(project, 0, -9, 8, 5, 0xa8e8c8, .28)
      project(dark, -8, -17, 16, 14)
      project(0x59636e, -7, -16, 14, 2)
      project(restored ? teal : 0xd69b70, -5, -12, 10, 4)
      if (id === 'medbay') {
        project(restored ? ivory : 0x8d6f70, -1, -15, 2, 9)
        project(restored ? ivory : 0x8d6f70, -4, -12, 8, 2)
      } else if (id === 'hydroponics') {
        project(restored ? 0xb8df8f : 0x6f7565, -4, -8, 3, 3)
        project(restored ? 0xb8df8f : 0x6f7565, 1, -8, 3, 3)
        project(0x43594d, -1, -7, 2, 5)
      } else if (id === 'fabricator') {
        project(restored ? 0xf0b86d : 0x8d6f70, -5, -8, 10, 3)
        project(restored ? ivory : 0x747783, -1, -11, 2, 5)
        project(0x43515d, -3, -5, 6, 2)
      } else if (id === 'signalArchive') {
        project(restored ? 0x9fdcff : 0x747783, -5, -8, 10, 2)
        project(restored ? teal : 0x8d6f70, -1, -14, 2, 8)
        project(restored ? ivory : 0x59636e, -4, -13, 3, 1)
        project(restored ? ivory : 0x59636e, 2, -11, 3, 1)
        project(0x43515d, -3, -5, 6, 2)
      } else {
        project(restored ? 0xd7c6ff : 0x747783, -5, -8, 10, 2)
        project(restored ? ivory : 0x8d6f70, -1, -15, 2, 9)
        project(restored ? 0x9fdcff : 0x59636e, -6, -11, 4, 1)
        project(restored ? 0x9fdcff : 0x59636e, 2, -11, 4, 1)
        project(restored ? teal : 0x59636e, -2, -6, 4, 1)
        project(0x43515d, -4, -5, 8, 2)
      }
      raisedFrame(project, -8, -17, 16, 14, 0x59636e, restored ? teal : 0x8d6f70)
    }

    const ready = { arkPower: linked || powered || awake, arkManifest: powered || awake, arkOpen: story === 'arkOpen' || awake }
    for (const id of ['arkPower', 'arkManifest', 'arkOpen'] as const) {
      if (awake && id === 'arkManifest') continue
      const panel = local(ARK_STATIONS[id])
      const top = id === 'arkManifest' ? -27 : -14
      if (ready[id]) landmarkGlowPool(panel, 0, top + 5, 10, 6, teal, .26)
      panel(dark, -9, top, 18, 13)
      panel(0x737a87, -8, top, 16, 2)
      panel(0x465668, -7, top + 3, 14, 6)
      panel(ready[id] ? teal : 0x916d77, -5, top + 4, 10, 3)
      panel(0xaeb5ad, -6, top + 10, 4, 1)
      raisedFrame(panel, -9, top, 18, 13, 0x465668, ready[id] ? teal : 0x916d77)
    }
  }, {
    box: ARK_BOX,
    accent: windowColor,
    cx: 0,
    groundY: 8,
    width: 140,
    facade: true,
    glow: false,
    lit,
    rim: .62,
  })
}
