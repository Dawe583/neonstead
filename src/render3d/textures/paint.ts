/**
 * L04 — painter registry + dispatch.
 *
 * `PAINTERS` pairs each TextureKind with its colour painter and optional
 * roughness painter. `paintColor` / `paintRoughness` are the canvas-bound
 * entry points reused by both the cached TextureLibrary and lanes that want
 * to bake a custom-repeat texture through `MaterialLibrary.canvasTexture`.
 */
import { COLOR_PAINTERS } from './paintColor'
import { ROUGHNESS_PAINTERS } from './paintRoughness'
import { TEXTURE_SPECS, type TextureKind } from './textureCore'
import type { Ctx, PaintFn } from './paintHelpers'

export interface TexturePainter {
  color: PaintFn
  roughness?: PaintFn
}

export const PAINTERS: Record<TextureKind, TexturePainter> = Object.fromEntries(
  Object.keys(TEXTURE_SPECS).map((kind) => {
    const k = kind as TextureKind
    return [k, { color: COLOR_PAINTERS[k], roughness: ROUGHNESS_PAINTERS[k] }]
  }),
) as Record<TextureKind, TexturePainter>

/** Paint the sRGB colour layer for a kind. Seed defaults to the spec seed. */
export function paintColor(
  kind: TextureKind,
  ctx: Ctx,
  size: number,
  seed: number = TEXTURE_SPECS[kind].seed,
): void {
  PAINTERS[kind].color(ctx, size, seed)
}

/** Paint the linear roughness layer for a kind; throws if the kind has none. */
export function paintRoughness(
  kind: TextureKind,
  ctx: Ctx,
  size: number,
  seed: number = TEXTURE_SPECS[kind].seed + 700,
): void {
  const painter = PAINTERS[kind].roughness
  if (!painter) throw new Error(`Texture kind "${kind}" has no roughness painter`)
  painter(ctx, size, seed)
}

export function hasRoughnessMap(kind: TextureKind): boolean {
  return Boolean(PAINTERS[kind].roughness)
}
