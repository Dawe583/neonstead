import * as THREE from 'three'
import { PALETTE } from './palette'
import type { Palette3D } from '../contracts'

export interface CanvasTextureOptions {
  repeat?: [number, number]
  srgb?: boolean
  wrap?: boolean
}

/**
 * Owns shared materials and procedural canvas textures for one world.
 * Every material/texture is tracked so rebuilding or disposing a world
 * releases GPU memory (the game runs for hours in Electron).
 */
export class MaterialLibrary {
  readonly palette: Palette3D = PALETTE
  private readonly materials: THREE.Material[] = []
  private readonly textures: THREE.Texture[] = []

  standard(params: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.05, ...params })
    this.materials.push(mat)
    return mat
  }

  /** Convenience colored standard material with sensible PBR defaults. */
  colored(color: number, opts: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
    return this.standard({ color, ...opts })
  }

  /**
   * Build a tiled canvas texture from a draw callback. The callback paints in
   * a deterministic pixel space; textures are high resolution (>=256) so the
   * iso camera never shows chunky pixels.
   */
  canvasTexture(size: number, draw: (ctx: CanvasRenderingContext2D, size: number) => void, opts: CanvasTextureOptions = {}): THREE.CanvasTexture {
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('2D canvas context unavailable')
    draw(ctx, size)
    const tex = new THREE.CanvasTexture(canvas)
    if (opts.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace
    if (opts.wrap !== false) {
      tex.wrapS = THREE.RepeatWrapping
      tex.wrapT = THREE.RepeatWrapping
    }
    if (opts.repeat) tex.repeat.set(opts.repeat[0], opts.repeat[1])
    tex.anisotropy = 8
    this.textures.push(tex)
    return tex
  }

  dispose(): void {
    for (const t of this.textures) t.dispose()
    for (const m of this.materials) m.dispose()
    this.textures.length = 0
    this.materials.length = 0
  }
}
