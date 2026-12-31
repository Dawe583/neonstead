/**
 * L04 test utility — a no-WebGL, no-document harness for the canvas painters.
 *
 * The mock 2D context absorbs every draw call (recording nothing but not
 * throwing), while `createFakeMats` stands in for MaterialLibrary:
 * `canvasTexture` invokes the painter against the mock context so tests can
 * exercise ALL deterministic paint code in node, and `standard` records the
 * material parameters the PBR factory wires. No real CanvasTexture is ever
 * constructed here.
 */
import type * as THREE from 'three'
import type { MaterialLibrary } from '../core/MaterialLibrary'

export interface TextureCall {
  size: number
  /** true for sRGB colour maps, false for linear roughness maps. */
  srgb: boolean
  repeat?: [number, number]
}

export interface FakeMaterial {
  __fakeMaterial: true
  params: THREE.MeshStandardMaterialParameters
}

export interface FakeMats {
  mats: MaterialLibrary
  textureCalls: TextureCall[]
  standardCalls: THREE.MeshStandardMaterialParameters[]
}

/** Proxy-based 2D context: known data methods are real, everything else no-ops. */
export function createMockCtx(size: number): CanvasRenderingContext2D {
  const store: Record<string, unknown> = {
    canvas: { width: size, height: size },
    createImageData: (w: number, h: number) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(Math.max(1, w) * Math.max(1, h) * 4),
    }),
    getImageData: (_x: number, _y: number, w: number, h: number) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(Math.max(1, w) * Math.max(1, h) * 4),
    }),
    putImageData: () => undefined,
    createRadialGradient: () => ({ addColorStop: () => undefined }),
    createLinearGradient: () => ({ addColorStop: () => undefined }),
    createPattern: () => null,
    measureText: (text: string) => ({
      width: text.length * 8,
      actualBoundingBoxAscent: 8,
      actualBoundingBoxDescent: 2,
    }),
    isPointInPath: () => false,
    isPointInStroke: () => false,
    getLineDash: () => [] as number[],
  }
  return new Proxy(store, {
    get(target, prop) {
      if (typeof prop === 'symbol') return undefined
      if (prop in target) return target[prop]
      return () => undefined
    },
    set(target, prop, value) {
      target[prop as string] = value
      return true
    },
  }) as unknown as CanvasRenderingContext2D
}

export function createFakeMats(): FakeMats {
  const textureCalls: TextureCall[] = []
  const standardCalls: THREE.MeshStandardMaterialParameters[] = []
  const fake = {
    canvasTexture(
      size: number,
      draw: (ctx: CanvasRenderingContext2D, size: number) => void,
      opts: { srgb?: boolean; repeat?: [number, number] } = {},
    ): THREE.CanvasTexture {
      textureCalls.push({ size, srgb: opts.srgb !== false, repeat: opts.repeat })
      draw(createMockCtx(size), size)
      return { __fakeTexture: true } as unknown as THREE.CanvasTexture
    },
    standard(params: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
      standardCalls.push(params)
      return { __fakeMaterial: true, params } as unknown as THREE.MeshStandardMaterial
    },
    colored(color: number, params: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
      const merged = { color, ...params }
      standardCalls.push(merged)
      return { __fakeMaterial: true, params: merged } as unknown as THREE.MeshStandardMaterial
    },
  }
  return {
    mats: fake as unknown as MaterialLibrary,
    textureCalls,
    standardCalls,
  }
}

/** Read the recorded params from a fake material returned by the factory. */
export function paramsOf(mat: THREE.Material): THREE.MeshStandardMaterialParameters {
  return (mat as unknown as FakeMaterial).params
}
